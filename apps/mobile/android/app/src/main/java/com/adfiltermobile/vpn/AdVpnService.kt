package com.adfiltermobile.vpn

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.VpnService
import android.os.Build
import android.os.ParcelFileDescriptor
import android.os.Process
import android.system.OsConstants
import com.adfiltermobile.MainActivity
import com.adfiltermobile.R
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.InetSocketAddress
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

class AdVpnService : VpnService() {

  companion object {
    const val ACTION_START = "com.adfiltermobile.vpn.START"
    const val ACTION_STOP = "com.adfiltermobile.vpn.STOP"
    private const val BLOCKLIST_ASSET_NAME = "blocklist.txt"
    private const val CHANNEL_ID = "adfilter_vpn_shield"
    private const val NOTIFICATION_ID = 1001
    private const val TUN_CLIENT_IPV4 = "10.0.0.2"
    private const val VIRTUAL_DNS_IPV4 = "10.0.0.3"
    private const val UPSTREAM_DNS_PORT = 53
    private const val UPSTREAM_TIMEOUT_MS = 1500
    private const val DNS_WORKER_THREADS = 8
    private const val PREFS_CACHE_TTL_MS = 2000L
    private const val VPN_MTU = 1500
    private val DOH_BYPASS_HOSTS =
      setOf(
        "dns.google",
        "dns.google.com",
        "cloudflare-dns.com",
        "mozilla.cloudflare-dns.com",
        "chrome.cloudflare-dns.com",
        "doh.opendns.com",
        "dns.quad9.net",
        "dns.nextdns.io",
        "doh.cleanbrowsing.org",
      )
  }

