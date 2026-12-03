#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(AdIosDnsModule, NSObject)

RCT_EXTERN_METHOD(getDnsStatus:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(applyDohProfile:(NSString *)serverUrl
                  bootstrapIps:(NSArray<NSString *> *)bootstrapIps
                  label:(NSString *)label
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(disableDnsProfile:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

@end
