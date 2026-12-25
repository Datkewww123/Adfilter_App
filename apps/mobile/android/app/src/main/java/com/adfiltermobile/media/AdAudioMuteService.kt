package com.adfiltermobile.media

import android.content.ComponentName
import android.content.Context
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Dịch vụ tắt tiếng quảng cáo âm thanh tùy chọn (Opt-in mặc định TẮT) trên Android.
 * Lắng nghe REAL-TIME qua MediaSessionManager.OnActiveSessionsChangedListener + MediaController.Callback
 * (song song với onNotificationPosted) để tắt tiếng STREAM_MUSIC ngay khi Spotify/SoundCloud/Tidal chuyển sang QC.
 * Miễn trừ Podcast dài >= 5 phút và có watchdog tự mở tiếng sau 45 giây.
 * Không lưu trữ, không ghi log nội dung thông báo và không gửi bất kỳ dữ liệu nào ra ngoài.
 */
class AdAudioMuteService : NotificationListenerService() {

  companion object {
    const val PREFS_NAME = "adfilter_media_prefs"
    const val KEY_AUDIO_MUTE_ENABLED = "audio_mute_enabled"
    const val KEY_MONITORED_PACKAGES = "monitored_packages"
    const val KEY_ADS_MUTED_COUNT = "ads_muted_count"
    private const val WATCHDOG_TIMEOUT_MS = 45_000L
    private const val PODCAST_MIN_DURATION_MS = 300_000L
    private const val SHORT_AD_MAX_DURATION_MS = 35_000L

    val DEFAULT_PACKAGES =
      setOf(
        "com.spotify.music",
        "com.spotify.lite",
        "com.soundcloud.android",
        "com.aspiro.tidal",
      )

    private val AD_TITLE_TERMS =
      setOf(
        "advertisement",
        "quảng cáo",
        "quang cao",
        "spotify",
        "sponsored",
        "werbung",
        "publicité",
        "anuncio",
        "ad",
      )

    private val GENERIC_ARTISTS =
      setOf("", "spotify", "soundcloud", "tidal", "advertisement", "quảng cáo", "sponsored")

    fun isNotificationAccessGranted(context: Context): Boolean {
      val flat =
        Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
          ?: return false
      val cn = ComponentName(context, AdAudioMuteService::class.java).flattenToString()
      return flat.contains(cn)
    }

    fun isEnabled(context: Context): Boolean =
      context.applicationContext
        .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .getBoolean(KEY_AUDIO_MUTE_ENABLED, false)

    fun setEnabled(context: Context, enabled: Boolean) {
      context.applicationContext
        .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putBoolean(KEY_AUDIO_MUTE_ENABLED, enabled)
        .apply()
    }

    fun getMonitoredPackages(context: Context): Set<String> =
      context.applicationContext
        .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .getStringSet(KEY_MONITORED_PACKAGES, DEFAULT_PACKAGES)
        ?: DEFAULT_PACKAGES

    fun setMonitoredPackages(context: Context, packages: Set<String>) {
      context.applicationContext
        .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putStringSet(KEY_MONITORED_PACKAGES, packages)
        .apply()
    }

    fun getAdsMutedCount(context: Context): Int =
      context.applicationContext
        .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .getInt(KEY_ADS_MUTED_COUNT, 0)

    private fun incrementAdsMutedCount(context: Context) {
      val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val next = prefs.getInt(KEY_ADS_MUTED_COUNT, 0) + 1
      prefs.edit().putInt(KEY_ADS_MUTED_COUNT, next).apply()
    }
  }

  private val handler = Handler(Looper.getMainLooper())
  private var isMutedByAdFilter = false
  private var previousVolume: Int? = null
  private val watchdogRunnable = Runnable { restoreVolume() }
  private val activeCallbacks = mutableMapOf<MediaController, MediaController.Callback>()
  private var sessionsChangedListener: MediaSessionManager.OnActiveSessionsChangedListener? = null

  override fun onListenerConnected() {
    super.onListenerConnected()
    registerRealtimeSessionListener()
  }

