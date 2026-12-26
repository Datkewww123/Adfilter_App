import React from 'react';
import { View, type ViewProps } from 'react-native';

export interface MockWebViewProps extends ViewProps {
  testID?: string;
  source?: { uri?: string; html?: string };
  userAgent?: string;
  injectedJavaScriptBeforeContentLoaded?: string;
  sharedCookiesEnabled?: boolean;
  thirdPartyCookiesEnabled?: boolean;
  domStorageEnabled?: boolean;
  javaScriptEnabled?: boolean;
  allowsInlineMediaPlayback?: boolean;
  allowsPictureInPictureMediaPlayback?: boolean;
  mediaPlaybackRequiresUserAction?: boolean;
  androidLayerType?: 'none' | 'software' | 'hardware';
  cacheEnabled?: boolean;
  nestedScrollEnabled?: boolean;
  onShouldStartLoadWithRequest?: (event: { url: string }) => boolean;
  onMessage?: (event: { nativeEvent: { data: string } }) => void;
  onNavigationStateChange?: (event: { url: string; title?: string }) => void;
}

export const WebView = React.forwardRef<
  { injectJavaScript: (script: string) => void; goBack: () => void; reload: () => void },
  MockWebViewProps
>(({ testID, style }, ref) => {
  React.useImperativeHandle(ref, () => ({
    injectJavaScript: () => {},
    goBack: () => {},
    reload: () => {},
  }));
  return <View testID={testID ?? 'adfilter-live-webview'} style={style} />;
});

export default WebView;
