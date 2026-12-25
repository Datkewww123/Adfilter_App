package com.adfiltermobile.tv

import android.app.ActivityManager
import android.app.UiModeManager
import android.content.Context
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.os.Build
import android.view.WindowManager
import android.webkit.WebStorage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File

/**
 * Cầu nối native cho Android TV / Google TV & Amazon Fire TV:
 * - Nhận diện phần cứng TV / Fire TV / RAM thấp (1.5GB - 2GB)
 * - Bật/tắt KeepAwake (FLAG_KEEP_SCREEN_ON) khi phát video trên TV
 * - Giải phóng cache WebView chủ động trên TV Box RAM thấp
 */
class AdTvModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  companion object {
    const val NAME = "AdTvModule"
    private const val LOW_RAM_THRESHOLD_MB = 2048L
  }

  @Volatile private var keepAwakeEnabled: Boolean = false

  override fun getName(): String = NAME

  @ReactMethod
  fun getTvEnvironmentInfo(promise: Promise) {
    try {
      val uiModeManager =
        reactContext.getSystemService(Context.UI_MODE_SERVICE) as? UiModeManager
      val isTelevisionMode =
        uiModeManager?.currentModeType == Configuration.UI_MODE_TYPE_TELEVISION
      val hasLeanback =
        reactContext.packageManager.hasSystemFeature(PackageManager.FEATURE_LEANBACK)
      val manufacturer = Build.MANUFACTURER ?: "Unknown"
      val model = Build.MODEL ?: "Unknown"
      val isFireTv =
        manufacturer.equals("Amazon", ignoreCase = true) &&
          reactContext.packageManager.hasSystemFeature("amazon.hardware.fire_tv")

      val am = reactContext.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
      val memInfo = ActivityManager.MemoryInfo()
      am?.getMemoryInfo(memInfo)
      val totalRamMb = (memInfo.totalMem / (1024L * 1024L)).coerceAtLeast(0L)
      val isLowRamDevice =
        (am?.isLowRamDevice == true) || (totalRamMb in 1L..LOW_RAM_THRESHOLD_MB)

      val map = Arguments.createMap()
      map.putBoolean("isTvDevice", isTelevisionMode || hasLeanback || isFireTv)
      map.putBoolean("isFireTv", isFireTv)
      map.putBoolean("hasLeanback", hasLeanback)
      map.putDouble("totalRamMb", totalRamMb.toDouble())
      map.putBoolean("isLowRamDevice", isLowRamDevice)
      map.putBoolean("keepAwakeEnabled", keepAwakeEnabled)
      map.putString("manufacturer", manufacturer)
      map.putString("model", model)
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("TV_ENV_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun setKeepAwake(enabled: Boolean, promise: Promise) {
    val activity = reactContext.currentActivity
    keepAwakeEnabled = enabled
    if (activity == null) {
      promise.resolve(enabled)
      return
    }
    activity.runOnUiThread {
      try {
        if (enabled) {
          activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        } else {
          activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
        promise.resolve(enabled)
      } catch (e: Exception) {
        promise.reject("TV_KEEP_AWAKE_ERROR", e.message, e)
      }
    }
  }

  @ReactMethod
  fun trimWebViewCache(promise: Promise) {
    try {
      var freedBytes = 0L
      val cacheRoot = reactContext.cacheDir
      if (cacheRoot != null && cacheRoot.exists()) {
        val candidates = listOf("WebView", "org.chromium.android_webview", "http_cache")
        for (name in candidates) {
          val dir = File(cacheRoot, name)
          if (dir.exists()) {
            freedBytes += calculateDirSize(dir)
            dir.deleteRecursively()
          }
        }
      }
      reactContext.runOnUiQueueThread {
        try {
          WebStorage.getInstance().deleteAllData()
        } catch (_: Exception) {}
      }
      val map = Arguments.createMap()
      map.putBoolean("trimmed", true)
      map.putDouble("freedKb", (freedBytes / 1024L).toDouble())
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("TV_TRIM_CACHE_ERROR", e.message, e)
    }
  }

  private fun calculateDirSize(file: File): Long {
    if (!file.exists()) return 0L
    if (file.isFile) return file.length()
    val children = file.listFiles() ?: return 0L
    var total = 0L
    for (child in children) {
      total += calculateDirSize(child)
    }
    return total
  }
}
