import Foundation

/// Đồng bộ cấu hình Smart DNS nhẹ giữa iPhone và Apple TV qua `NSUbiquitousKeyValueStore` (iCloud KVS).
/// - Chỉ đồng bộ `smartDnsProfileId`, `pairingCode` và `whitelistedDomains` (lọc bỏ `PROTECTED_DOMAINS`).
/// - Tuyệt đối KHÔNG bao giờ lưu hay đồng bộ lịch sử truy vấn tên miền (Quy tắc 8).
@objc(AdTvOsICloudSync)
final class AdTvOsICloudSync: NSObject {
  private let store = NSUbiquitousKeyValueStore.default
  private let protectedSuffixes = [
    "vietcombank.com.vn",
    "techcombank.com.vn",
    "mbbank.com.vn",
    "bidv.com.vn",
    "accounts.google.com",
    "appleid.apple.com",
    "momo.vn",
    "zalopay.vn",
    "vnpay.vn",
    "paypal.com"
  ]

  private func isProtectedDomain(_ domain: String) -> Bool {
    let lower = domain.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    return protectedSuffixes.contains { suffix in
      lower == suffix || lower.hasSuffix(".\(suffix)")
    }
  }

  @objc
  func pushSmartDnsConfig(
    _ profileId: String,
    pairingCode: String,
    whitelistedDomains: [String],
    resolver resolve: @escaping (Any?) -> Void,
    rejecter reject: @escaping (String, String, Error?) -> Void
  ) {
    let safeDomains = Array(
      Set(
        whitelistedDomains
          .map { $0.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() }
          .filter { !$0.isEmpty && $0.contains(".") && !isProtectedDomain($0) }
      )
    ).sorted().prefix(500)

    store.set(profileId, forKey: "adfilter.smartdns.profileId")
    store.set(pairingCode, forKey: "adfilter.smartdns.pairingCode")
    store.set(Array(safeDomains), forKey: "adfilter.smartdns.whitelistedDomains")
    store.set(Date().timeIntervalSince1970, forKey: "adfilter.smartdns.updatedAt")
    store.synchronize()

    resolve([
      "profileId": profileId,
      "pairingCode": pairingCode,
      "whitelistedDomains": Array(safeDomains),
      "syncedVia": "icloud-kvs"
    ])
  }

  @objc
  func pullSmartDnsConfig(
    _ resolve: @escaping (Any?) -> Void,
    rejecter reject: @escaping (String, String, Error?) -> Void
  ) {
    store.synchronize()
    let profileId = store.string(forKey: "adfilter.smartdns.profileId") ?? "family-home"
    let pairingCode = store.string(forKey: "adfilter.smartdns.pairingCode") ?? ""
    let domains = (store.array(forKey: "adfilter.smartdns.whitelistedDomains") as? [String]) ?? []
    resolve([
      "profileId": profileId,
      "pairingCode": pairingCode,
      "whitelistedDomains": domains,
      "updatedAt": store.double(forKey: "adfilter.smartdns.updatedAt")
    ])
  }
}
