import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LanguagePair } from '@/components/LanguagePair';
import { BLUE, TEAL, usePalette } from '@/components/theme';
import { deviceStrings } from '@/localization/strings';

const ME = require('@/assets/images/talk/me-yellow.png');
const OTHER = require('@/assets/images/talk/other.png');
const PHONE = require('@/assets/images/talk/phone.png');

/** Two big pictures: the other person is beside you, or far away. */
export default function Home() {
  const t = deviceStrings();
  const palette = usePalette();
  return (
    <SafeAreaView style={[styles.root, { backgroundColor: palette.page }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <Text style={[styles.name, { color: palette.text }]} accessibilityRole="header">
            DualTalk
          </Text>
          <LanguagePair />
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

        <View
          accessible
          accessibilityLabel={`${t.connectedTitle}. ${t.connectedBody}. ${t.comingLater}`}
          style={[styles.card, { backgroundColor: BLUE }]}>
          <Text style={styles.cardTitle}>{t.connectedTitle}</Text>
          <Text style={styles.cardBody}>{t.connectedBody}</Text>
          <Text style={styles.later}>{t.comingLater}</Text>
          <View style={[styles.people, styles.faded]}>
            <Image source={ME} style={styles.person} />
            <Image source={PHONE} style={styles.phone} contentFit="contain" />
            <Image source={PHONE} style={styles.phone} contentFit="contain" />
            <Image source={OTHER} style={styles.person} />
          </View>
        </View>

        <Pressable onPress={() => router.push('/voice-test')} accessibilityRole="button" style={styles.link}>
          <Text style={[styles.linkText, { color: palette.muted }]}>{t.openVoiceTest}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, padding: 16, gap: 14 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 26, fontWeight: '700' },
  card: { flexGrow: 1, minHeight: 230, borderRadius: 32, paddingTop: 20, alignItems: 'center', overflow: 'hidden' },
  pressed: { opacity: 0.85 },
  cardTitle: { color: '#FFFFFF', fontSize: 34, lineHeight: 48, fontWeight: '700', textAlign: 'center' },
  cardBody: { color: '#FFFFFF', fontSize: 20, lineHeight: 30, fontWeight: '600', textAlign: 'center' },
  later: {
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    color: BLUE,
    fontSize: 16,
    fontWeight: '700',
  },
  people: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 12, marginTop: 'auto' },
  faded: { opacity: 0.6 },
  person: { width: 96, height: 96 },
  phone: { width: 40, height: 68, marginBottom: 14 },
  link: { minHeight: 48, justifyContent: 'center' },
  linkText: { fontSize: 16, textAlign: 'center', textDecorationLine: 'underline' },
});
