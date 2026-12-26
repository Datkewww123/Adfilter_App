package com.adfiltermobile.vpn

import android.content.Context
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap

data class ShieldPrefsData(
  val globalFilterEnabled: Boolean,
  val vietnamFilterEnabled: Boolean,
  val autoStartOnBoot: Boolean,
  val upstreamDns: String,
  val whitelistedDomains: List<String>,
  val whitelistedApps: List<String>,
  val customCosmeticSelectors: List<String>,
  val blockDohBypass: Boolean = true,
  val launchIntoYoutubeMode: Boolean = true,
) {
  fun toWritableMap(): WritableMap {
    val map = Arguments.createMap()
    map.putBoolean("globalFilterEnabled", globalFilterEnabled)
    map.putBoolean("vietnamFilterEnabled", vietnamFilterEnabled)
    map.putBoolean("autoStartOnBoot", autoStartOnBoot)
    map.putBoolean("blockDohBypass", blockDohBypass)
    map.putBoolean("launchIntoYoutubeMode", launchIntoYoutubeMode)
    map.putString("upstreamDns", upstreamDns)

    val domainsArray = Arguments.createArray()
    for (d in whitelistedDomains) {
      domainsArray.pushString(d)
    }
    map.putArray("whitelistedDomains", domainsArray)

    val appsArray = Arguments.createArray()
    for (app in whitelistedApps) {
      appsArray.pushString(app)
    }
    map.putArray("whitelistedApps", appsArray)

    val cosmeticArray = Arguments.createArray()
    for (selector in customCosmeticSelectors) {
      cosmeticArray.pushString(selector)
    }
    map.putArray("customCosmeticSelectors", cosmeticArray)
    return map
  }
}

object VpnPreferencesStore {
  private const val PREFS_NAME = "adfilter_shield_prefs"
  private const val KEY_GLOBAL_ENABLED = "global_filter_enabled"
  private const val KEY_VIETNAM_ENABLED = "vietnam_filter_enabled"
  private const val KEY_AUTO_START = "auto_start_on_boot"
  private const val KEY_UPSTREAM_DNS = "upstream_dns"
  private const val KEY_WHITELIST_DOMAINS = "whitelisted_domains"
  private const val KEY_WHITELIST_APPS = "whitelisted_apps"
  private const val KEY_CUSTOM_COSMETIC = "custom_cosmetic_selectors"
  private const val KEY_WAS_VPN_ACTIVE = "was_vpn_active"
  private const val KEY_BLOCK_DOH_BYPASS = "block_doh_bypass"
  private const val KEY_LAUNCH_YOUTUBE_MODE = "launch_into_youtube_mode"

  private val FORBIDDEN_SELECTORS =
    setOf("#movie_player", "video", "body", "html", "head", "main", "#app", "#root")

  private fun prefs(context: Context) =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  fun load(context: Context): ShieldPrefsData {
    val p = prefs(context)
    val domains =
      (p.getStringSet(KEY_WHITELIST_DOMAINS, emptySet()) ?: emptySet())
        .map { BlocklistMatcher.normalizeHost(it) }
        .filter { it.isNotEmpty() }
        .sorted()
    val apps =
      (p.getStringSet(KEY_WHITELIST_APPS, emptySet()) ?: emptySet())
        .map { it.trim() }
        .filter { it.isNotEmpty() }
        .sorted()
    val cosmetic =
      (p.getStringSet(KEY_CUSTOM_COSMETIC, emptySet()) ?: emptySet())
        .map { it.trim() }
        .filter { isSafeSelector(it) }
        .sorted()

    return ShieldPrefsData(
      globalFilterEnabled = p.getBoolean(KEY_GLOBAL_ENABLED, true),
      vietnamFilterEnabled = p.getBoolean(KEY_VIETNAM_ENABLED, true),
      autoStartOnBoot = p.getBoolean(KEY_AUTO_START, true),
      upstreamDns = p.getString(KEY_UPSTREAM_DNS, "cloudflare") ?: "cloudflare",
      whitelistedDomains = domains,
      whitelistedApps = apps,
      customCosmeticSelectors = cosmetic,
      blockDohBypass = p.getBoolean(KEY_BLOCK_DOH_BYPASS, true),
      launchIntoYoutubeMode = p.getBoolean(KEY_LAUNCH_YOUTUBE_MODE, true),
    )
  }

  private fun isSafeSelector(raw: String): Boolean {
    val sel = raw.trim()
    if (sel.isEmpty() || sel.length > 240) return false
    if (FORBIDDEN_SELECTORS.contains(sel.lowercase())) return false
    if (sel.contains('{') || sel.contains('}') || sel.contains('<') || sel.contains('>')) {
      return false
    }
    return true
  }

