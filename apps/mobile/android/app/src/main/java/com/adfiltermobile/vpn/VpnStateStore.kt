package com.adfiltermobile.vpn

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArraySet
import java.util.concurrent.atomic.AtomicLong

data class DnsLogItem(
  val id: Long,
  val timestamp: Long,
  val domain: String,
  val blocked: Boolean,
)

data class VpnStateData(
  val status: String,
  val blockedCount: Long,
  val allowedCount: Long,
  val loadedRulesCount: Long,
  val lastBlockedDomain: String?,
  val errorMessage: String?,
  val recentLogs: List<DnsLogItem>,
  val topBlocked: List<Pair<String, Long>>,
) {
  fun toWritableMap(): WritableMap {
    val map = Arguments.createMap()
    map.putString("status", status)
    map.putDouble("blockedCount", blockedCount.toDouble())
    map.putDouble("allowedCount", allowedCount.toDouble())
    map.putDouble("loadedRulesCount", loadedRulesCount.toDouble())
    if (lastBlockedDomain != null) {
      map.putString("lastBlockedDomain", lastBlockedDomain)
    } else {
      map.putNull("lastBlockedDomain")
    }
    if (errorMessage != null) {
      map.putString("errorMessage", errorMessage)
    } else {
      map.putNull("errorMessage")
    }

    val logsArray = Arguments.createArray()
    for (item in recentLogs) {
      val logMap = Arguments.createMap()
      logMap.putDouble("id", item.id.toDouble())
      logMap.putDouble("timestamp", item.timestamp.toDouble())
      logMap.putString("domain", item.domain)
      logMap.putBoolean("blocked", item.blocked)
      logsArray.pushMap(logMap)
    }
    map.putArray("recentLogs", logsArray)

    val topArray = Arguments.createArray()
    for ((domain, count) in topBlocked) {
      val topMap = Arguments.createMap()
      topMap.putString("domain", domain)
      topMap.putDouble("count", count.toDouble())
      topArray.pushMap(topMap)
    }
    map.putArray("topBlocked", topArray)

    return map
  }
}

object VpnStateStore {
  private const val MAX_RECENT_LOGS = 50
  @Volatile private var status: String = "DISCONNECTED"
  private val blockedCount = AtomicLong(0)
  private val allowedCount = AtomicLong(0)
  private val loadedRulesCount = AtomicLong(0)
  private val logIdSequence = AtomicLong(1)
  @Volatile private var lastBlockedDomain: String? = null
  @Volatile private var errorMessage: String? = null

  private val recentLogs = ArrayDeque<DnsLogItem>()
  private val blockedDomainCounts = ConcurrentHashMap<String, Long>()
  private val blockedAppCounts = ConcurrentHashMap<String, Long>()
  private val listeners = CopyOnWriteArraySet<(VpnStateData) -> Unit>()

  @Synchronized
  fun snapshot(): VpnStateData {
    val top =
      blockedDomainCounts.entries
        .sortedWith(compareByDescending<Map.Entry<String, Long>> { it.value }.thenBy { it.key })
        .take(5)
        .map { it.key to it.value }

    return VpnStateData(
      status = status,
      blockedCount = blockedCount.get(),
      allowedCount = allowedCount.get(),
      loadedRulesCount = loadedRulesCount.get(),
      lastBlockedDomain = lastBlockedDomain,
      errorMessage = errorMessage,
      recentLogs = recentLogs.toList(),
      topBlocked = top,
    )
  }

  fun updateStatus(newStatus: String, error: String? = null) {
    status = newStatus
    errorMessage = error
    dispatch()
  }

  fun setLoadedRules(count: Long) {
    loadedRulesCount.set(count)
    dispatch()
  }

  fun recordBlocked(domain: String, sourcePackage: String? = null) {
    val clean = BlocklistMatcher.normalizeHost(domain)
    blockedCount.incrementAndGet()
    lastBlockedDomain = clean
    blockedDomainCounts.compute(clean) { _, prev -> (prev ?: 0L) + 1L }
    if (!sourcePackage.isNullOrBlank() && sourcePackage != "unknown") {
      blockedAppCounts.compute(sourcePackage) { _, prev -> (prev ?: 0L) + 1L }
    }
    appendLog(clean, true)
    dispatch()
  }

  fun topBlockedApps(limit: Int = 5): List<Pair<String, Long>> =
    blockedAppCounts.entries
      .sortedWith(compareByDescending<Map.Entry<String, Long>> { it.value }.thenBy { it.key })
      .take(limit)
      .map { it.key to it.value }

  fun recordAllowed(domain: String = "") {
    allowedCount.incrementAndGet()
    if (domain.isNotBlank()) {
      appendLog(BlocklistMatcher.normalizeHost(domain), false)
    }
    dispatch()
  }

  @Synchronized
  fun clearStats() {
    blockedCount.set(0)
    allowedCount.set(0)
    lastBlockedDomain = null
    recentLogs.clear()
    blockedDomainCounts.clear()
    blockedAppCounts.clear()
    dispatch()
  }

  @Synchronized
  private fun appendLog(domain: String, blocked: Boolean) {
    if (domain.isEmpty()) {
      return
    }
    recentLogs.addFirst(
      DnsLogItem(
        id = logIdSequence.getAndIncrement(),
        timestamp = System.currentTimeMillis(),
        domain = domain,
        blocked = blocked,
      ),
    )
    while (recentLogs.size > MAX_RECENT_LOGS) {
      recentLogs.removeLast()
    }
  }

  fun addListener(listener: (VpnStateData) -> Unit) {
    listeners.add(listener)
  }

  fun removeListener(listener: (VpnStateData) -> Unit) {
    listeners.remove(listener)
  }

  private fun dispatch() {
    val current = snapshot()
    for (listener in listeners) {
      listener(current)
    }
  }
}
