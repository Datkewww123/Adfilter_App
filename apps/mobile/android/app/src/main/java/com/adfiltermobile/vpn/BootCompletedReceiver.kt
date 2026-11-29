package com.adfiltermobile.vpn

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.VpnService
import android.os.Build

class BootCompletedReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    val action = intent?.action ?: return
    if (action != Intent.ACTION_BOOT_COMPLETED) {
      return
    }
    if (!VpnPreferencesStore.shouldAutoResumeOnBoot(context)) {
      return
    }
    if (VpnService.prepare(context) != null) {
      return
    }

    val startIntent =
      Intent(context, AdVpnService::class.java).apply {
        this.action = AdVpnService.ACTION_START
      }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      context.startForegroundService(startIntent)
    } else {
      context.startService(startIntent)
    }
  }
}
