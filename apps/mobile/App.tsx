import React, { useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { HomeScreen } from './src/screens/HomeScreen';
import { StatsScreen } from './src/screens/StatsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

type TabKey = 'shield' | 'stats' | 'settings';

function App(): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<TabKey>('shield');

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      <View style={styles.screenArea}>
        {activeTab === 'shield' && <HomeScreen />}
        {activeTab === 'stats' && <StatsScreen />}
        {activeTab === 'settings' && <SettingsScreen />}
      </View>

      <View style={styles.tabBar}>
        <Pressable
          testID="tab-shield"
          onPress={() => setActiveTab('shield')}
          style={[styles.tabItem, activeTab === 'shield' && styles.tabItemActive]}>
          <Text style={[styles.tabText, activeTab === 'shield' && styles.tabTextActive]}>
            Khiên Bảo Vệ
          </Text>
        </Pressable>

        <Pressable
          testID="tab-stats"
          onPress={() => setActiveTab('stats')}
          style={[styles.tabItem, activeTab === 'stats' && styles.tabItemActive]}>
          <Text style={[styles.tabText, activeTab === 'stats' && styles.tabTextActive]}>
            Nhật Ký DNS
          </Text>
        </Pressable>

        <Pressable
          testID="tab-settings"
          onPress={() => setActiveTab('settings')}
          style={[styles.tabItem, activeTab === 'settings' && styles.tabItemActive]}>
          <Text
            style={[styles.tabText, activeTab === 'settings' && styles.tabTextActive]}>
            Cài Đặt
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0B1220',
  },
  screenArea: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 8,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabItemActive: {
    backgroundColor: '#1E293B',
  },
  tabText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#38BDF8',
  },
});

export default App;
