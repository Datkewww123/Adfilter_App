package com.adfiltermobile.vpn

import android.app.Activity
import android.content.Intent
import android.net.VpnService
import android.os.Build
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class AdVpnModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  companion object {
    const val NAME = "AdVpnModule"
    private const val VPN_PERMISSION_REQUEST_CODE = 9401
    private const val EVENT_STATE_CHANGED = "AdVpnStateChanged"
  }

  private var pendingStartPromise: Promise? = null

  private val stateListener: (VpnStateData) -> Unit = { state ->
    if (reactApplicationContext.hasActiveReactInstance()) {
      reactApplicationContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(EVENT_STATE_CHANGED, state.toWritableMap())
    }
  }

  private val activityListener =
    object : BaseActivityEventListener() {
      override fun onActivityResult(
        activity: Activity,
        requestCode: Int,
        resultCode: Int,
        data: Intent?,
      ) {
        if (requestCode != VPN_PERMISSION_REQUEST_CODE) {
          return
        }
        val promise = pendingStartPromise
        pendingStartPromise = null

        if (resultCode == Activity.RESULT_OK) {
          launchVpnService()
          promise?.resolve(VpnStateStore.snapshot().toWritableMap())
        } else {
          VpnStateStore.updateStatus(
            "DISCONNECTED",
            "Bạn đã từ chối cấp quyền kết nối VPN cục bộ",
          )
          promise?.resolve(VpnStateStore.snapshot().toWritableMap())
        }
      }
    }

  override fun getName(): String = NAME

  override fun initialize() {
    super.initialize()
    reactApplicationContext.addActivityEventListener(activityListener)
    VpnStateStore.addListener(stateListener)
  }

  override fun invalidate() {
    VpnStateStore.removeListener(stateListener)
    reactApplicationContext.removeActivityEventListener(activityListener)
    pendingStartPromise = null
    super.invalidate()
  }

  @ReactMethod
  fun getSnapshot(promise: Promise) {
    promise.resolve(VpnStateStore.snapshot().toWritableMap())
  }

  @ReactMethod
  fun clearStats(promise: Promise) {
    VpnStateStore.clearStats()
    promise.resolve(VpnStateStore.snapshot().toWritableMap())
  }

  @ReactMethod
  fun getPreferences(promise: Promise) {
    val prefs = VpnPreferencesStore.load(reactApplicationContext)
    promise.resolve(prefs.toWritableMap())
  }

  @ReactMethod
  fun setUpstreamDns(provider: String, promise: Promise) {
    val prefs = VpnPreferencesStore.setUpstreamDns(reactApplicationContext, provider)
    promise.resolve(prefs.toWritableMap())
  }

  @ReactMethod
  fun setLaunchIntoYoutubeMode(enabled: Boolean, promise: Promise) {
    val prefs = VpnPreferencesStore.setLaunchIntoYoutubeMode(reactApplicationContext, enabled)
    promise.resolve(prefs.toWritableMap())
  }

  @ReactMethod
  fun setFilterToggles(
    globalEnabled: Boolean,
    vietnamEnabled: Boolean,
    autoStartOnBoot: Boolean,
    promise: Promise,
  ) {
    val prefs =
      VpnPreferencesStore.setFilterToggles(
        reactApplicationContext,
        globalEnabled,
        vietnamEnabled,
        autoStartOnBoot,
      )
    promise.resolve(prefs.toWritableMap())
  }

  @ReactMethod
  fun addWhitelistedDomain(domain: String, promise: Promise) {
    val prefs = VpnPreferencesStore.addWhitelistedDomain(reactApplicationContext, domain)
    promise.resolve(prefs.toWritableMap())
  }

  @ReactMethod
  fun removeWhitelistedDomain(domain: String, promise: Promise) {
    val prefs = VpnPreferencesStore.removeWhitelistedDomain(reactApplicationContext, domain)
    promise.resolve(prefs.toWritableMap())
  }

  @ReactMethod
  fun addWhitelistedApp(packageName: String, promise: Promise) {
    val prefs = VpnPreferencesStore.addWhitelistedApp(reactApplicationContext, packageName)
    promise.resolve(prefs.toWritableMap())
  }

  @ReactMethod
  fun removeWhitelistedApp(packageName: String, promise: Promise) {
    val prefs = VpnPreferencesStore.removeWhitelistedApp(reactApplicationContext, packageName)
    promise.resolve(prefs.toWritableMap())
  }

  @ReactMethod
  fun addCustomCosmeticSelector(selector: String, promise: Promise) {
    val prefs = VpnPreferencesStore.addCustomCosmeticSelector(reactApplicationContext, selector)
    promise.resolve(prefs.toWritableMap())
  }

  @ReactMethod
  fun removeCustomCosmeticSelector(selector: String, promise: Promise) {
    val prefs =
      VpnPreferencesStore.removeCustomCosmeticSelector(reactApplicationContext, selector)
    promise.resolve(prefs.toWritableMap())
  }

  @ReactMethod
  fun startVpn(promise: Promise) {
    val context = reactApplicationContext
    val prepareIntent = VpnService.prepare(context)

    if (prepareIntent != null) {
      val activity = context.currentActivity
      if (activity == null) {
        promise.reject("NO_ACTIVITY", "Không tìm thấy màn hình hiện tại để xin quyền VPN")
        return
      }
      pendingStartPromise = promise
      activity.startActivityForResult(prepareIntent, VPN_PERMISSION_REQUEST_CODE)
      return
    }

    launchVpnService()
    promise.resolve(VpnStateStore.snapshot().toWritableMap())
  }

  @ReactMethod
  fun stopVpn(promise: Promise) {
    val context = reactApplicationContext
    val stopIntent =
      Intent(context, AdVpnService::class.java).apply {
        action = AdVpnService.ACTION_STOP
      }
    context.startService(stopIntent)
    VpnStateStore.updateStatus("DISCONNECTED", null)
    promise.resolve(VpnStateStore.snapshot().toWritableMap())
  }

  @ReactMethod
  fun addListener(eventName: String) {}

  @ReactMethod
  fun removeListeners(count: Int) {}

  private fun launchVpnService() {
    val context = reactApplicationContext
    VpnStateStore.updateStatus("STARTING", null)
    val startIntent =
      Intent(context, AdVpnService::class.java).apply {
        action = AdVpnService.ACTION_START
      }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      context.startForegroundService(startIntent)
    } else {
      context.startService(startIntent)
    }
  }
}
