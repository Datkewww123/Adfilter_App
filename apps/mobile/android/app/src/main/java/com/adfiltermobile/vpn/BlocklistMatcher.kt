package com.adfiltermobile.vpn

import java.io.BufferedReader
import java.io.InputStream
import java.io.InputStreamReader

class BlocklistMatcher(initialDomains: Iterable<String> = emptyList()) {

  private val blockedSet = HashSet<String>()

  init {
    for (raw in initialDomains) {
      val normalized = normalizeHost(raw)
      if (normalized.isNotEmpty() && !isProtectedHost(normalized)) {
        blockedSet.add(normalized)
      }
    }
  }

  val size: Int
    get() = blockedSet.size

  fun shouldBlock(
    rawHost: String,
    userWhitelistedDomains: Set<String> = emptySet(),
  ): Boolean {
    val host = normalizeHost(rawHost)
    if (host.isEmpty() || isProtectedHost(host) || isUserWhitelisted(host, userWhitelistedDomains)) {
      return false
    }

    var current = host
    while (current.isNotEmpty()) {
      if (blockedSet.contains(current)) {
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

  companion object {
    private val PROTECTED_SUFFIXES =
      listOf(
        "vietcombank.com.vn",
        "vietinbank.vn",
        "bidv.com.vn",
        "agribank.com.vn",
        "techcombank.com.vn",
        "mbbank.com.vn",
        "vpbank.com.vn",
        "acb.com.vn",
        "tpb.vn",
        "sacombank.com.vn",
        "paypal.com",
        "stripe.com",
        "momo.vn",
        "zalopay.vn",
        "vnpay.vn",
        "accounts.google.com",
        "login.microsoftonline.com",
        "login.live.com",
        "appleid.apple.com",
        "id.zalo.me",
        "youtube.com",
        "youtu.be",
        "googlevideo.com",
        "ytimg.com",
      )

    private val FALLBACK_DOMAINS =
      listOf(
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

    fun normalizeHost(raw: String): String =
      raw.trim().lowercase().trimEnd('.')

    fun isProtectedHost(rawHost: String): Boolean {
      val host = normalizeHost(rawHost)
      if (host.isEmpty()) {
        return false
      }
      return PROTECTED_SUFFIXES.any { protectedDomain ->
        host == protectedDomain || host.endsWith(".$protectedDomain")
      }
    }

    fun isUserWhitelisted(host: String, whitelist: Set<String>): Boolean {
      if (whitelist.isEmpty()) {
        return false
      }
      return whitelist.any { w ->
        host == w || host.endsWith(".$w")
      }
    }

    fun fromAssetStream(inputStream: InputStream): BlocklistMatcher {
      val domains = mutableListOf<String>()
      BufferedReader(InputStreamReader(inputStream, Charsets.UTF_8)).use { reader ->
        var line: String? = reader.readLine()
        while (line != null) {
          val trimmed = line.trim()
          if (trimmed.isNotEmpty() && !trimmed.startsWith("#")) {
            domains.add(trimmed)
          }
          line = reader.readLine()
        }
      }
      if (domains.isEmpty()) {
        return defaultFallback()
      }
      return BlocklistMatcher(domains)
    }

    fun defaultFallback(): BlocklistMatcher = BlocklistMatcher(FALLBACK_DOMAINS)
  }
}
