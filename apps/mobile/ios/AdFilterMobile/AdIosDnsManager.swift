import Foundation
import NetworkExtension
import React

/// Native Module iOS quản lý cấu hình DNS mã hóa DoH toàn hệ thống qua `NEDNSSettingsManager`.
/// Giúp chặn tên miền quảng cáo & tracker cho các ứng dụng ngoài Safari mà không cần VPN MITM.
@objc(AdIosDnsModule)
final class AdIosDnsModule: NSObject {
  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }

  @objc
  func getDnsStatus(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let manager = NEDNSSettingsManager.shared()
    manager.loadFromPreferences { error in
      if let err = error {
        reject("DNS_LOAD_ERROR", "Không thể đọc cấu hình NEDNSSettingsManager: \(err.localizedDescription)", err)
        return
      }
      let dohSettings = manager.dnsSettings as? NEDNSOverHTTPSSettings
      resolve([
        "enabled": manager.isEnabled,
        "serverUrl": dohSettings?.serverURL?.absoluteString ?? "",
        "localizedDescription": manager.localizedDescription ?? "AdFilter Encrypted DNS",
      ])
    }
  }

  @objc
  func applyDohProfile(
    _ serverUrl: String,
    bootstrapIps: [String],
    label: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard let url = URL(string: serverUrl), url.scheme?.lowercased() == "https" else {
      reject("INVALID_DOH_URL", "URL máy chủ DoH phải sử dụng giao thức HTTPS hợp lệ.", nil)
      return
    }

    let manager = NEDNSSettingsManager.shared()
    manager.loadFromPreferences { loadError in
      if let err = loadError {
        reject("DNS_LOAD_ERROR", err.localizedDescription, err)
        return
      }

      let doh = NEDNSOverHTTPSSettings(servers: bootstrapIps)
      doh.serverURL = url
      manager.dnsSettings = doh
      manager.localizedDescription = label
      manager.onDemandRules = [NEOnDemandRuleConnect()]

      manager.saveToPreferences { saveError in
        if let err = saveError {
          reject("DNS_SAVE_ERROR", "Không thể lưu cấu hình DoH iOS: \(err.localizedDescription)", err)
          return
        }
        resolve([
          "enabled": true,
          "serverUrl": serverUrl,
          "localizedDescription": label,
        ])
      }
    }
  }

  @objc
  func disableDnsProfile(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let manager = NEDNSSettingsManager.shared()
    manager.removeFromPreferences { error in
      if let err = error {
        reject("DNS_REMOVE_ERROR", err.localizedDescription, err)
        return
      }
      resolve([
        "enabled": false,
        "serverUrl": "",
      ])
    }
  }
}