  fun resolveUpstreamDnsIp(context: Context): String =
    when (load(context).upstreamDns) {
      "google" -> "8.8.8.8"
      "quad9" -> "9.9.9.9"
      else -> "1.1.1.1"
    }

  fun setUpstreamDns(context: Context, provider: String): ShieldPrefsData {
    val normalized =
      when (provider.trim().lowercase()) {
        "google" -> "google"
        "quad9" -> "quad9"
        else -> "cloudflare"
      }
    prefs(context).edit().putString(KEY_UPSTREAM_DNS, normalized).apply()
    return load(context)
  }

  fun setFilterToggles(
    context: Context,
    globalEnabled: Boolean,
    vietnamEnabled: Boolean,
    autoStartOnBoot: Boolean,
  ): ShieldPrefsData {
    prefs(context)
      .edit()
      .putBoolean(KEY_GLOBAL_ENABLED, globalEnabled)
      .putBoolean(KEY_VIETNAM_ENABLED, vietnamEnabled)
      .putBoolean(KEY_AUTO_START, autoStartOnBoot)
      .apply()
    return load(context)
  }

  fun addWhitelistedDomain(context: Context, rawDomain: String): ShieldPrefsData {
    val domain = BlocklistMatcher.normalizeHost(rawDomain)
    if (domain.isEmpty() || !domain.contains('.')) {
      return load(context)
    }
    val current = HashSet(load(context).whitelistedDomains)
    current.add(domain)
    prefs(context).edit().putStringSet(KEY_WHITELIST_DOMAINS, current).apply()
    return load(context)
  }

  fun removeWhitelistedDomain(context: Context, rawDomain: String): ShieldPrefsData {
    val domain = BlocklistMatcher.normalizeHost(rawDomain)
    val current = HashSet(load(context).whitelistedDomains)
    current.remove(domain)
    prefs(context).edit().putStringSet(KEY_WHITELIST_DOMAINS, current).apply()
    return load(context)
  }

  fun addWhitelistedApp(context: Context, packageName: String): ShieldPrefsData {
    val pkg = packageName.trim()
    if (pkg.isEmpty() || !pkg.contains('.')) {
      return load(context)
    }
    val current = HashSet(load(context).whitelistedApps)
    current.add(pkg)
    prefs(context).edit().putStringSet(KEY_WHITELIST_APPS, current).apply()
    return load(context)
  }

  fun removeWhitelistedApp(context: Context, packageName: String): ShieldPrefsData {
    val pkg = packageName.trim()
    val current = HashSet(load(context).whitelistedApps)
    current.remove(pkg)
    prefs(context).edit().putStringSet(KEY_WHITELIST_APPS, current).apply()
    return load(context)
  }

  fun addCustomCosmeticSelector(context: Context, rawSelector: String): ShieldPrefsData {
    val sel = rawSelector.trim()
    if (!isSafeSelector(sel)) {
      return load(context)
    }
    val current = HashSet(load(context).customCosmeticSelectors)
    current.add(sel)
    prefs(context).edit().putStringSet(KEY_CUSTOM_COSMETIC, current).apply()
    return load(context)
  }

  fun removeCustomCosmeticSelector(context: Context, rawSelector: String): ShieldPrefsData {
    val sel = rawSelector.trim()
    val current = HashSet(load(context).customCosmeticSelectors)
    current.remove(sel)
    prefs(context).edit().putStringSet(KEY_CUSTOM_COSMETIC, current).apply()
    return load(context)
  }

  fun setBlockDohBypass(context: Context, enabled: Boolean): ShieldPrefsData {
    prefs(context).edit().putBoolean(KEY_BLOCK_DOH_BYPASS, enabled).apply()
    return load(context)
  }

  fun setLaunchIntoYoutubeMode(context: Context, enabled: Boolean): ShieldPrefsData {
    prefs(context).edit().putBoolean(KEY_LAUNCH_YOUTUBE_MODE, enabled).apply()
    return load(context)
  }

  fun setVpnActiveFlag(context: Context, active: Boolean) {
    prefs(context).edit().putBoolean(KEY_WAS_VPN_ACTIVE, active).apply()
  }

  fun shouldAutoResumeOnBoot(context: Context): Boolean {
    val p = prefs(context)
    return p.getBoolean(KEY_AUTO_START, true) && p.getBoolean(KEY_WAS_VPN_ACTIVE, false)
  }
}
