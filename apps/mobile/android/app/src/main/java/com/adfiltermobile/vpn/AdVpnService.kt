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
import java.io.IOException

class AdVpnService : VpnService() {

  companion object {
    const val ACTION_START = "com.adfiltermobile.vpn.START"
    const val ACTION_STOP = "com.adfiltermobile.vpn.STOP"
    private const val CHANNEL_ID = "adfilter_vpn_shield"
    private const val NOTIFICATION_ID = 1001
    private const val TUN_CLIENT_ADDRESS = "10.0.0.2"
    private const val VIRTUAL_DNS_ADDRESS = "10.0.0.3"
    private const val VPN_MTU = 1500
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
      } catch (_: Exception) {
        // Bỏ qua nếu gói không tìm thấy trên môi trường đặc biệt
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
    val buffer = ByteArray(VPN_MTU)
    try {
      FileInputStream(pfd.fileDescriptor).use { input ->
        while (running && !Thread.currentThread().isInterrupted) {
          val length = input.read(buffer)
          if (length <= 0) {
            continue
          }
          // Ngày 4 sẽ gắn DnsPacketParser xử lý gói UDP/53 tại đây
        }
      }
    } catch (_: IOException) {
      // Đóng luồng bình thường khi người dùng bấm Tắt VPN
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