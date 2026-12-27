#if os(tvOS)
import AVKit
import UIKit

/// Màn hình chính Apple TV (tvOS): hiển thị mã ghép nối Smart DNS đồng bộ qua iCloud KVS
/// và nhận luồng phát video sạch 0s QC qua `AVPlayer` / AirPlay 2 kèm điều khiển Siri Remote.
final class AdTvOsReceiverViewController: UIViewController {
  private let codeLabel = UILabel()
  private let statusLabel = UILabel()
  private var player: AVPlayer?

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = UIColor(red: 11/255, green: 18/255, blue: 32/255, alpha: 1)

    let store = NSUbiquitousKeyValueStore.default
    store.synchronize()
    let code = store.string(forKey: "adfilter.smartdns.pairingCode") ?? "ADF-TVO-S26"

    codeLabel.text = "AdFilter tvOS · \(code)"
    codeLabel.textColor = UIColor(red: 52/255, green: 211/255, blue: 153/255, alpha: 1)
    codeLabel.font = .systemFont(ofSize: 56, weight: .heavy)
    codeLabel.textAlignment = .center
    codeLabel.translatesAutoresizingMaskIntoConstraints = false

    statusLabel.text = "Smart DNS iCloud Sync & Clean AirPlay 2 Receiver Ready (0 query logs)"
    statusLabel.textColor = UIColor(red: 203/255, green: 213/255, blue: 225/255, alpha: 1)
    statusLabel.font = .systemFont(ofSize: 28, weight: .medium)
    statusLabel.textAlignment = .center
    statusLabel.translatesAutoresizingMaskIntoConstraints = false

    view.addSubview(codeLabel)
    view.addSubview(statusLabel)
    NSLayoutConstraint.activate([
      codeLabel.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      codeLabel.centerYAnchor.constraint(equalTo: view.centerYAnchor, constant: -36),
      statusLabel.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      statusLabel.topAnchor.constraint(equalTo: codeLabel.bottomAnchor, constant: 24)
    ])
  }

  func playCleanStream(url: URL) {
    guard url.scheme == "https" || url.scheme == "http" else { return }
    let item = AVPlayerItem(url: url)
    player = AVPlayer(playerItem: item)
    let controller = AVPlayerViewController()
    controller.player = player
    present(controller, animated: true) { [weak self] in
      self?.player?.play()
    }
  }

  override func pressesBegan(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
    for press in presses {
      if press.type == .playPause {
        if let activePlayer = player {
          if activePlayer.rate == 0 {
            activePlayer.play()
          } else {
            activePlayer.pause()
          }
        }
        return
      }
      if press.type == .menu && presentedViewController != nil {
        dismiss(animated: true)
        return
      }
    }
    super.pressesBegan(presses, with: event)
  }
}
#endif