  override fun onListenerDisconnected() {
    unregisterRealtimeSessionListener()
    restoreVolume()
    super.onListenerDisconnected()
  }

  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    super.onNotificationPosted(sbn)
    if (!isEnabled(this)) {
      restoreVolume()
      return
    }
    val pkg = sbn?.packageName ?: return
    val monitored = getMonitoredPackages(this)
    if (!monitored.contains(pkg)) {
      return
    }
    inspectActiveMediaSessions(monitored)
  }

  override fun onDestroy() {
    unregisterRealtimeSessionListener()
    restoreVolume()
    handler.removeCallbacks(watchdogRunnable)
    super.onDestroy()
  }

  private fun registerRealtimeSessionListener() {
    val manager = getSystemService(Context.MEDIA_SESSION_SERVICE) as? MediaSessionManager ?: return
    val component = ComponentName(this, AdAudioMuteService::class.java)
    unregisterRealtimeSessionListener()

    val listener =
      MediaSessionManager.OnActiveSessionsChangedListener { controllers ->
        syncControllerCallbacks(controllers.orEmpty())
      }
    sessionsChangedListener = listener
    try {
      manager.addOnActiveSessionsChangedListener(listener, component, handler)
      syncControllerCallbacks(manager.getActiveSessions(component))
    } catch (_: SecurityException) {
      sessionsChangedListener = null
    }
  }

  private fun unregisterRealtimeSessionListener() {
    val manager = getSystemService(Context.MEDIA_SESSION_SERVICE) as? MediaSessionManager
    sessionsChangedListener?.let { listener ->
      try {
        manager?.removeOnActiveSessionsChangedListener(listener)
      } catch (_: Exception) {
        // Bỏ qua lỗi khi hệ thống thu hồi quyền
      }
    }
    sessionsChangedListener = null
    for ((controller, callback) in activeCallbacks) {
      try {
        controller.unregisterCallback(callback)
      } catch (_: Exception) {
        // Bỏ qua lỗi controller đã hủy
      }
    }
    activeCallbacks.clear()
  }

  private fun syncControllerCallbacks(controllers: List<MediaController>) {
    val monitored = getMonitoredPackages(this)
    val relevant = controllers.filter { monitored.contains(it.packageName) }
    val stale = activeCallbacks.keys.filter { existing -> relevant.none { it == existing } }
    for (controller in stale) {
      activeCallbacks.remove(controller)?.let { cb ->
        try {
          controller.unregisterCallback(cb)
        } catch (_: Exception) {}
      }
    }

    for (controller in relevant) {
      if (!activeCallbacks.containsKey(controller)) {
        val cb =
          object : MediaController.Callback() {
            override fun onMetadataChanged(metadata: MediaMetadata?) {
              if (!isEnabled(this@AdAudioMuteService)) {
                restoreVolume()
                return
              }
              evaluateControllerMetadata(controller, metadata)
            }

            override fun onPlaybackStateChanged(state: PlaybackState?) {
              if (!isEnabled(this@AdAudioMuteService)) {
                restoreVolume()
                return
              }
              if (state?.state == PlaybackState.STATE_PAUSED || state?.state == PlaybackState.STATE_STOPPED) {
                restoreVolume()
                return
              }
              evaluateControllerMetadata(controller, controller.metadata)
            }
          }
        controller.registerCallback(cb, handler)
        activeCallbacks[controller] = cb
      }
      if (isEnabled(this)) {
        evaluateControllerMetadata(controller, controller.metadata)
      }
    }
  }

  private fun inspectActiveMediaSessions(monitored: Set<String>) {
    val manager = getSystemService(Context.MEDIA_SESSION_SERVICE) as? MediaSessionManager ?: return
    val component = ComponentName(this, AdAudioMuteService::class.java)
    val controllers: List<MediaController> =
      try {
        manager.getActiveSessions(component)
      } catch (_: SecurityException) {
        return
      }

    syncControllerCallbacks(controllers)
    val controller = controllers.firstOrNull { monitored.contains(it.packageName) } ?: return
    evaluateControllerMetadata(controller, controller.metadata)
  }

  private fun evaluateControllerMetadata(controller: MediaController, metadata: MediaMetadata?) {
    if (metadata == null) return
    if (!getMonitoredPackages(this).contains(controller.packageName)) return

    val title = metadata.getString(MediaMetadata.METADATA_KEY_TITLE)?.trim()?.lowercase().orEmpty()
    val artist = metadata.getString(MediaMetadata.METADATA_KEY_ARTIST)?.trim()?.lowercase().orEmpty()
    val mediaId = metadata.getString(MediaMetadata.METADATA_KEY_MEDIA_ID)?.trim()?.lowercase().orEmpty()
    val mediaUri = metadata.getString(MediaMetadata.METADATA_KEY_MEDIA_URI)?.trim()?.lowercase().orEmpty()
    val durationMs = metadata.getLong(MediaMetadata.METADATA_KEY_DURATION)
    val isAdFlag = metadata.getLong("android.media.metadata.ADVERTISEMENT") > 0L

    val strongSignal =
      isAdFlag || mediaId.startsWith("spotify:ad:") || mediaUri.startsWith("spotify:ad:")

    if (!strongSignal && durationMs >= PODCAST_MIN_DURATION_MS) {
      restoreVolume()
      return
    }

    val titleLooksLikeAd =
      AD_TITLE_TERMS.any { term -> title == term || title.startsWith("$term ") }
    val genericArtist = GENERIC_ARTISTS.contains(artist)
    val isShortAd = durationMs in 1..SHORT_AD_MAX_DURATION_MS

    val detectedAd =
      strongSignal || (titleLooksLikeAd && (genericArtist || isShortAd)) || (isShortAd && genericArtist)

    if (detectedAd) {
      muteForAd()
    } else {
      restoreVolume()
    }
  }

  private fun muteForAd() {
    val audio = getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    if (!isMutedByAdFilter) {
      previousVolume = audio.getStreamVolume(AudioManager.STREAM_MUSIC)
      isMutedByAdFilter = true
      audio.setStreamVolume(AudioManager.STREAM_MUSIC, 0, 0)
      incrementAdsMutedCount(this)
      handler.removeCallbacks(watchdogRunnable)
      handler.postDelayed(watchdogRunnable, WATCHDOG_TIMEOUT_MS)
    }
  }

  private fun restoreVolume() {
    if (!isMutedByAdFilter) return
    val audio = getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    val target = previousVolume
    if (audio != null && target != null) {
      audio.setStreamVolume(AudioManager.STREAM_MUSIC, target, 0)
    }
    isMutedByAdFilter = false
    previousVolume = null
    handler.removeCallbacks(watchdogRunnable)
  }
}
