import Foundation
import Network
import NetworkExtension

/// Đường hầm DNS cục bộ trên iOS (NEPacketTunnelProvider).
/// Toàn bộ quá trình lọc tên miền quảng cáo SDK in-app diễn ra 100% trên thiết bị,
/// không đẩy lưu lượng mạng qua bất kỳ máy chủ VPN bên ngoài nào.
final class PacketTunnelProvider: NEPacketTunnelProvider {
  private static let appGroupId = "group.com.adfilter"
  private static let tunnelClientAddress = "10.88.0.2"
  private static let virtualDnsAddress = "10.88.0.1"
  private static let subnetMask = "255.255.255.252"
  private static let defaultUpstreamDns = "1.1.1.1"
  private static let statsBlockedKey = "ios_tunnel_blocked_count"
  private static let userWhitelistKey = "whitelisted_domains"
  private static let dohBypassKey = "block_doh_bypass"

  /// Allowlist cứng đồng bộ với PROTECTED_DOMAINS trong @adfilter/core.
  private static let protectedDomains: Set<String> = [
    "vietcombank.com.vn",
    "vietinbank.vn",
    "bidv.com.vn",
    "agribank.com.vn",
    "techcombank.com.vn",
    "mbbank.com.vn",
    "vpbank.com.vn",
    "acb.com.vn",
    "tpb.vn",
    "sacombank.com.vn",
    "paypal.com",
    "stripe.com",
    "momo.vn",
    "zalopay.vn",
    "vnpay.vn",
    "accounts.google.com",
    "login.microsoftonline.com",
    "login.live.com",
    "appleid.apple.com",
    "id.zalo.me",
  ]

  /// Danh sách DoH bypass hosts phổ biến từ trình duyệt (Chrome/Edge/Firefox).
  private static let dohBypassHosts: Set<String> = [
    "dns.google",
    "dns.google.com",
    "cloudflare-dns.com",
    "mozilla.cloudflare-dns.com",
    "chrome.cloudflare-dns.com",
    "doh.opendns.com",
    "dns.quad9.net",
    "dns.nextdns.io",
    "doh.cleanbrowsing.org",
  ]

  private var blockedDomains: Set<String> = []
  private var isRunning = false
  private let queue = DispatchQueue(label: "com.adfilter.packettunnel.dns")

  override func startTunnel(
    options: [String: NSObject]?,
    completionHandler: @escaping (Error?) -> Void
  ) {
    loadBlocklist()

    let settings = NEPacketTunnelNetworkSettings(tunnelRemoteAddress: Self.virtualDnsAddress)
    let ipv4Settings = NEIPv4Settings(
      addresses: [Self.tunnelClientAddress],
      subnetMasks: [Self.subnetMask]
    )
    ipv4Settings.includedRoutes = [
      NEIPv4Route(destinationAddress: Self.virtualDnsAddress, subnetMask: "255.255.255.255")
    ]
    settings.ipv4Settings = ipv4Settings

    let dnsSettings = NEDNSSettings(servers: [Self.virtualDnsAddress])
    dnsSettings.matchDomains = [""]
    settings.dnsSettings = dnsSettings
    settings.mtu = 1400

    setTunnelNetworkSettings(settings) { [weak self] error in
      if let error = error {
        completionHandler(error)
        return
      }
      self?.isRunning = true
      self?.readPacketsLoop()
      completionHandler(nil)
    }
  }

  override func stopTunnel(
    with reason: NEProviderStopReason,
    completionHandler: @escaping () -> Void
  ) {
    isRunning = false
    completionHandler()
  }

