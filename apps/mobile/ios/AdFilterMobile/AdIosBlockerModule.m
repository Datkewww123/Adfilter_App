#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(AdIosBlockerModule, NSObject)

RCT_EXTERN_METHOD(getBlockerStates:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(reloadAllBlockers:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(scheduleBackgroundRuleRefresh:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

@end