  @Volatile private var vpnInterface: ParcelFileDescriptor? = null
  @Volatile private var workerThread: Thread? = null
  @Volatile private var dnsExecutor: ExecutorService? = null
  @Volatile private var running: Boolean = false
  @Volatile private var blocklistMatcher: BlocklistMatcher = BlocklistMatcher.defaultFallback()
  @Volatile private var cachedPrefs: ShieldPrefsData? = null
  @Volatile private var cachedPrefsAtMs: Long = 0L
  private val outputLock = Any()

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      VpnPreferencesStore.setVpnActiveFlag(this, false)
      stopTunnel()
      stopSelf()
      return START_NOT_STICKY
    }
    VpnPreferencesStore.setVpnActiveFlag(this, true)
    startTunnel()
    return START_STICKY
  }

  override fun onRevoke() {
    VpnPreferencesStore.setVpnActiveFlag(this, false)
    stopTunnel()
    super.onRevoke()
  }

  override fun onDestroy() {
    stopTunnel()
    super.onDestroy()
  }

  private fun loadMatcherFromAssets(): BlocklistMatcher =
    try {
      assets.open(BLOCKLIST_ASSET_NAME).use { stream ->
        BlocklistMatcher.fromAssetStream(stream)
      }
    } catch (_: Exception) {
      BlocklistMatcher.defaultFallback()
    }

  private fun startTunnel() {
    if (running) {
      return
    }
    VpnStateStore.updateStatus("STARTING", null)
    val prefs = VpnPreferencesStore.load(this)
    val filtersActive = prefs.globalFilterEnabled || prefs.vietnamFilterEnabled
    val matcher =
      if (filtersActive) {
        loadMatcherFromAssets()
      } else {
        BlocklistMatcher(emptyList())
      }
    blocklistMatcher = matcher
    VpnStateStore.setLoadedRules(matcher.size.toLong())
    ensureNotificationChannel()

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(
        NOTIFICATION_ID,
        buildNotification(),
        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE,
      )
    } else {
      startForeground(NOTIFICATION_ID, buildNotification())
    }

    try {
      val builder =
        Builder()
          .setSession("AdFilter DNS Shield")
          .setMtu(VPN_MTU)
          .addAddress(TUN_CLIENT_IPV4, 32)
          .addDnsServer(VIRTUAL_DNS_IPV4)
          .addRoute(VIRTUAL_DNS_IPV4, 32)
          .setBlocking(true)

      val excludedPackages = HashSet<String>(prefs.whitelistedApps)
      excludedPackages.add(packageName)
      for (pkg in excludedPackages) {
        try {
          builder.addDisallowedApplication(pkg)
        } catch (_: Exception) {}
      }

      val pfd = builder.establish()
      if (pfd == null) {
        VpnStateStore.updateStatus("ERROR", "Hệ thống từ chối thiết lập giao diện VPN")
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        return
      }

      vpnInterface = pfd
      running = true
      dnsExecutor = Executors.newFixedThreadPool(DNS_WORKER_THREADS)
      VpnStateStore.updateStatus("CONNECTED", null)

      val thread =
        Thread(
          { runTunnelLoop(pfd) },
          "AdFilter-TunWorker",
        )
      workerThread = thread
      thread.start()
    } catch (e: Exception) {
      VpnStateStore.updateStatus("ERROR", e.message ?: "Lỗi khởi tạo TUN")
      stopTunnel()
      stopSelf()
    }
  }

  private fun getCachedPrefs(): ShieldPrefsData {
    val now = System.currentTimeMillis()
    val current = cachedPrefs
    if (current != null && now - cachedPrefsAtMs < PREFS_CACHE_TTL_MS) {
      return current
    }
    val loaded = VpnPreferencesStore.load(this)
    cachedPrefs = loaded
    cachedPrefsAtMs = now
    return loaded
  }

  private fun runTunnelLoop(pfd: ParcelFileDescriptor) {
    val inBuffer = ByteArray(VPN_MTU)

    try {
      FileInputStream(pfd.fileDescriptor).use { input ->
        FileOutputStream(pfd.fileDescriptor).use { output ->
          while (running && !Thread.currentThread().isInterrupted) {
            val length = input.read(inBuffer)
            if (length < 0) {
              break
            }
            if (length == 0) {
              Thread.sleep(10)
              continue
            }

            val query = DnsPacketParser.parseIpv4UdpDns(inBuffer, length) ?: continue
            val packetCopy = inBuffer.copyOf(length)
            val executor = dnsExecutor ?: continue

            executor.execute {
              handleDnsPacketAsync(packetCopy, query, output)
            }
          }
        }
      }
    } catch (_: IOException) {
      // Đóng luồng bình thường khi người dùng bấm Tắt VPN
    } catch (_: InterruptedException) {
      Thread.currentThread().interrupt()
    }
  }

  private fun handleDnsPacketAsync(
    rawPacket: ByteArray,
    query: ParsedDnsQuery,
    output: FileOutputStream,
  ) {
    if (!running) return
    val currentPrefs = getCachedPrefs()
    val whitelistedDomains = currentPrefs.whitelistedDomains.toSet()
    val normalizedDomain = BlocklistMatcher.normalizeHost(query.domain)
    val isDohBypass =
      currentPrefs.blockDohBypass &&
        isDohBypassDomain(normalizedDomain) &&
        !whitelistedDomains.contains(normalizedDomain)

    if (isDohBypass || blocklistMatcher.shouldBlock(query.domain, whitelistedDomains)) {
      val blockedResponse = DnsPacketParser.buildBlockedDnsResponse(rawPacket, query)
      synchronized(outputLock) {
        try {
          output.write(blockedResponse)
          output.flush()
        } catch (_: IOException) {}
      }
      val sourcePackage = resolvePackageForUdpPacket(query)
      VpnStateStore.recordBlocked(query.domain, sourcePackage)
    } else {
      val upstreamIp =
        when (currentPrefs.upstreamDns) {
          "google" -> "8.8.8.8"
          "quad9" -> "9.9.9.9"
          else -> "1.1.1.1"
        }
      val upstreamAddress = InetAddress.getByName(upstreamIp)
      val responseBuffer = ByteArray(VPN_MTU)
      val forwarded =
        forwardToUpstreamDns(
          rawPacket = rawPacket,
          query = query,
          upstreamAddress = upstreamAddress,
          responseBuffer = responseBuffer,
        )
      if (forwarded != null) {
        synchronized(outputLock) {
          try {
            output.write(forwarded)
            output.flush()
          } catch (_: IOException) {}
        }
      }
      VpnStateStore.recordAllowed(query.domain)
    }
  }

  private fun isDohBypassDomain(normalized: String): Boolean {
    if (normalized.isEmpty()) return false
    if (DOH_BYPASS_HOSTS.contains(normalized)) return true
    var current = normalized
    while (current.contains('.')) {
      current = current.substringAfter('.')
      if (DOH_BYPASS_HOSTS.contains(current)) return true
    }
    return false
  }

  /**
   * Phân giải tên gói ứng dụng phát sinh truy vấn DNS UDP trên Android 10+ (API 29+).
   * Trả về "unknown" an toàn nếu thiết bị chạy API thấp hơn hoặc hệ thống từ chối truy cập UID.
   */
  private fun resolvePackageForUdpPacket(query: ParsedDnsQuery): String {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      return "unknown"
    }
    return try {
      val cm = getSystemService(ConnectivityManager::class.java) ?: return "unknown"
      val local = InetSocketAddress(InetAddress.getByAddress(query.clientIp), query.clientPort)
      val remote = InetSocketAddress(InetAddress.getByAddress(query.serverIp), query.serverPort)
      val uid = cm.getConnectionOwnerUid(OsConstants.IPPROTO_UDP, local, remote)
      if (uid == Process.INVALID_UID || uid < 0) {
        return "unknown"
      }
      val packages = packageManager.getPackagesForUid(uid)
      packages?.firstOrNull() ?: "unknown"
    } catch (_: Exception) {
      "unknown"
    }
  }

  private fun forwardToUpstreamDns(
    rawPacket: ByteArray,
    query: ParsedDnsQuery,
    upstreamAddress: InetAddress,
    responseBuffer: ByteArray,
  ): ByteArray? {
    var socket: DatagramSocket? = null
    return try {
      socket = DatagramSocket()
      if (!protect(socket)) {
        return null
      }
      socket.soTimeout = UPSTREAM_TIMEOUT_MS

      val outReq =
        DatagramPacket(
          rawPacket,
          query.dnsOffset,
          query.dnsLength,
          upstreamAddress,
          UPSTREAM_DNS_PORT,
        )
      socket.send(outReq)

      val inResp = DatagramPacket(responseBuffer, responseBuffer.size)
      socket.receive(inResp)

      DnsPacketParser.wrapDnsResponseInIpv4Udp(
        query = query,
        dnsPayload = responseBuffer,
        dnsPayloadLength = inResp.length,
      )
    } catch (_: Exception) {
      null
    } finally {
      socket?.close()
    }
  }

  private fun stopTunnel() {
    running = false
    try {
      vpnInterface?.close()
    } catch (_: IOException) {}
    vpnInterface = null
    dnsExecutor?.shutdownNow()
    dnsExecutor = null
    workerThread?.interrupt()
    workerThread = null

    try {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } catch (_: Exception) {}

    VpnStateStore.updateStatus("DISCONNECTED", null)
  }

  private fun ensureNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val manager = getSystemService(NotificationManager::class.java) ?: return
      val channel =
        NotificationChannel(
          CHANNEL_ID,
          "Khiên bảo vệ DNS AdFilter",
          NotificationManager.IMPORTANCE_LOW,
        ).apply {
          description = "Duy trì bộ lọc quảng cáo DNS cục bộ trên thiết bị"
          setShowBadge(false)
        }
      manager.createNotificationChannel(channel)
    }
  }

  private fun buildNotification(): Notification {
    val openAppIntent = Intent(this, MainActivity::class.java)
    val pendingFlags =
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    val pendingIntent = PendingIntent.getActivity(this, 0, openAppIntent, pendingFlags)

    val builder =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        Notification.Builder(this, CHANNEL_ID)
      } else {
        @Suppress("DEPRECATION")
        Notification.Builder(this)
      }

    return builder
      .setContentTitle("AdFilter Shield đang bật")
      .setContentText("Đang bảo vệ DNS cục bộ (0 thu thập dữ liệu)")
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentIntent(pendingIntent)
      .setOngoing(true)
      .build()
  }
}
