export const DNS_QTYPE = {
  A: 1,
  AAAA: 28,
  HTTPS: 65,
  ANY: 255,
} as const;

export const DNS_QCLASS_IN = 1;

export const DNS_RCODE = {
  NOERROR: 0,
  FORMERR: 1,
  SERVFAIL: 2,
  NXDOMAIN: 3,
  REFUSED: 5,
} as const;

export interface ParsedWireDnsQuery {
  id: number;
  flags: number;
  qdCount: number;
  domain: string;
  qtype: number;
  qclass: number;
  questionEndOffset: number;
}

const DNS_HEADER_LENGTH = 12;
const MAX_COMPRESSION_JUMPS = 16;
const BLOCKED_TTL_SECONDS = 60;

function readUint16BE(buf: Uint8Array, offset: number): number {
  const high = buf[offset] ?? 0;
  const low = buf[offset + 1] ?? 0;
  return (high << 8) | low;
}

function writeUint16BE(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = (value >>> 8) & 0xff;
  buf[offset + 1] = value & 0xff;
}

function writeUint32BE(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = (value >>> 24) & 0xff;
  buf[offset + 1] = (value >>> 16) & 0xff;
  buf[offset + 2] = (value >>> 8) & 0xff;
  buf[offset + 3] = value & 0xff;
}

/**
 * Phân tích gói tin DNS wire-format (RFC 1035) có kiểm tra biên nghiêm ngặt
 * và giới hạn số bước nhảy con trỏ nén tối đa 16 bước để chống vòng lặp vô hạn.
 */
export function parseDnsWireQuery(packet: Uint8Array): ParsedWireDnsQuery | null {
  if (packet.length < DNS_HEADER_LENGTH + 5) {
    return null;
  }

  const id = readUint16BE(packet, 0);
  const flags = readUint16BE(packet, 2);
  const qdCount = readUint16BE(packet, 4);
  const isResponse = (flags & 0x8000) !== 0;

  if (isResponse || qdCount < 1) {
    return null;
  }

  const labels: string[] = [];
  let offset = DNS_HEADER_LENGTH;
  let questionNameEnd = -1;
  let jumps = 0;

  while (true) {
    if (offset >= packet.length) {
      return null;
    }
    const len = packet[offset];
    if (len === undefined) {
      return null;
    }

    if (len === 0) {
      if (questionNameEnd === -1) {
        questionNameEnd = offset + 1;
      }
      break;
    }

    // Con trỏ nén DNS (hai bit cao nhất = 11)
    if ((len & 0xc0) === 0xc0) {
      if (offset + 1 >= packet.length) {
        return null;
      }
      const nextByte = packet[offset + 1] ?? 0;
      const pointer = ((len & 0x3f) << 8) | nextByte;
      if (pointer >= packet.length || jumps >= MAX_COMPRESSION_JUMPS) {
        return null;
      }
      if (questionNameEnd === -1) {
        questionNameEnd = offset + 2;
      }
      offset = pointer;
      jumps += 1;
      continue;
    }

    // Nhãn không hợp lệ (> 63 byte hoặc bit đánh dấu sai)
    if ((len & 0xc0) !== 0 || len > 63 || offset + 1 + len > packet.length) {
      return null;
    }

    let label = '';
    for (let i = 0; i < len; i += 1) {
      const code = packet[offset + 1 + i];
      if (code === undefined) {
        return null;
      }
      label += String.fromCharCode(code);
    }
    labels.push(label);
    offset += 1 + len;

    if (labels.join('.').length > 255) {
      return null;
    }
  }

  if (questionNameEnd === -1 || questionNameEnd + 4 > packet.length) {
    return null;
  }

  const qtype = readUint16BE(packet, questionNameEnd);
  const qclass = readUint16BE(packet, questionNameEnd + 2);
  const domain = labels.join('.').toLowerCase().replace(/\.+$/, '');
  if (!domain) {
    return null;
  }

  return {
    id,
    flags,
    qdCount,
    domain,
    qtype,
    qclass,
    questionEndOffset: questionNameEnd + 4,
  };
}

/**
 * Tạo gói truy vấn DNS wire-format chuẩn phục vụ kiểm thử và benchmark.
 */
