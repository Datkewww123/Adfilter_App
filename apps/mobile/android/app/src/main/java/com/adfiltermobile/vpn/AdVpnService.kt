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
    private const val CHANNEL_ID = "adfilter_vpn_shield"
    private const val NOTIFICATION_ID = 1001
    private const val TUN_CLIENT_ADDRESS = "10.0.0.2"
    private const val VIRTUAL_DNS_ADDRESS = "10.0.0.3"
    private const val UPSTREAM_DNS_HOST = "1.1.1.1"
    private const val UPSTREAM_DNS_PORT = 53
    private const val UPSTREAM_TIMEOUT_MS = 2500
    private const val VPN_MTU = 1500

    private val SEED_BLOCKED_DOMAINS =
      setOf(
        "doubleclick.net",
        "googlesyndication.com",
        "googleadservices.com",
        "taboola.com",
        "outbrain.com",
        "criteo.com",
        "criteo.net",
        "pubmatic.com",
        "rubiconproject.com",
        "openx.net",
        "adnxs.com",
        "amazon-adsystem.com",
        "moatads.com",
        "scorecardresearch.com",
        "popads.net",
        "popcash.net",
        "exoclick.com",
        "juicyads.com",
        "trafficjunky.net",
        "tsyndicate.com",
        "clickadu.com",
        "adqc.net",
        "magiamgia.space",
        "mplmncb.com",
        "sunwinchinhhang.com",
        "gemwinchinhhang.com",
        "rikvipchinhhang.com",
      )
  }

  @Volatile private var vpnInterface: ParcelFileDescriptor? = null
  @Volatile private var workerThread: Thread? = null
  @Volatile private var running: Boolean = false

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopTunnel()
      stopSelf()
      return START_NOT_STICKY
    }
    startTunnel()
    return START_STICKY
  }

  override fun onRevoke() {
    stopTunnel()
    super.onRevoke()
  }

  override fun onDestroy() {
    stopTunnel()
    super.onDestroy()
  }

  private fun startTunnel() {
    if (running) {
      return
    }
    VpnStateStore.updateStatus("STARTING", null)
    VpnStateStore.setLoadedRules(SEED_BLOCKED_DOMAINS.size.toLong())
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
          .addAddress(TUN_CLIENT_ADDRESS, 32)
          .addDnsServer(VIRTUAL_DNS_ADDRESS)
          .addRoute(VIRTUAL_DNS_ADDRESS, 32)

      try {
        builder.addDisallowedApplication(packageName)
      } catch (_: Exception) {}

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
          val upstreamAddress = InetAddress.getByName(UPSTREAM_DNS_HOST)

          while (running && !Thread.currentThread().isInterrupted) {
            val length = input.read(inBuffer)
            if (length <= 0) {
              continue
            }

            val query = DnsPacketParser.parseIpv4UdpDns(inBuffer, length) ?: continue

            if (isDomainBlocked(query.domain)) {
              val blockedResponse = DnsPacketParser.buildBlockedDnsResponse(inBuffer, query)
              output.write(blockedResponse)
              output.flush()
              VpnStateStore.recordBlocked(query.domain)
            } else {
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
              VpnStateStore.recordAllowed()
            }
          }
        }
      }
    } catch (_: IOException) {
      // Đóng luồng bình thường khi người dùng bấm Tắt VPN
    }
  }

  private fun isDomainBlocked(host: String): Boolean {
    var current = host.trim().lowercase().trimEnd('.')
    while (current.isNotEmpty()) {
      if (SEED_BLOCKED_DOMAINS.contains(current)) {
        return true
      }
      val dot = current.indexOf('.')
      if (dot == -1) {
        return false
      }
      current = current.substring(dot + 1)
    }
    return false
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

      val outReq