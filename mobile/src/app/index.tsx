import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { deviceStrings } from '@/localization/strings';

/**
 * Placeholder home screen.
 *
 * The full UI is deliberately NOT built yet: the spec (§13) says to
 * prove offline Bengali ASR, translation and TTS on a real phone first.
 */
export default function Home() {
  const t = deviceStrings();
  const dark = useColorScheme() === 'dark';
  const text = dark ? '#E8EEF4' : '#14202B';
  const muted = dark ? '#9AA8B6' : '#5B6875';

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: dark ? '#0F1B2A' : '#F6F7F9' }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: text }]} accessibilityRole="header">
          DualTalk
        </Text>
        <Text style={[styles.subtitle, { color: muted }]}>{t.subtitle}</Text>

        <View style={[styles.card, { backgroundColor: '#0F766E' }]} accessible>
          <Text style={styles.cardTitle}>{t.liveTitle}</Text>
          <Text style={styles.cardBody}>{t.liveBody}</Text>
          <Text style={styles.cardBody}>{t.comingLater}</Text>
        </View>

        <View style={[styles.card, { backgroundColor: '#1D4ED8' }]} accessible>
          <Text style={styles.cardTitle}>{t.connectedTitle}</Text>
          <Text style={styles.cardBody}>{t.connectedBody}</Text>
          <Text style={styles.cardBody}>{t.comingLater}</Text>
        </View>

        <Link href="/voice-test" asChild>
          <Pressable style={styles.button} accessibilityRole="button">
            <Text style={styles.buttonText}>{`🎤 ${t.openVoiceTest}`}</Text>
          </Pressable>
        </Link>

        <Text style={[styles.note, { color: muted }]}>
          {t.status}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 20, gap: 16 },
  title: { fontSize: 32, fontWeight: '700' },
  subtitle: { fontSize: 18, marginTop: -8 },
  card: { borderRadius: 16, padding: 20, minHeight: 120, justifyContent: 'flex-end' },
  cardTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '700' },
  cardBody: { color: '#E6F2F1', fontSize: 16, marginTop: 4 },
  button: {
    minHeight: 64,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 14,
    justifyContent: 'center',
    backgroundColor: '#F5B63F',
  },
  buttonText: { color: '#14202B', fontSize: 20, fontWeight: '700', textAlign: 'center' },
  note: { fontSize: 14, lineHeight: 20 },
});
