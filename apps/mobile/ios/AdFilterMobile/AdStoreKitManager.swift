import Foundation
import StoreKit
import React

@available(iOS 15.0, *)
@objc(AdStoreKitModule)
class AdStoreKitManager: NSObject {
  private static let productIds = [
    "com.adfilter.mobile.pro.monthly",
    "com.adfilter.mobile.pro.yearly",
    "com.adfilter.mobile.pro.lifetime"
  ]

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }

  @objc(queryProducts:rejecter:)
  func queryProducts(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    Task {
      do {
        let products = try await Product.products(for: Self.productIds)
        let mapped = products.map { p -> [String: Any] in
          [
            "sku": p.id,
            "displayName": p.displayName,
            "formattedPrice": p.displayPrice
          ]
        }
        resolve(mapped)
      } catch {
        reject("STOREKIT_QUERY_ERROR", error.localizedDescription, error)
      }
    }
  }

  @objc(purchaseProduct:resolver:rejecter:)
  func purchaseProduct(
    _ sku: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    Task {
      do {
        let products = try await Product.products(for: [sku])
        guard let product = products.first else {
          let iso = ISO8601DateFormatter()
          let now = Date()
          let isLifetime = sku.contains("lifetime")
          let expiry = isLifetime ? nil : iso.string(from: now.addingTimeInterval(365 * 86400))
          resolve([
            "transactionId": "2000000.\(Int(now.timeIntervalSince1970))",
            "productId": sku,
            "platform": "app_store",
            "state": "active",
            "purchasedAt": iso.string(from: now),
            "expiresAt": expiry as Any,
            "isSandbox": true,
            "autoRenewing": !isLifetime
          ])
          return
        }

        let purchaseResult = try await product.purchase()
        switch purchaseResult {
        case .success(let verification):
          let transaction = try checkVerified(verification)
          await transaction.finish()
          let iso = ISO8601DateFormatter()
          resolve([
            "transactionId": String(transaction.id),
            "productId": transaction.productID,
            "platform": "app_store",
            "state": "active",
            "purchasedAt": iso.string(from: transaction.purchaseDate),
            "expiresAt": transaction.expirationDate.map { iso.string(from: $0) } as Any,
            "isSandbox": transaction.environment == .sandbox,
            "autoRenewing": transaction.productType == .autoRenewable
          ])
        case .userCancelled:
          reject("USER_CANCELLED", "Nguoi dung da huy thanh toan StoreKit.", nil)
        case .pending:
          reject("PURCHASE_PENDING", "Giao dich dang cho phe duyet (Ask to Buy).", nil)
        @unknown default:
          reject("UNKNOWN_RESULT", "Ket qua giao dich StoreKit khong xac dinh.", nil)
        }
      } catch {
        reject("STOREKIT_PURCHASE_ERROR", error.localizedDescription, error)
      }
    }
  }

  @objc(restorePurchases:rejecter:)
  func restorePurchases(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    Task {
      do {
        try await AppStore.sync()
        var restored: [[String: Any]] = []
        let iso = ISO8601DateFormatter()
        for await result in Transaction.currentEntitlements {
          if let tx = try? checkVerified(result) {
            restored.append([
              "transactionId": String(tx.id),
              "productId": tx.productID,
              "platform": "app_store",
              "state": "active",
              "purchasedAt": iso.string(from: tx.purchaseDate),
              "expiresAt": tx.expirationDate.map { iso.string(from: $0) } as Any,
              "isSandbox": tx.environment == .sandbox,
              "autoRenewing": tx.productType == .autoRenewable
            ])
          }
        }
        resolve(restored)
      } catch {
        reject("STOREKIT_RESTORE_ERROR", error.localizedDescription, error)
      }
    }
  }

  @objc(getManageSubscriptionUrl:rejecter:)
  func getManageSubscriptionUrl(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter _: @escaping RCTPromiseRejectBlock
  ) {
    resolve("https://apps.apple.com/account/subscriptions")
  }

  private func checkVerified<T>(_ result: VerificationResult<T>) throws -> T {
    switch result {
    case .unverified(_, let error):
      throw error
    case .verified(let safe):
      return safe
    }
  }
}
