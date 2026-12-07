import SwiftUI
import WidgetKit

struct ShieldWidgetEntry: TimelineEntry {
  let date: Date
  let rulesCount: Int
  let protectionLevel: String
}

struct ShieldWidgetProvider: TimelineProvider {
  private let appGroupId = "group.com.adfilter"

  func placeholder(in context: Context) -> ShieldWidgetEntry {
    ShieldWidgetEntry(date: Date(), rulesCount: 57, protectionLevel: "Strict")
  }

  func getSnapshot(in context: Context, completion: @escaping (ShieldWidgetEntry) -> Void) {
    completion(loadCurrentEntry())
  }

  func getTimeline(
    in context: Context,
    completion: @escaping (Timeline<ShieldWidgetEntry>) -> Void
  ) {
    let entry = loadCurrentEntry()
    let nextUpdate = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date()
    completion(Timeline(entries: [entry], policy: .after(nextUpdate)))
  }

  private func loadCurrentEntry() -> ShieldWidgetEntry {
    let defaults = UserDefaults(suiteName: appGroupId)
    let rulesCount = defaults?.integer(forKey: "ios_total_rules") ?? 57
    let level = defaults?.string(forKey: "protection_level") ?? "Basic"
    return ShieldWidgetEntry(date: Date(), rulesCount: rulesCount, protectionLevel: level)
  }
}

struct ShieldWidgetEntryView: View {
  var entry: ShieldWidgetProvider.Entry

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text("AdFilter Shield")
        .font(.headline)
        .foregroundColor(Color(red: 0.22, green: 0.74, blue: 0.97))
      Text("Mode: \(entry.protectionLevel)")
        .font(.subheadline.bold())
        .foregroundColor(.white)
      Text("\(entry.rulesCount) Safari rules")
        .font(.caption)
        .foregroundColor(Color(red: 0.20, green: 0.83, blue: 0.60))
    }
    .padding()
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .background(Color(red: 0.04, green: 0.07, blue: 0.13))
  }
}

struct ShieldWidget: Widget {
  let kind: String = "AdFilterShieldWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: ShieldWidgetProvider()) { entry in
      ShieldWidgetEntryView(entry: entry)
    }
    .configurationDisplayName("AdFilter Shield")
    .description("Theo dõi trạng thái bảo vệ & số luật chặn quảng cáo trên iOS.")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}
