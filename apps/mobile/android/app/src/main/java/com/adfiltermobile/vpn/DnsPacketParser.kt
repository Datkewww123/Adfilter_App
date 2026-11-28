package com.adfiltermobile.vpn

data class ParsedDnsQuery(
  val ipHeaderLength: Int,
  val clientIp: ByteArray,
  val serverIp: ByteArray,
  val clientPort: Int,
  val serverPort: Int,
  val dnsOffset: Int,
  val dnsLength: Int,
  val questionEndInDns: Int,
  val domain: String,
  val qType: Int,
)

object DnsPacketParser {
  private const val IPV4_VERSION = 4
  private const val PROTOCOL_UDP = 17
  private const val DNS_PORT = 53
  private const val DNS_HEADER_SIZE = 12
  private const val QTYPE_A = 1

  /**
   * Phân tích gói tin IPv4 + UDP/53 từ TUN và trích xuất tên miền (QNAME) đang truy vấn.
   */
  fun parseIpv4UdpDns(packet: ByteArray, length: Int): ParsedDnsQuery? {
    if (length < 20) {
      return null
    }
    val version = (packet[0].toInt() and 0xFF) ushr 4
    if (version != IPV4_VERSION) {
      return null
    }

    val ihl = (packet[0].toInt() and 0x0F) * 4
    if (ihl < 20 || length < ihl + 8 + DNS_HEADER_SIZE) {
      return null
    }

    val protocol = packet[9].toInt() and 0xFF
    if (protocol != PROTOCOL_UDP) {
      return null
    }

    val clientIp = packet.copyOfRange(12, 16)
    val serverIp = packet.copyOfRange(16, 20)

    val clientPort =
      ((packet[ihl].toInt() and 0xFF) shl 8) or (packet[ihl + 1].toInt() and 0xFF)
    val serverPort =
      ((packet[ihl + 2].toInt() and 0xFF) shl 8) or (packet[ihl + 3].toInt() and 0xFF)
    if (serverPort != DNS_PORT) {
      return null
    }

    val dnsOffset = ihl + 8
    val dnsLength = length - dnsOffset
    val qdCount =
      ((packet[dnsOffset + 4].toInt() and 0xFF) shl 8) or
        (packet[dnsOffset + 5].toInt() and 0xFF)
    if (qdCount < 1) {
      return null
    }

    var pos = dnsOffset + DNS_HEADER_SIZE
    val labels = mutableListOf<String>()

    while (pos < length) {
      val labelLen = packet[pos].toInt() and 0xFF
      if (labelLen == 0) {
        pos += 1
        break
      }
      if ((labelLen and 0xC0) != 0 || pos + 1 + labelLen > length) {
        return null
      }
      val label = String(packet, pos + 1, labelLen, Charsets.US_ASCII).lowercase()
      labels.add(label)
      pos += 1 + labelLen
    }

    if (labels.isEmpty() || pos + 4 > length) {
      return null
    }

    val qType = ((packet[pos].toInt() and 0xFF) shl 8) or (packet[pos + 1].toInt() and 0xFF)
    val questionEndInDns = (pos + 4) - dnsOffset

    return ParsedDnsQuery(
      ipHeaderLength = ihl,
      clientIp = clientIp,
      serverIp = serverIp,
      clientPort = clientPort,
      serverPort = serverPort,
      dnsOffset = dnsOffset,
      dnsLength = dnsLength,
      questionEndInDns = questionEndInDns,
      domain = labels.joinToString("."),
      qType = qType,
    )
  }

