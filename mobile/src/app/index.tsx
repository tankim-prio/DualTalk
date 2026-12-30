import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NavBar } from '@/components/NavBar';
import { BLUE, TEAL, usePalette } from '@/components/theme';
import { APP_LANGUAGES } from '@/localization/appLanguages';
import { useStrings } from '@/localization/useStrings';
import { updateSettings, useSettings } from '@/services/settings';

const ME = require('@/assets/images/talk/me-yellow.png');
const OTHER = require('@/assets/images/talk/other.png');
const PHONE = require('@/assets/images/talk/phone.png');

/** Two big pictures: the other person is beside you, or far away. */
export default function Home() {
  const t = useStrings();
  const palette = usePalette();
  const { appLanguage } = useSettings();
  return (
    <SafeAreaView style={[styles.root, { backgroundColor: palette.page }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <Text style={[styles.name, { color: palette.text }]} accessibilityRole="header">
            DualTalk
          </Text>
          <View style={styles.languages} accessibilityRole="radiogroup" accessibilityLabel={t.appLanguage}>
            {APP_LANGUAGES.map(({ value, label }) => {
              const selected = value === appLanguage;
              return (
                <Pressable
                  key={value}
                  onPress={() => updateSettings({ appLanguage: value })}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[styles.language, { backgroundColor: selected ? TEAL : palette.card }]}>
                  <Text style={[styles.languageText, { color: selected ? '#FFFFFF' : palette.text }]}>
                    {`${selected ? '✓ ' : ''}${label}`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Pressable
          onPress={() => router.push('/live')}
          accessibilityRole="button"
          accessibilityLabel={`${t.liveTitle}. ${t.liveBody}`}
          style={({ pressed }) => [styles.card, { backgroundColor: TEAL }, pressed && styles.pressed]}>
          <Text style={styles.cardTitle}>{t.liveTitle}</Text>
          <Text style={styles.cardBody}>{t.liveBody}</Text>
          <View style={styles.people}>
            <Image source={ME} style={styles.person} />
            <Image source={PHONE} style={styles.phone} contentFit="contain" />
            <Image source={OTHER} style={styles.person} />
          </View>
        </Pressable>

        <Pressable
          onPress={() => router.push('/call')}
          accessibilityRole="button"
          accessibilityLabel={`${t.connectedTitle}. ${t.connectedBody}`}
          style={({ pressed }) => [styles.card, { backgroundColor: BLUE }, pressed && styles.pressed]}>
          <Text style={styles.cardTitle}>{t.connectedTitle}</Text>
          <Text style={styles.cardBody}>{t.connectedBody}</Text>
          <View style={styles.people}>
            <Image source={ME} style={styles.person} />
            <Image source={PHONE} style={styles.phone} contentFit="contain" />
            <Image source={PHONE} style={styles.phone} contentFit="contain" />
            <Image source={OTHER} style={styles.person} />
          </View>
        </Pressable>
      </ScrollView>
      <NavBar current="home" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  languages: { flexDirection: 'row', gap: 6 },
  language: { minHeight: 48, minWidth: 48, borderRadius: 24, paddingHorizontal: 14, justifyContent: 'center' },
  languageText: { fontSize: 16, lineHeight: 24, fontWeight: '700' },
  root: { flex: 1 },
  content: { flexGrow: 1, padding: 16, gap: 14 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 26, fontWeight: '700' },
  card: { flexGrow: 1, minHeight: 210, borderRadius: 32, paddingTop: 20, alignItems: 'center', overflow: 'hidden' },
  pressed: { opacity: 0.85 },
  cardTitle: { color: '#FFFFFF', fontSize: 34, lineHeight: 48, fontWeight: '700', textAlign: 'center' },
  cardBody: { color: '#FFFFFF', fontSize: 20, lineHeight: 30, fontWeight: '600', textAlign: 'center' },
  people: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 12, marginTop: 'auto' },
  person: { width: 96, height: 96 },
  phone: { width: 40, height: 68, marginBottom: 14 },
});
