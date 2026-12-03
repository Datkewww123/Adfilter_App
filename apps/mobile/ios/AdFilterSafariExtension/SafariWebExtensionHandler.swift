import Foundation
import SafariServices

/// Native message handler cho Safari Web Extension (`com.adfilter.mobile.safari-ext`),
/// đọc cấu hình Whitelist và luật Cosmetic tùy chỉnh từ App Group `group.com.adfilter`.
class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
  private let appGroupId = "group.com.adfilter"

  func beginRequest(with context: NSExtensionContext) {
    let defaults = UserDefaults(suiteName: appGroupId)
    let whitelistedDomains = defaults?.stringArray(forKey: "whitelisted_domains") ?? []
    let customSelectors = defaults?.stringArray(forKey: "custom_cosmetic_selectors") ?? []

    let responsePayload: [String: Any] = [
      "status": "ok",
      "appGroupId": appGroupId,
      "whitelistedDomains": whitelistedDomains,
      "customCosmeticSelectors": customSelectors,
    ]

    let response = NSExtensionItem()
    if #available(iOS 15.0, *) {
      response.userInfo = [SFExtensionMessageKey: responsePayload]
    }
    context.completeRequest(returningItems: [response], completionHandler: nil)
  }
}
