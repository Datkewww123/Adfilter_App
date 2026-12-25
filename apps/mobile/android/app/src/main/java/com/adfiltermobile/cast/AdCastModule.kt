package com.adfiltermobile.cast

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.HttpURLConnection
import java.net.InetAddress
import java.net.URL
import java.util.concurrent.Executors

/**
 * Cầu nối native cho Google Cast & DLNA/UPnP trên Android:
 * - Quét SSDP M-SEARCH nội mạng (239.255.255.250:1900)
 * - Gửi lệnh SOAP AVTransport/RenderingControl tới TV LAN
 * - Ràng buộc bảo mật chống SSRF (CVE-2025-55971): CHỈ chấp nhận địa chỉ IPv4 LAN RFC1918
 *   (10.x.x.x, 172.16-31.x.x, 192.168.x.x), từ chối IP công cộng và 169.254.x.x.
 */
class AdCastModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  companion object {
    const val NAME = "AdCastModule"
    private const val SSDP_ADDR = "239.255.255.250"
    private const val SSDP_PORT = 1900
    private const val AV_TRANSPORT_ST = "urn:schemas-upnp-org:service:AVTransport:1"
    private const val CONNECT_TIMEOUT_MS = 3000
    private const val READ_TIMEOUT_MS = 4000
  }

  private val executor = Executors.newSingleThreadExecutor()

  override fun getName(): String = NAME

  @ReactMethod
  fun getCastCapabilities(promise: Promise) {
    val map = Arguments.createMap()
    map.putBoolean("googleCastSupported", true)
    map.putBoolean("dlnaLanSupported", true)
    map.putBoolean("airPlaySupported", false)
    promise.resolve(map)
  }

  @ReactMethod
  fun discoverLanDlnaDevices(timeoutMs: Int, promise: Promise) {
    executor.execute {
      val safeTimeout = timeoutMs.coerceIn(500, 5000)
      val found = LinkedHashMap<String, String>()
      var socket: DatagramSocket? = null
      try {
        val mSearch =
          (
            "M-SEARCH * HTTP/1.1\r\n" +
              "HOST: $SSDP_ADDR:$SSDP_PORT\r\n" +
              "MAN: \"ssdp:discover\"\r\n" +
              "MX: 2\r\n" +
              "ST: $AV_TRANSPORT_ST\r\n\r\n"
            ).toByteArray(Charsets.UTF_8)

        socket = DatagramSocket()
        socket.soTimeout = safeTimeout
        val group = InetAddress.getByName(SSDP_ADDR)
        socket.send(DatagramPacket(mSearch, mSearch.size, group, SSDP_PORT))

        val deadline = System.currentTimeMillis() + safeTimeout
        val buf = ByteArray(2048)
        while (System.currentTimeMillis() < deadline) {
          try {
            val packet = DatagramPacket(buf, buf.size)
            socket.receive(packet)
            val text = String(packet.data, 0, packet.length, Charsets.UTF_8)
            val location =
              text
                .lineSequence()
                .firstOrNull { it.trim().startsWith("location:", ignoreCase = true) }
                ?.substringAfter(':')
                ?.trim()
                ?: continue
            val host =
              try {
                URL(location).host
              } catch (_: Exception) {
                continue
              }
            if (isPrivateLanIpv4(host)) {
              found[host] = location
            }
          } catch (_: Exception) {
            break
          }
        }
      } catch (_: Exception) {
        // Emulator hoặc mạng tắt multicast -> trả danh sách rỗng an toàn
      } finally {
        socket?.close()
      }

      val result = Arguments.createArray()
      for ((host, location) in found) {
        val item = Arguments.createMap()
        item.putString("id", "dlna-$host")
        item.putString("name", "DLNA TV ($host)")
        item.putString("manufacturer", "LAN Smart TV")
        item.putString("protocol", "dlna")
        item.putString("host", host)
        item.putString("controlUrl", location)
        item.putBoolean("supportsHls", false)
        item.putBoolean("supportsSubtitles", true)
        result.pushMap(item)
      }
      promise.resolve(result)
    }
  }

  @ReactMethod
  fun sendDlnaSoapCommand(
    controlUrl: String,
    soapAction: String,
    soapXml: String,
    promise: Promise,
  ) {
    executor.execute {
      var connection: HttpURLConnection? = null
      try {
        val url = URL(controlUrl)
        val scheme = url.protocol.lowercase()
        if (scheme != "http" && scheme != "https") {
          promise.reject("DLNA_UNSAFE_SCHEME", "Chỉ cho phép giao thức HTTP/HTTPS nội mạng")
          return@execute
        }
        if (!isPrivateLanIpv4(url.host)) {
          promise.reject(
            "DLNA_SSRF_BLOCKED",
            "Từ chối gửi lệnh SOAP tới địa chỉ không thuộc LAN RFC1918",
          )
          return@execute
        }

        connection = (url.openConnection() as HttpURLConnection).apply {
          requestMethod = "POST"
          connectTimeout = CONNECT_TIMEOUT_MS
          readTimeout = READ_TIMEOUT_MS
          doOutput = true
          setRequestProperty("Content-Type", "text/xml; charset=\"utf-8\"")
          setRequestProperty("SOAPACTION", soapAction)
        }
        connection.outputStream.use { out ->
          out.write(soapXml.toByteArray(Charsets.UTF_8))
        }
        val code = connection.responseCode
        val map = Arguments.createMap()
        map.putBoolean("ok", code in 200..299)
        map.putInt("statusCode", code)
        promise.resolve(map)
      } catch (e: Exception) {
        promise.reject("DLNA_SOAP_ERROR", e.message, e)
      } finally {
        connection?.disconnect()
      }
    }
  }

  private fun isPrivateLanIpv4(rawHost: String): Boolean {
    val parts = rawHost.trim().split('.')
    if (parts.size != 4) return false
    val octets = parts.map { it.toIntOrNull() ?: return false }
    if (octets.any { it < 0 || it > 255 }) return false
    val a = octets[0]
    val b = octets[1]
    return a == 10 || (a == 172 && b in 16..31) || (a == 192 && b == 168)
  }
}
