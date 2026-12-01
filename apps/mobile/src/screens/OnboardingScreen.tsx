import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { type AppLanguage, getStrings } from '../i18n';

export interface OnboardingScreenProps {
  language: AppLanguage;
  telemetryOptIn: boolean;
  onChangeLanguage: (lang: AppLanguage) => void;
  onToggleTelemetry: (enabled: boolean) => void;
  onComplete: () => void;
}

export function OnboardingScreen({
  language,
  telemetryOptIn,
  onChangeLanguage,
  onToggleTelemetry,
  onComplete,
}: OnboardingScreenProps): React.JSX.Element {
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 44;
  const t = getStrings(language).onboarding;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: topInset + 24, paddingBottom: 40 },
      ]}>
      <View style={styles.langRow}>
        <Pressable
          testID="onboarding-lang-vi"
          accessibilityRole="button"
          accessibilityLabel="Chọn Tiếng Việt"
          onPress={() => onChangeLanguage('vi')}
          style={[styles.langBtn, language === 'vi' && styles.langBtnActive]}>
          <Text style={[styles.langText, language === 'vi' && styles.langTextActive]}>
            Tiếng Việt
          </Text>
        </Pressable>
        <Pressable
          testID="onboarding-lang-en"
          accessibilityRole="button"
          accessibilityLabel="Select English"
          onPress={() => onChangeLanguage('en')}
          style={[styles.langBtn, language === 'en' && styles.langBtnActive]}>
          <Text style={[styles.langText, language === 'en' && styles.langTextActive]}>
            English
          </Text>
        </Pressable>
      </View>

      <Text testID="onboarding-title" style={styles.title}>
        {t.title}
      </Text>
      <Text style={styles.subtitle}>{t.subtitle}</Text>

      <View style={styles.featureCard}>
        <Text style={styles.featureTitle}>{t.step1Title}</Text>
        <Text style={styles.featureDesc}>{t.step1Desc}</Text>
      </View>

      <View style={styles.featureCard}>
        <Text style={styles.featureTitle}>{t.step2Title}</Text>
        <Text style={styles.featureDesc}>{t.step2Desc}</Text>
      </View>

      <View style={styles.featureCard}>
        <Text style={styles.featureTitle}>{t.step3Title}</Text>
        <Text style={styles.featureDesc}>{t.step3Desc}</Text>
      </View>

      <View style={styles.telemetryCard}>
        <View style={styles.telemetryTextBox}>
          <Text style={styles.telemetryLabel}>{t.telemetryLabel}</Text>
          <Text style={styles.telemetryHint}>{t.telemetryHint}</Text>
        </View>
        <Switch
          testID="onboarding-telemetry-switch"
          value={telemetryOptIn}
          onValueChange={onToggleTelemetry}
        />
      </View>

      <Pressable
        testID="onboarding-complete-button"
        accessibilityRole="button"
        onPress={onComplete}
        style={styles.startBtn}>
        <Text style={styles.startBtnText}>{t.startButton}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B1220',
  },
  content: {
    paddingHorizontal: 22,
  },
  langRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginBottom: 20,
  },
  langBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  langBtnActive: {
    backgroundColor: '#064E3B',
    borderColor: '#10B981',
  },
  langText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  langTextActive: {
    color: '#34D399',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#F8FAFC',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
    lineHeight: 20,
    marginBottom: 22,
  },
  featureCard: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2937',
    marginBottom: 12,
  },
  featureTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  featureDesc: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 19,
  },
  telemetryCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#334155',
    marginTop: 6,
    marginBottom: 24,
  },
  telemetryTextBox: {
    flex: 1,
    paddingRight: 12,
  },
  telemetryLabel: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  telemetryHint: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 3,
    lineHeight: 16,
  },
  startBtn: {
    backgroundColor: '#10B981',
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
  },
  startBtnText: {
    color: '#06281E',
    fontSize: 15,
    fontWeight: '800',
  },
});