  private func loadBlocklist() {
    var loaded: Set<String> = []
    let fileManager = FileManager.default

    var candidateURLs: [URL] = []
    if let groupURL = fileManager.containerURL(
      forSecurityApplicationGroupIdentifier: Self.appGroupId
    ) {
      candidateURLs.append(groupURL.appendingPathComponent("blocklist.txt"))
    }
    if let bundleURL = Bundle.main.url(
      forResource: "blocklist",
      withExtension: "txt",
      subdirectory: "SharedRulePacks"
    ) {
      candidateURLs.append(bundleURL)
    }
    if let fallbackURL = Bundle.main.url(forResource: "blocklist", withExtension: "txt") {
      candidateURLs.append(fallbackURL)
    }

    for url in candidateURLs {
      if let content = try? String(contentsOf: url, encoding: .utf8) {
        for rawLine in content.split(whereSeparator: \.isNewline) {
          let line = rawLine.trimmingCharacters(in: .whitespaces).lowercased()
          if line.isEmpty || line.hasPrefix("#") || line.hasPrefix("!") {
            continue
          }
          loaded.insert(line)
        }
        if !loaded.isEmpty {
          break
        }
      }
    }

    blockedDomains = loaded
  }

  private func shouldBlock(domain: String) -> Bool {
    let normalized = domain.trimmingCharacters(in: CharacterSet(charactersIn: ".")).lowercased()
    if normalized.isEmpty {
      return false
    }

    if matches(domain: normalized, in: Self.protectedDomains) {
      return false
    }

    let defaults = UserDefaults(suiteName: Self.appGroupId)
    let userWhitelist = Set(
      (defaults?.stringArray(forKey: Self.userWhitelistKey) ?? []).map { $0.lowercased() }
    )
    if matches(domain: normalized, in: userWhitelist) {
      return false
    }

    let blockDohBypass = defaults?.object(forKey: Self.dohBypassKey) as? Bool ?? true
    if blockDohBypass && matches(domain: normalized, in: Self.dohBypassHosts) {
      return true
    }

    return matches(domain: normalized, in: blockedDomains)
  }

  private func matches(domain: String, in set: Set<String>) -> Bool {
    if set.contains(domain) {
      return true
    }
    var parts = domain.split(separator: ".")
    while parts.count > 2 {
      parts.removeFirst()
      let candidate = parts.joined(separator: ".")
      if set.contains(candidate) {
        return true
      }
    }
    return false
  }

  private func readPacketsLoop() {
    packetFlow.readPackets { [weak self] packets, protocols in
      guard let self = self, self.isRunning else { return }
      self.queue.async {
        for (index, packet) in packets.enumerated() {
          let proto = protocols[index]
          self.handlePacket(packet, protocolFamily: proto)
        }
      }
      self.readPacketsLoop()
    }
  }

  private func handlePacket(_ packet: Data, protocolFamily: NSNumber) {
    // Chỉ xử lý IPv4 UDP cổng 53 (DNS)
    guard packet.count >= 28 else { return }
    let ihl = Int(packet[0] & 0x0F) * 4
    guard packet.count >= ihl + 8 + 12 else { return }
    guard packet[9] == 17 else { return } // UDP

    let dstPort = (UInt16(packet[ihl + 2]) << 8) | UInt16(packet[ihl + 3])
    guard dstPort == 53 else { return }

    let dnsOffset = ihl + 8
    guard let queryDomain = parseDnsQuestionName(in: packet, dnsOffset: dnsOffset) else {
      return
    }

    if shouldBlock(domain: queryDomain) {
      incrementBlockedCount()
      if let blockedResponse = buildSinkholeResponse(for: packet, ihl: ihl, dnsOffset: dnsOffset) {
        packetFlow.writePackets([blockedResponse], withProtocols: [protocolFamily])
      }
    } else {
      forwardDnsQuery(packet: packet, ihl: ihl, dnsOffset: dnsOffset, protocolFamily: protocolFamily)
    }
  }

  private func parseDnsQuestionName(in packet: Data, dnsOffset: Int) -> String? {
    var cursor = dnsOffset + 12
    var labels: [String] = []

    while cursor < packet.count {
      let length = Int(packet[cursor])
      if length == 0 {
        break
      }
      if (length & 0xC0) != 0 {
        break
      }
      cursor += 1
      guard cursor + length <= packet.count else { return nil }
      let labelData = packet.subdata(in: cursor..<(cursor + length))
      guard let label = String(data: labelData, encoding: .ascii) else { return nil }
      labels.append(label)
      cursor += length
    }

    return labels.isEmpty ? nil : labels.joined(separator: ".").lowercased()
  }

