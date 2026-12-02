import Foundation

/// Extension handler dùng chung cho cả 4 target Safari Content Blocker trên iOS:
/// - `com.adfilter.mobile.blocker-general`
/// - `com.adfilter.mobile.blocker-adnetworks`
/// - `com.adfilter.mobile.blocker-trackers`
/// - `com.adfilter.mobile.blocker-vietnam`
class ContentBlockerRequestHandler: NSObject, NSExtensionRequestHandling {
  func beginRequest(with context: NSExtensionContext) {
    let category = resolveCategoryFromBundleId(Bundle.main.bundleIdentifier ?? "")
    let ruleFileURL = resolveSharedOrBundledURL(for: category)

    guard let fileURL = ruleFileURL,
          let attachment = NSItemProvider(contentsOf: fileURL) else {
      context.completeRequest(returningItems: [], completionHandler: nil)
      return
    }

    let item = NSExtensionItem()
    item.attachments = [attachment]
    context.completeRequest(returningItems: [item], completionHandler: nil)
  }

  private func resolveCategoryFromBundleId(_ bundleId: String) -> String {
    if bundleId.hasSuffix("adnetworks") { return "adnetworks" }
    if bundleId.hasSuffix("trackers") { return "trackers" }
    if bundleId.hasSuffix("vietnam") { return "vietnam" }
    return "general"
  }

  private func resolveSharedOrBundledURL(for category: String) -> URL? {
    let fileName = "blocker-\(category).json"
    if let container = FileManager.default.containerURL(
      forSecurityApplicationGroupIdentifier: "group.com.adfilter"
    ) {
      let sharedURL = container
        .appendingPathComponent("RulePacks", isDirectory: true)
        .appendingPathComponent(fileName)
      if FileManager.default.fileExists(atPath: sharedURL.path) {
        return sharedURL
      }
    }
    return Bundle.main.url(
      forResource: "blocker-\(category)",
      withExtension: "json",
      subdirectory: "SharedRulePacks"
    )
  }
}
