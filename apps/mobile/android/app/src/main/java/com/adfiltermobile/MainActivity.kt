package com.adfiltermobile

import android.content.Intent
import android.os.Bundle
import com.adfiltermobile.media.SharedUrlHolder
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    handleIncomingIntent(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    handleIncomingIntent(intent)
  }

  private fun handleIncomingIntent(incoming: Intent?) {
    if (incoming == null) return
    when (incoming.action) {
      Intent.ACTION_SEND -> {
        if (incoming.type?.startsWith("text/") == true) {
          val sharedText = incoming.getStringExtra(Intent.EXTRA_TEXT)
          SharedUrlHolder.setPendingUrl(sharedText)
        }
      }
      Intent.ACTION_VIEW -> {
        SharedUrlHolder.setPendingUrl(incoming.dataString)
      }
    }
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "AdFilterMobile"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
