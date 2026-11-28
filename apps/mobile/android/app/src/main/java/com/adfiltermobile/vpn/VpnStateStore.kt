package com.adfiltermobile.vpn

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import java.util.concurrent.CopyOnWriteArraySet
import java.util.concurrent.atomic.AtomicLong

data class VpnStateData(
  val status: String,
  val blockedCount: Long,
  val allowedCount: Long,
  val loadedRulesCount: Long,
  val lastBlockedDomain: String?,
  val errorMessage: String?,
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
    return map
  }
}

object VpnStateStore {
  @Volatile private var status: String = "DISCONNECTED"
  private val blockedCount = AtomicLong(0)
  private val allowedCount = AtomicLong(0)
  private val loadedRulesCount = AtomicLong(0)
  @Volatile private var lastBlockedDomain: String? = null
  @Volatile private var errorMessage: String? = null

  private val listeners = CopyOnWriteArraySet<(VpnStateData) -> Unit>()

  fun snapshot(): VpnStateData =
    VpnStateData(
      status = status,
      blockedCount = blockedCount.get(),
      allowedCount = allowedCount.get(),
      loadedRulesCount = loadedRulesCount.get(),
      lastBlockedDomain = lastBlockedDomain,
      errorMessage = errorMessage,
    )

  fun updateStatus(newStatus: String, error: String? = null) {
    status = newStatus
    errorMessage = error
    dispatch()
  }

  fun setLoadedRules(count: Long) {
    loadedRulesCount.set(count)
    dispatch()
  }

  fun recordBlocked(domain: String) {
    blockedCount.incrementAndGet()
    lastBlockedDomain = domain
    dispatch()
  }

  fun recordAllowed() {
    allowedCount.incrementAndGet()
    dispatch()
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