  /**
   * Tạo gói phản hồi DNS chặn tại chỗ (0.0.0.0 cho IPv4 A, NXDOMAIN cho các loại bản ghi khác).
   */
  fun buildBlockedDnsResponse(rawPacket: ByteArray, query: ParsedDnsQuery): ByteArray {
    val qLen = query.questionEndInDns
    if (query.qType == QTYPE_A) {
      val dnsResp = ByteArray(qLen + 16)
      System.arraycopy(rawPacket, query.dnsOffset, dnsResp, 0, qLen)

      // Flags: 0x8180 (Standard query response, No error)
      dnsResp[2] = 0x81.toByte()
      dnsResp[3] = 0x80.toByte()
      // QDCOUNT = 1, ANCOUNT = 1, NSCOUNT = 0, ARCOUNT = 0
      dnsResp[4] = 0x00
      dnsResp[5] = 0x01
      dnsResp[6] = 0x00
      dnsResp[7] = 0x01
      dnsResp[8] = 0x00
      dnsResp[9] = 0x00
      dnsResp[10] = 0x00
      dnsResp[11] = 0x00

      // Answer section (16 bytes): con trỏ tên 0xC00C -> 0.0.0.0, TTL = 60s
      val ans = qLen
      dnsResp[ans] = 0xC0.toByte()
      dnsResp[ans + 1] = 0x0C.toByte()
      dnsResp[ans + 2] = 0x00
      dnsResp[ans + 3] = 0x01 // TYPE A
      dnsResp[ans + 4] = 0x00
      dnsResp[ans + 5] = 0x01 // CLASS IN
      dnsResp[ans + 6] = 0x00
      dnsResp[ans + 7] = 0x00
      dnsResp[ans + 8] = 0x00
      dnsResp[ans + 9] = 0x3C // TTL 60s
      dnsResp[ans + 10] = 0x00
      dnsResp[ans + 11] = 0x04 // RDLENGTH 4 bytes
      dnsResp[ans + 12] = 0x00
      dnsResp[ans + 13] = 0x00
      dnsResp[ans + 14] = 0x00
      dnsResp[ans + 15] = 0x00 // 0.0.0.0

      return wrapDnsResponseInIpv4Udp(query, dnsResp, dnsResp.size)
    }

    // Với AAAA / HTTPS trên domain quảng cáo: trả NXDOMAIN (0x8183) để trình duyệt dừng hỏi ngay
    val nxResp = ByteArray(qLen)
    System.arraycopy(rawPacket, query.dnsOffset, nxResp, 0, qLen)
    nxResp[2] = 0x81.toByte()
    nxResp[3] = 0x83.toByte()
    nxResp[4] = 0x00
    nxResp[5] = 0x01
    nxResp[6] = 0x00
    nxResp[7] = 0x00
    nxResp[8] = 0x00
    nxResp[9] = 0x00
    nxResp[10] = 0x00
    nxResp[11] = 0x00
    return wrapDnsResponseInIpv4Udp(query, nxResp, nxResp.size)
  }

  /**
   * Đóng gói payload phản hồi DNS vào khung IPv4 + UDP (đảo chiều IP & Port, tính IPv4 Checksum).
   */
  fun wrapDnsResponseInIpv4Udp(
    query: ParsedDnsQuery,
    dnsPayload: ByteArray,
    dnsPayloadLength: Int,
  ): ByteArray {
    val totalLen = 20 + 8 + dnsPayloadLength
    val out = ByteArray(totalLen)

    // IPv4 Header (20 bytes)
    out[0] = 0x45.toByte()
    out[1] = 0x00
    out[2] = ((totalLen ushr 8) and 0xFF).toByte()
    out[3] = (totalLen and 0xFF).toByte()
    out[4] = 0x00
    out[5] = 0x00
    out[6] = 0x40.toByte() // Don't Fragment
    out[7] = 0x00
    out[8] = 64.toByte() // TTL
    out[9] = PROTOCOL_UDP.toByte()
    out[10] = 0x00
    out[11] = 0x00

    // Đảo chiều IP: Server (10.0.0.3) -> Client (10.0.0.2)
    System.arraycopy(query.serverIp, 0, out, 12, 4)
    System.arraycopy(query.clientIp, 0, out, 16, 4)

    // Tính IPv4 Header Checksum chuẩn RFC 791
    var sum = 0
    var i = 0
    while (i < 20) {
      val word = ((out[i].toInt() and 0xFF) shl 8) or (out[i + 1].toInt() and 0xFF)
      sum += word
      i += 2
    }
    while ((sum ushr 16) != 0) {
      sum = (sum and 0xFFFF) + (sum ushr 16)
    }
    val checksum = sum.inv() and 0xFFFF
    out[10] = ((checksum ushr 8) and 0xFF).toByte()
    out[11] = (checksum and 0xFF).toByte()

    // UDP Header (8 bytes)
    val udpLen = 8 + dnsPayloadLength
    out[20] = ((query.serverPort ushr 8) and 0xFF).toByte()
    out[21] = (query.serverPort and 0xFF).toByte()
    out[22] = ((query.clientPort ushr 8) and 0xFF).toByte()
    out[23] = (query.clientPort and 0xFF).toByte()
    out[24] = ((udpLen ushr 8) and 0xFF).toByte()
    out[25] = (udpLen and 0xFF).toByte()
    out[26] = 0x00
    out[27] = 0x00

    // DNS Payload
    System.arraycopy(dnsPayload, 0, out, 28, dnsPayloadLength)
    return out
  }
}