  private func buildSinkholeResponse(for request: Data, ihl: Int, dnsOffset: Int) -> Data? {
    let dnsPayload = request.subdata(in: dnsOffset..<request.count)
    guard dnsPayload.count >= 12 else { return nil }

    var responseDns = Data(dnsPayload)
    // QR=1, AA=0, TC=0, RD=1, RA=1, RCODE=3 (NXDOMAIN)
    responseDns[2] = 0x81
    responseDns[3] = 0x83
    responseDns[6] = 0x00
    responseDns[7] = 0x00

    return wrapUdpIpv4Response(original: request, ihl: ihl, dnsResponse: responseDns)
  }

  private func forwardDnsQuery(
    packet: Data,
    ihl: Int,
    dnsOffset: Int,
    protocolFamily: NSNumber
  ) {
    let dnsQuery = packet.subdata(in: dnsOffset..<packet.count)
    let upstreamHost = NWEndpoint.Host(Self.defaultUpstreamDns)
    let upstreamPort = NWEndpoint.Port(rawValue: 53)!
    let connection = NWConnection(host: upstreamHost, port: upstreamPort, using: .udp)

    connection.stateUpdateHandler = { [weak self] state in
      switch state {
      case .ready:
        connection.send(content: dnsQuery, completion: .contentProcessed { _ in
          connection.receiveMessage { content, _, _, _ in
            defer { connection.cancel() }
            guard
              let self = self,
              let content = content,
              let wrapped = self.wrapUdpIpv4Response(
                original: packet,
                ihl: ihl,
                dnsResponse: content
              )
            else {
              return
            }
            self.packetFlow.writePackets([wrapped], withProtocols: [protocolFamily])
          }
        })
      case .failed, .cancelled:
        connection.cancel()
      default:
        break
      }
    }
    connection.start(queue: queue)
  }

  private func wrapUdpIpv4Response(original: Data, ihl: Int, dnsResponse: Data) -> Data? {
    guard original.count >= ihl + 8 else { return nil }
    var ipHeader = Data(original.subdata(in: 0..<ihl))
    // Đảo IP nguồn / đích
    let srcIp = ipHeader.subdata(in: 12..<16)
    let dstIp = ipHeader.subdata(in: 16..<20)
    ipHeader.replaceSubrange(12..<16, with: dstIp)
    ipHeader.replaceSubrange(16..<20, with: srcIp)

    let udpLength = UInt16(8 + dnsResponse.count)
    let totalLength = UInt16(ihl + 8 + dnsResponse.count)
    ipHeader[2] = UInt8((totalLength >> 8) & 0xFF)
    ipHeader[3] = UInt8(totalLength & 0xFF)
    ipHeader[10] = 0
    ipHeader[11] = 0
    let checksum = ipv4Checksum(ipHeader)
    ipHeader[10] = UInt8((checksum >> 8) & 0xFF)
    ipHeader[11] = UInt8(checksum & 0xFF)

    var udpHeader = Data(count: 8)
    // Đảo cổng nguồn / đích
    udpHeader[0] = original[ihl + 2]
    udpHeader[1] = original[ihl + 3]
    udpHeader[2] = original[ihl]
    udpHeader[3] = original[ihl + 1]
    udpHeader[4] = UInt8((udpLength >> 8) & 0xFF)
    udpHeader[5] = UInt8(udpLength & 0xFF)
    udpHeader[6] = 0
    udpHeader[7] = 0

    var out = Data()
    out.append(ipHeader)
    out.append(udpHeader)
    out.append(dnsResponse)
    return out
  }

  private func ipv4Checksum(_ header: Data) -> UInt16 {
    var sum: UInt32 = 0
    var i = 0
    while i + 1 < header.count {
      sum += (UInt32(header[i]) << 8) | UInt32(header[i + 1])
      i += 2
    }
    while (sum >> 16) != 0 {
      sum = (sum & 0xFFFF) + (sum >> 16)
    }
    return ~UInt16(sum & 0xFFFF)
  }

  private func incrementBlockedCount() {
    let defaults = UserDefaults(suiteName: Self.appGroupId)
    let current = defaults?.integer(forKey: Self.statsBlockedKey) ?? 0
    defaults?.set(current + 1, forKey: Self.statsBlockedKey)
  }
}
