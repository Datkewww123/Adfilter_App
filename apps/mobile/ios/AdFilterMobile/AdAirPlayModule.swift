import AVFoundation
import AVKit
import Foundation
import UIKit

/// Native iOS module hỗ trợ Apple AirPlay 2 (AVRoutePickerView) để bắn luồng video sạch QC
/// trực tiếp lên Apple TV, Samsung TV và LG TV đời mới có hỗ trợ AirPlay 2.
@objc(AdAirPlayModule)
final class AdAirPlayModule: NSObject {
  @objc static func requiresMainQueueSetup() -> Bool {
    return false
  }

  @objc func getCastCapabilities(
    _ resolve: RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    resolve([
      "googleCastSupported": true,
      "dlnaLanSupported": true,
      "airPlaySupported": true,
    ])
  }

  @objc func getAirPlayStatus(
    _ resolve: RCTPromiseResolveBlock,
    rejecter reject: RCTPromiseRejectBlock
  ) {
    let route = AVAudioSession.sharedInstance().currentRoute
    if let airPlayOutput = route.outputs.first(where: { $0.portType == .airPlay }) {
      resolve([
        "active": true,
        "deviceName": airPlayOutput.portName,
      ])
    } else {
      resolve([
        "active": false,
        "deviceName": NSNull(),
      ])
    }
  }

  @objc func presentAirPlayRoutePicker(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async {
      guard
        let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
        let rootView = scene.windows.first(where: { $0.isKeyWindow })?.rootViewController?.view
      else {
        resolve(false)
        return
      }

      let picker = AVRoutePickerView(frame: CGRect(x: 0, y: 0, width: 1, height: 1))
      picker.prioritizesVideoDevices = true
      picker.alpha = 0.01
      rootView.addSubview(picker)

      var triggered = false
      for subview in picker.subviews {
        if let button = subview as? UIButton {
          button.sendActions(for: .touchUpInside)
          triggered = true
          break
        }
      }

      DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
        picker.removeFromSuperview()
      }
      resolve(triggered)
    }
  }
}
