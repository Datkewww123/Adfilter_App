package com.adfiltermobile.media

import java.util.concurrent.atomic.AtomicReference

/**
 * Bộ giữ tạm URL được chia sẻ từ YouTube/Chrome (ACTION_SEND) hoặc deep link (adfilter://open?url=...)
 * trong RAM cục bộ để tầng JavaScript đọc và mở trong BrowserScreen.
 * Không ghi đĩa, không gửi ra mạng.
 */
object SharedUrlHolder {
  private val pendingUrl = AtomicReference<String?>(null)

  fun setPendingUrl(rawText: String?) {
    val cleaned = rawText?.trim()
    if (!cleaned.isNullOrEmpty()) {
      pendingUrl.set(cleaned)
    }
  }

  fun consumePendingUrl(): String? = pendingUrl.getAndSet(null)
}
