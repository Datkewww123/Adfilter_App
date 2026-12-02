import Foundation

/// Quản lý lưu trữ dùng chung bộ luật JSON giữa App chính và các Safari Content Blocker Extension
/// thông qua Apple App Group `group.com.adfilter`.
final class AppGroupRuleStore {
  static let shared = AppGroupRuleStore()
  static let appGroupId = "group.com.adfilter"

  enum BlockerCategory: String, CaseIterable {
    case general
    case adnetworks
    case trackers
    case vietnam

    var fileName: String {
      return "blocker-\(rawValue).json"
    }

    var bundleIdentifier: String {
      return "com.adfilter.mobile.blocker-\(rawValue)"
    }
  }

  private let fileManager = FileManager.default

  private init() {}

  func sharedContainerURL() -> URL? {
    return fileManager.containerURL(forSecurityApplicationGroupIdentifier: Self.appGroupId)
  }

  func ruleFileURL(for category: BlockerCategory) -> URL? {
    guard let container = sharedContainerURL() else {
      return nil
    }
    let dir = container.appendingPathComponent("RulePacks", isDirectory: true)
    if !fileManager.fileExists(atPath: dir.path) {
      try? fileManager.createDirectory(at: dir, withIntermediateDirectories: true)
    }
    return dir.appendingPathComponent(category.fileName)
  }

  /// Ghi đè an toàn (atomic) bộ luật JSON mới vào container App Group; giữ nguyên bản cũ nếu JSON không hợp lệ.
  func saveRulePack(jsonData: Data, for category: BlockerCategory) throws {
    // Kiểm tra định dạng JSON mảng trước khi ghi để tránh làm hỏng Safari Content Blocker
    let parsed = try JSONSerialization.jsonObject(with: jsonData, options: [])
    guard parsed is [Any] else {
      throw NSError(
        domain: "com.adfilter.ios.rules",
        code: 422,
        userInfo: [NSLocalizedDescriptionKey: "Rule pack JSON phải là một mảng WKContentRuleList hợp lệ"]
      )
    }

    guard let destination = ruleFileURL(for: category) else {
      throw NSError(
        domain: "com.adfilter.ios.rules",
        code: 500,
        userInfo: [NSLocalizedDescriptionKey: "Không truy cập được App Group container \(Self.appGroupId)"]
      )
    }

    try jsonData.write(to: destination, options: [.atomic])
  }

  /// Đọc đường dẫn file luật đã lưu trong App Group, fallback về file mặc định đóng gói sẵn trong Bundle.
  func resolveRuleFileURL(for category: BlockerCategory, bundle: Bundle = .main) -> URL? {
    if let sharedURL = ruleFileURL(for: category),
       fileManager.fileExists(atPath: sharedURL.path) {
      return sharedURL
    }
    return bundle.url(
      forResource: "blocker-\(category.rawValue)",
      withExtension: "json",
      subdirectory: "SharedRulePacks"
    )
  }

  /// Đếm số lượng luật trong file JSON của một blocker.
  func countRules(for category: BlockerCategory, bundle: Bundle = .main) -> Int {
    guard let url = resolveRuleFileURL(for: category, bundle: bundle),
          let data = try? Data(contentsOf: url),
          let array = try? JSONSerialization.jsonObject(with: data, options: []) as? [Any] else {
      return 0
    }
    return array.count
  }
}
