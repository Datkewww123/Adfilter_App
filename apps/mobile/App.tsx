import React from 'react';
import { StatusBar } from 'react-native';
import {
  type Metrics,
  SafeAreaProvider,
  initialWindowMetrics,
} from 'react-native-safe-area-context';
import { HomeScreen } from './src/screens/HomeScreen';

const FALLBACK_METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function App(): React.JSX.Element {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics ?? FALLBACK_METRICS}>
      <StatusBar barStyle="light-content" />
      <HomeScreen />
    </SafeAreaProvider>
  );
}

export default App;