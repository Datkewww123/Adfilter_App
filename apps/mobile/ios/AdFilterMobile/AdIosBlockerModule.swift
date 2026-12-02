import BackgroundTasks
import Foundation
import React
import SafariServices

/// Native Module iOS kết nối React Native với `SFContentBlockerManager` và `BGAppRefreshTask`.
@objc(AdIosBlockerModule)
final class AdIosBlockerModule: NSObject {
  static let backgroundRefreshTaskId = "com.adfilter.mobile.rules-refresh"

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }

  /// Truy vấn trạng thái bật/tắt hiện tại trong Settings → Safari → Extensions của cả 4 Content Blocker.
  @objc
  func getBlockerStates(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let categories = AppGroupRuleStore.BlockerCategory.allCases
    let group = DispatchGroup()
    let lock = NSLock()
    var results: [[String: Any]] = []

    for category in categories {
      group.enter()
      let bundleId = category.bundleIdentifier
      let ruleCount = AppGroupRuleStore.shared.countRules(for: category)

      SFContentBlockerManager.getStateOfContentBlocker(withIdentifier: bundleId) { state, error in
        let entry: [String: Any] = [
          "category": category.rawValue,
          "bundleId": bundleId,
          "enabled": state?.isEnabled ?? false,
          "ruleCount": ruleCount,
          "error": error?.localizedDescription as Any,
        ]
        lock.lock()
        results.append(entry)
        lock.unlock()
        group.leave()
      }
    }

    group.notify(queue: .main) {
      let ordered = results.sorted {
        ($0["category"] as? String ?? "") < ($1["category"] as? String ?? "")
      }
      resolve(ordered)
    }
  }

  /// Yêu cầu Safari biên dịch lại bộ luật mới cho cả 4 Content Blocker và đo tổng thời gian nạp (ms).
  @objc
  func reloadAllBlockers(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let startTime = CFAbsoluteTimeGetCurrent()
    let categories = AppGroupRuleStore.BlockerCategory.allCases
    let group = DispatchGroup()
    let lock = NSLock()
    var reloadedCount = 0
    var errors: [String] = []

    for category in categories {
      group.enter()
      SFContentBlockerManager.reloadContentBlocker(withIdentifier: category.bundleIdentifier) { error in
        lock.lock()
        if let err = error {
          errors.append("\(category.rawValue): \(err.localizedDescription)")
        } else {
          reloadedCount += 1
        }
        lock.unlock()
        group.leave()
      }
    }

    group.notify(queue: .main) {
      let elapsedMs = Int(((CFAbsoluteTimeGetCurrent() - startTime) * 1000.0).rounded())
      resolve([
        "reloadedCount": reloadedCount,
        "totalBlockers": categories.count,
        "loadTimeMs": elapsedMs,
        "errors": errors,
      ])
    }
  }

  /// Đăng ký tác vụ nền `BGAppRefreshTask` tự động làm mới gói luật Safari mỗi 24 giờ.
  @objc
  func scheduleBackgroundRuleRefresh(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let request = BGAppRefreshTaskRequest(identifier: Self.backgroundRefreshTaskId)
    request.earliestBeginDate = Date(timeIntervalSinceNow: 24 * 60 * 60)

    do {
      try BGTaskScheduler.shared.submit(request)
      resolve(["scheduled": true, "taskId": Self.backgroundRefreshTaskId])
    } catch {
      reject("BG_REFRESH_ERROR", "Không thể lập lịch BGAppRefreshTask: \(error.localizedDescription)", error)
    }
  }
}