export function buildDnsWireQuery(
  domain: string,
  qtype: number = DNS_QTYPE.A,
  id: number = 0x1234,
): Uint8Array {
  const clean = domain.trim().toLowerCase().replace(/^\.+|\.+$/g, '');
  const labels = clean ? clean.split('.').filter(Boolean) : [];
  let qnameLen = 1;
  for (const label of labels) {
    qnameLen += 1 + Math.min(label.length, 63);
  }

  const buf = new Uint8Array(DNS_HEADER_LENGTH + qnameLen + 4);
  writeUint16BE(buf, 0, id & 0xffff);
  writeUint16BE(buf, 2, 0x0100); // RD = 1
  writeUint16BE(buf, 4, 1); // QDCOUNT = 1

  let offset = DNS_HEADER_LENGTH;
  for (const label of labels) {
    const truncated = label.slice(0, 63);
    buf[offset] = truncated.length;
    offset += 1;
    for (let i = 0; i < truncated.length; i += 1) {
      buf[offset] = truncated.charCodeAt(i) & 0x7f;
      offset += 1;
    }
  }
  buf[offset] = 0;
  offset += 1;

  writeUint16BE(buf, offset, qtype);
  writeUint16BE(buf, offset + 2, DNS_QCLASS_IN);
  return buf;
}

/**
 * Sinh phản hồi chặn cục bộ an toàn (0.0.0.0 cho A, :: cho AAAA, NOERROR NODATA cho loại khác).
 */
export function buildDnsBlockedResponse(
  request: Uint8Array,
  parsed: ParsedWireDnsQuery,
): Uint8Array {
  const questionSlice = request.subarray(DNS_HEADER_LENGTH, parsed.questionEndOffset);
  const rdBit = parsed.flags & 0x0100;
  const responseFlags = 0x8000 | rdBit | 0x0080 | DNS_RCODE.NOERROR;

  if (parsed.qtype === DNS_QTYPE.A || parsed.qtype === DNS_QTYPE.AAAA) {
    const rdataLen = parsed.qtype === DNS_QTYPE.A ? 4 : 16;
    const answerLen = 12 + rdataLen;
    const resp = new Uint8Array(DNS_HEADER_LENGTH + questionSlice.length + answerLen);
    writeUint16BE(resp, 0, parsed.id);
    writeUint16BE(resp, 2, responseFlags);
    writeUint16BE(resp, 4, 1); // QDCOUNT
    writeUint16BE(resp, 6, 1); // ANCOUNT
    writeUint16BE(resp, 8, 0);
    writeUint16BE(resp, 10, 0);
    resp.set(questionSlice, DNS_HEADER_LENGTH);

    const ansOffset = DNS_HEADER_LENGTH + questionSlice.length;
    writeUint16BE(resp, ansOffset, 0xc00c); // Con trỏ về QNAME ở byte 12
    writeUint16BE(resp, ansOffset + 2, parsed.qtype);
    writeUint16BE(resp, ansOffset + 4, DNS_QCLASS_IN);
    writeUint32BE(resp, ansOffset + 6, BLOCKED_TTL_SECONDS);
    writeUint16BE(resp, ansOffset + 10, rdataLen);
    // RDATA được khởi tạo sẵn toàn số 0 (0.0.0.0 hoặc ::)
    return resp;
  }

  // NODATA (NOERROR, ANCOUNT = 0) cho HTTPS / TXT / SVCB...
  const resp = new Uint8Array(DNS_HEADER_LENGTH + questionSlice.length);
  writeUint16BE(resp, 0, parsed.id);
  writeUint16BE(resp, 2, responseFlags);
  writeUint16BE(resp, 4, 1);
  resp.set(questionSlice, DNS_HEADER_LENGTH);
  return resp;
}

/**
 * Sinh phản hồi lỗi DNS (REFUSED / FORMERR / SERVFAIL) phục vụ chống open-resolver & anti-amplification.
 */
export function buildDnsErrorResponse(request: Uint8Array, rcode: number): Uint8Array {
  const safeRcode = rcode & 0x000f;
  if (request.length < DNS_HEADER_LENGTH) {
    const resp = new Uint8Array(DNS_HEADER_LENGTH);
    writeUint16BE(resp, 2, 0x8000 | 0x0080 | safeRcode);
    return resp;
  }

  const parsed = parseDnsWireQuery(request);
  const questionEnd = parsed ? parsed.questionEndOffset : DNS_HEADER_LENGTH;
  const resp = new Uint8Array(questionEnd);
  const id = readUint16BE(request, 0);
  const rdBit = readUint16BE(request, 2) & 0x0100;

  writeUint16BE(resp, 0, id);
  writeUint16BE(resp, 2, 0x8000 | rdBit | 0x0080 | safeRcode);
  writeUint16BE(resp, 4, parsed ? 1 : 0);
  if (parsed) {
    resp.set(request.subarray(DNS_HEADER_LENGTH, parsed.questionEndOffset), DNS_HEADER_LENGTH);
  }
  return resp;
}
