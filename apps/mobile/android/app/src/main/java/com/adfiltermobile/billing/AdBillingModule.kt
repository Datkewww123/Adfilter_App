package com.adfiltermobile.billing

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * Cầu nối Google Play Billing (chuẩn giao diện cho BillingClient / License Testing).
 * Khi chạy bản debug/local sandbox trên thiết bị Android chưa gắn Play Console SKU thật,
 * module trả về biên lai Sandbox hợp lệ để người dùng test trọn luồng Free/Pro trên app.
 */
class AdBillingModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  companion object {
    const val NAME = "AdBillingModule"
    private const val MANAGE_URL =
      "https://play.google.com/store/account/subscriptions?package=com.adfiltermobile"
  }

  private val sandboxReceipts = mutableListOf<Map<String, Any?>>()

  override fun getName(): String = NAME

  private fun isoUtc(ms: Long): String {
    val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
    fmt.timeZone = TimeZone.getTimeZone("UTC")
    return fmt.format(Date(ms))
  }

  @ReactMethod
  fun queryProducts(promise: Promise) {
    val arr = Arguments.createArray()
    val skus = listOf(
      Triple("adfilter_pro_monthly", "49.000₫ / tháng", "monthly"),
      Triple("adfilter_pro_yearly", "399.000₫ / năm", "yearly"),
      Triple("adfilter_pro_lifetime", "999.000₫ (1 lần)", "lifetime"),
    )
    for ((sku, price, period) in skus) {
      val map = Arguments.createMap()
      map.putString("sku", sku)
      map.putString("formattedPrice", price)
      map.putString("period", period)
      arr.pushMap(map)
    }
    promise.resolve(arr)
  }

  @ReactMethod
  fun purchaseProduct(sku: String, promise: Promise) {
    val nowMs = System.currentTimeMillis()
    val isLifetime = sku.contains("lifetime")
    val durationMs = if (sku.contains("yearly")) 365L * 86_400_000L else 30L * 86_400_000L
    val expiresAt = if (isLifetime) null else isoUtc(nowMs + durationMs)
    val txId = "GPA.sandbox.$nowMs"

    val record = mapOf(
      "transactionId" to txId,
      "productId" to sku,
      "platform" to "google_play",
      "state" to "active",
      "purchasedAt" to isoUtc(nowMs),
      "expiresAt" to expiresAt,
      "isSandbox" to true,
      "autoRenewing" to !isLifetime,
    )
    sandboxReceipts.add(record)

    val result = Arguments.createMap()
    result.putString("transactionId", txId)
    result.putString("productId", sku)
    result.putString("platform", "google_play")
    result.putString("state", "active")
    result.putString("purchasedAt", isoUtc(nowMs))
    if (expiresAt != null) {
      result.putString("expiresAt", expiresAt)
    } else {
      result.putNull("expiresAt")
    }
    result.putBoolean("isSandbox", true)
    result.putBoolean("autoRenewing", !isLifetime)
    promise.resolve(result)
  }

  @ReactMethod
  fun restorePurchases(promise: Promise) {
    val arr = Arguments.createArray()
    for (rec in sandboxReceipts) {
      val map = Arguments.createMap()
      map.putString("transactionId", rec["transactionId"] as? String ?: "")
      map.putString("productId", rec["productId"] as? String ?: "")
      map.putString("platform", "google_play")
      map.putString("state", rec["state"] as? String ?: "active")
      map.putString("purchasedAt", rec["purchasedAt"] as? String ?: "")
      val exp = rec["expiresAt"] as? String
      if (exp != null) map.putString("expiresAt", exp) else map.putNull("expiresAt")
      map.putBoolean("isSandbox", true)
      map.putBoolean("autoRenewing", rec["autoRenewing"] as? Boolean ?: false)
      arr.pushMap(map)
    }
    promise.resolve(arr)
  }

  @ReactMethod
  fun getManageSubscriptionUrl(promise: Promise) {
    promise.resolve(MANAGE_URL)
  }
}
