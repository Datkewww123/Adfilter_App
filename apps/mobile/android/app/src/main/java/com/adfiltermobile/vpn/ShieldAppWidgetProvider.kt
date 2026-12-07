package com.adfiltermobile.vpn

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import com.adfiltermobile.MainActivity
import com.adfiltermobile.R

/**
 * Widget màn hình chính Android hiển thị trạng thái Khiên VPN & số quảng cáo đã chặn.
 */
class ShieldAppWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray,
  ) {
    val snapshot = VpnStateStore.snapshot()
    val statusText =
      if (snapshot.status == "CONNECTED") {
        "ĐANG BẢO VỆ TOÀN HỆ THỐNG"
      } else {
        "ĐANG TẮT KHIÊN BẢO VỆ"
      }
    val blockedText = "Đã chặn: ${snapshot.blockedCount} QC"

    val launchIntent = Intent(context, MainActivity::class.java)
    val pendingIntent =
      PendingIntent.getActivity(
        context,
        0,
        launchIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )

    for (widgetId in appWidgetIds) {
      val views = RemoteViews(context.packageName, R.layout.shield_widget)
      views.setTextViewText(R.id.widget_status, statusText)
      views.setTextViewText(R.id.widget_blocked_count, blockedText)
      views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)
      appWidgetManager.updateAppWidget(widgetId, views)
    }
  }
}
