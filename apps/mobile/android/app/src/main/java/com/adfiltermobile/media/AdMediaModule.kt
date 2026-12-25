package com.adfiltermobile.media

import android.content.Intent
import android.provider.Settings
import com.adfiltermobile.vpn.VpnPreferencesStore
import com.adfiltermobile.vpn.VpnStateStore
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray

/**
 * Cầu nối React Native cho các tính năng bảo vệ xuyên app trên Android:
 * - Chặn lách DoH (Chrome Secure DNS Bypass Guard)
 * - Opt-in Audio Ad Muter (Spotify / SoundCloud / Tidal)
 * - Đọc URL chia sẻ tạm từ Intent ACTION_SEND / adfilter://open
 * - Top app bị chặn Ad SDK (API 29+ getConnectionOwnerUid)
 */
class AdMediaModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  companion object {
    const val NAME = "AdMediaModule"
  }

  override fun getName(): String = NAME

  @ReactMethod
  fun getAudioMuteConfig(promise: Promise) {
    try {
      val prefs = VpnPreferencesStore.load(reactContext)
      val map = Arguments.createMap()
      map.putBoolean("enabled", AdAudioMuteService.isEnabled(reactContext))
      map.putBoolean(
        "hasNotificationAccess",
        AdAudioMuteService.isNotificationAccessGranted(reactContext),
      )
      map.putInt("adsMutedCount", AdAudioMuteService.getAdsMutedCount(reactContext))
      map.putBoolean("blockDohBypass", prefs.blockDohBypass)

      val pkgsArray = Arguments.createArray()
      for (pkg in AdAudioMuteService.getMonitoredPackages(reactContext).sorted()) {
        pkgsArray.pushString(pkg)
      }
      map.putArray("monitoredPackages", pkgsArray)

      val topAppsArray = Arguments.createArray()
      for ((pkg, count) in VpnStateStore.topBlockedApps(5)) {
        val item = Arguments.createMap()
        item.putString("packageName", pkg)
        item.putDouble("blockedCount", count.toDouble())
        topAppsArray.pushMap(item)
      }
      map.putArray("topBlockedApps", topAppsArray)

      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("MEDIA_CONFIG_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun setAudioMuteEnabled(enabled: Boolean, promise: Promise) {
    try {
      AdAudioMuteService.setEnabled(reactContext, enabled)
      promise.resolve(enabled)
    } catch (e: Exception) {
      promise.reject("MEDIA_SET_ENABLED_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun setMonitoredPackages(packages: ReadableArray, promise: Promise) {
    try {
      val next = HashSet<String>()
      for (i in 0 until packages.size()) {
        val pkg = packages.getString(i)?.trim()
        if (!pkg.isNullOrEmpty() && pkg.contains('.')) {
          next.add(pkg)
        }
      }
      if (next.isNotEmpty()) {
        AdAudioMuteService.setMonitoredPackages(reactContext, next)
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("MEDIA_SET_PACKAGES_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun setBlockDohBypass(enabled: Boolean, promise: Promise) {
    try {
      val updated = VpnPreferencesStore.setBlockDohBypass(reactContext, enabled)
      promise.resolve(updated.blockDohBypass)
    } catch (e: Exception) {
      promise.reject("DOH_BYPASS_TOGGLE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun consumePendingSharedUrl(promise: Promise) {
    promise.resolve(SharedUrlHolder.consumePendingUrl())
  }

  @ReactMethod
  fun openNotificationListenerSettings(promise: Promise) {
    try {
      val intent =
        Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
      reactContext.startActivity(intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("OPEN_NOTIF_SETTINGS_ERROR", e.message, e)
    }
  }
}
