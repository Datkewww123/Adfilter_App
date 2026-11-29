package com.adfiltermobile.vpn

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.VpnService
import android.os.Build
import android.os.ParcelFileDescriptor
import com.adfiltermobile.MainActivity
import com.adfiltermobile.R
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress

class AdVpnService : VpnService() {

  companion object {
    const val ACTION_START = "com.adfiltermobile.vpn.START"
    const val ACTION_STOP = "com.adfiltermobile.vpn.STOP"
    private const val BLOCKLIST_ASSET_NAME = "blocklist.txt"
    private const val CHANNEL_ID = "adfilter_vpn_shield"
    private const val NOTIFICATION_ID = 1001
    private const val TUN_CLIENT_IPV4 = "10.0.0.2"
    private const val VIRTUAL_DNS_IPV4 = "10.0.0.3"
    private const val TUN_CLIENT_IPV6 = "fd00::2"
    private const val VIRTUAL_DNS_IPV6 = "fd00::3"
    private const val UPSTREAM_DNS_PORT = 53
    private const val UPSTREAM_TIMEOUT_MS = 2500
    private const val VPN_MTU = 1500
  }

  @Volatile private var vpnInterface: ParcelFileDescriptor? = null
  @Volatile private var workerThread: Thread? = null
  @Volatile private var running: Boolean = false
  @Volatile private var blocklistMatcher: BlocklistMatcher = BlocklistMatcher.defaultFallback()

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
          .addAddress(TUN_CLIENT_IPV6, 128)
          .addDnsServer(VIRTUAL_DNS_IPV6)
          .addRoute(VIRTUAL_DNS_IPV6, 128)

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

  private fun runTunnelLoop(pfd: ParcelFileDescriptor) {
    val inBuffer = ByteArray(VPN_MTU)
    val upstreamBuffer = ByteArray(VPN_MTU)

    try {
      FileInputStream(pfd.fileDescriptor).use { input ->
        FileOutputStream(pfd.fileDescriptor).use { output ->
          while (running && !Thread.currentThread().isInterrupted) {
            val length = input.read(inBuffer)
            if (length <= 0) {
              continue
            }

            val query = DnsPacketParser.parseIpv4UdpDns(inBuffer, length) ?: continue
            val currentPrefs = VpnPreferencesStore.load(this)
            val whitelistedDomains = currentPrefs.whitelistedDomains.toSet()

            if (blocklistMatcher.shouldBlock(query.domain, whitelistedDomains)) {
              val blockedResponse = DnsPacketParser.buildBlockedDnsResponse(inBuffer, query)
              output.write(blockedResponse)
              output.flush()
              VpnStateStore.recordBlocked(query.domain)
            } else {
              val upstreamIp = VpnPreferencesStore.resolveUpstreamDnsIp(this)
              val upstreamAddress = InetAddress.getByName(upstreamIp)
              val forwarded =
                forwardToUpstreamDns(
                  rawPacket = inBuffer,
                  query = query,
                  upstreamAddress = upstreamAddress,
                  responseBuffer = upstreamBuffer,
                )
              if (forwarded != null) {
                output.write(forwarded)
                output.flush()
              }
              VpnStateStore.recordAllowed(query.domain)
            }
          }
        }
      }
    } catch (_: IOException) {
      // Đóng luồng bình thường khi người dùng bấm Tắt VPN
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
    workerThread?.interrupt()
    workerThread = null
    try {
      vpnInterface?.close()
    } catch (_: IOException) {}
    vpnInterface = null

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
