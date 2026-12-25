package com.adfiltermobile.vpn

import com.adfiltermobile.billing.AdBillingModule
import com.adfiltermobile.cast.AdCastModule
import com.adfiltermobile.media.AdMediaModule
import com.adfiltermobile.tv.AdTvModule
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class AdVpnPackage : BaseReactPackage() {

  override fun getModule(
    name: String,
    reactContext: ReactApplicationContext,
  ): NativeModule? =
    when (name) {
      AdVpnModule.NAME -> AdVpnModule(reactContext)
      AdBillingModule.NAME -> AdBillingModule(reactContext)
      AdMediaModule.NAME -> AdMediaModule(reactContext)
      AdTvModule.NAME -> AdTvModule(reactContext)
      AdCastModule.NAME -> AdCastModule(reactContext)
      else -> null
    }

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider =
    ReactModuleInfoProvider {
      mapOf(
        AdVpnModule.NAME to
          ReactModuleInfo(
            name = AdVpnModule.NAME,
            className = AdVpnModule::class.java.name,
            canOverrideExistingModule = false,
            needsEagerInit = false,
            isCxxModule = false,
            isTurboModule = false,
          ),
        AdBillingModule.NAME to
          ReactModuleInfo(
            name = AdBillingModule.NAME,
            className = AdBillingModule::class.java.name,
            canOverrideExistingModule = false,
            needsEagerInit = false,
            isCxxModule = false,
            isTurboModule = false,
          ),
        AdMediaModule.NAME to
          ReactModuleInfo(
            name = AdMediaModule.NAME,
            className = AdMediaModule::class.java.name,
            canOverrideExistingModule = false,
            needsEagerInit = false,
            isCxxModule = false,
            isTurboModule = false,
          ),
        AdTvModule.NAME to
          ReactModuleInfo(
            name = AdTvModule.NAME,
            className = AdTvModule::class.java.name,
            canOverrideExistingModule = false,
            needsEagerInit = false,
            isCxxModule = false,
            isTurboModule = false,
          ),
        AdCastModule.NAME to
          ReactModuleInfo(
            name = AdCastModule.NAME,
            className = AdCastModule::class.java.name,
            canOverrideExistingModule = false,
            needsEagerInit = false,
            isCxxModule = false,
            isTurboModule = false,
          ),
      )
    }
}