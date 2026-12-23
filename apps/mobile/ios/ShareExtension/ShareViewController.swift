import UIKit
import UniformTypeIdentifiers

/// iOS Share Extension nhẹ để nhận liên kết từ YouTube, Chrome hoặc Safari
/// rồi chuyển tiếp trực tiếp vào AdFilter Mobile qua URL Scheme `adfilter://open?url=...`.
final class ShareViewController: UIViewController {
  override func viewDidAppear(_ animated: Bool) {
    super.viewDidAppear(animated)
    handleSharedItems()
  }

  private func handleSharedItems() {
    guard
      let items = extensionContext?.inputItems as? [NSExtensionItem],
      !items.isEmpty
    else {
      finishExtension()
      return
    }

    for item in items {
      guard let attachments = item.attachments else { continue }
      for provider in attachments {
        if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
          provider.loadItem(forTypeIdentifier: UTType.url.identifier, options: nil) { [weak self] data, _ in
            let urlString = (data as? URL)?.absoluteString ?? (data as? String)
            self?.forwardIfSafe(urlString)
          }
          return
        }
        if provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
          provider.loadItem(forTypeIdentifier: UTType.plainText.identifier, options: nil) { [weak self] data, _ in
            self?.forwardIfSafe(data as? String)
          }
          return
        }
      }
    }

    finishExtension()
  }

  private func forwardIfSafe(_ rawText: String?) {
    DispatchQueue.main.async { [weak self] in
      guard
        let self = self,
        let rawText = rawText,
        let extracted = self.extractHttpUrl(from: rawText),
        let encoded = extracted.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed),
        let deepLink = URL(string: "adfilter://open?url=\(encoded)")
      else {
        self?.finishExtension()
        return
      }

      self.openDeepLink(deepLink)
      self.finishExtension()
    }
  }

  private func extractHttpUrl(from text: String) -> String? {
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue) else {
      return nil
    }
    let range = NSRange(trimmed.startIndex..<trimmed.endIndex, in: trimmed)
    guard
      let match = detector.firstMatch(in: trimmed, options: [], range: range),
      let url = match.url,
      let scheme = url.scheme?.lowercased(),
      scheme == "http" || scheme == "https"
    else {
      return nil
    }
    return url.absoluteString
  }

  private func openDeepLink(_ url: URL) {
    var responder: UIResponder? = self
    let selector = sel_registerName("openURL:")
    while let current = responder {
      if current.responds(to: selector) {
        current.perform(selector, with: url)
        return
      }
      responder = current.next
    }
  }

  private func finishExtension() {
    extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
  }
}
