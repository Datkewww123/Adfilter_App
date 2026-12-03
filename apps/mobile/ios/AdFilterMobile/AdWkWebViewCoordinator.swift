import Foundation
import WebKit

/// Bộ điều phối Trình duyệt tích hợp trên iOS (`WKWebView`):
/// - Nạp bộ luật `WKContentRuleList` từ App Group `group.com.adfilter`.
/// - Tiêm kịch bản `WKUserScript` ở `.atDocumentStart` (Cosmetic CSS + YouTube Defuser).
final class AdWkWebViewCoordinator {
  static let shared = AdWkWebViewCoordinator()
  private init() {}

  func attachProtection(
    to userContentController: WKUserContentController,
    injectScriptSource: String,
    completion: @escaping (Int) -> Void
  ) {
    userContentController.removeAllUserScripts()
    if !injectScriptSource.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
      let script = WKUserScript(
        source: injectScriptSource,
        injectionTime: .atDocumentStart,
        forMainFrameOnly: true
      )
      userContentController.addUserScript(script)
    }

    let store = WKContentRuleListStore.default()
    let categories = AppGroupRuleStore.BlockerCategory.allCases
    let group = DispatchGroup()
    var compiledCount = 0

    for category in categories {
      guard let fileURL = AppGroupRuleStore.shared.resolveRuleFileURL(for: category),
            let jsonText = try? String(contentsOf: fileURL, encoding: .utf8) else {
        continue
      }
      group.enter()
      store?.compileContentRuleList(
        forIdentifier: category.bundleIdentifier,
        encodedContentRuleList: jsonText
      ) { ruleList, _ in
        if let list = ruleList {
          DispatchQueue.main.async {
            userContentController.add(list)
          }
          compiledCount += 1
        }
        group.leave()
      }
    }

    group.notify(queue: .main) {
      completion(compiledCount)
    }
  }
}
