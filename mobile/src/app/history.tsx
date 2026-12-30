import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FLAGS } from '@/components/LanguagePair';
import { NavBar } from '@/components/NavBar';
import { RoundButton } from '@/components/RoundButton';
import { BLUE, RED, TEAL, usePalette } from '@/components/theme';
import { WideButton } from '@/components/WideButton';
import { errorText } from '@/localization/strings';
import { useStrings } from '@/localization/useStrings';
import { codeOf } from '@/services/errors';
import { deleteAllSentences, deleteSentence, listSentences } from '@/services/history';
import { updateSettings, useSettings } from '@/services/settings';
import { SystemTts } from '@/services/tts/systemTts';
import type { LanguageCode } from '@/types/pipeline';

const tts = new SystemTts();

/** Saved sentences, text only, on this phone only. */
export default function History() {
  const t = useStrings();
  const palette = usePalette();
  const { keepHistory, rate } = useSettings();
  const [items, setItems] = useState(listSentences);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => void tts.stop(), []);

  const speak = async (text: string, language: LanguageCode) => {
    setError(null);
    try {
      await tts.stop();
      await tts.speak(text, language, { rate });
    } catch (e) {
      setError(codeOf(e));
    }
  };

  const askDeleteAll = () =>
    Alert.alert(t.deleteAll, t.deleteAllQuestion, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.deleteAll,
        style: 'destructive',
        onPress: () => {
          deleteAllSentences();
          setItems([]);
        },
      },
    ]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: palette.page }]}>
      <Text style={[styles.title, { color: palette.text }]} accessibilityRole="header">
        {t.history}
      </Text>
      {error !== null && <Text style={[styles.note, { color: palette.text }]}>{`⚠️ ${errorText(t, error)}`}</Text>}
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={[styles.note, { color: palette.text }]}>{keepHistory ? t.historyEmpty : t.historyOff}</Text>
            {!keepHistory && (
              <WideButton icon="history" label={t.turnOn} onPress={() => updateSettings({ keepHistory: true })} />
            )}
          </View>
        }
        renderItem={({ item }) => {
          const target: LanguageCode = item.source === 'bn' ? 'en' : 'bn';
          return (
            <View style={[styles.row, { backgroundColor: palette.card }]}>
              <View style={styles.words}>
                {[item.source, target].map((language, i) => (
                  <View key={language} style={styles.line}>
                    <Image source={FLAGS[language]} style={styles.flag} />
                    <Text style={[i === 0 ? styles.said : styles.translated, { color: palette.text }]}>
                      {item[language]}
                    </Text>
                  </View>
                ))}
                <Text style={[styles.when, { color: palette.muted }]}>
                  {`${item.mode === 'call' ? t.connectedTitle : t.liveTitle} · ${new Date(item.at).toLocaleString()}`}
                </Text>
              </View>
              <RoundButton
                icon="volume_up"
                label={t.replay}
                hideLabel
                size={48}
                background={item.mode === 'call' ? BLUE : TEAL}
                color="#FFFFFF"
                onPress={() => void speak(item[target], target)}
              />
              <RoundButton
                icon="delete"
                label={t.deleteOne}
                hideLabel
                size={48}
                onPress={() => {
                  deleteSentence(item.id);
                  setItems((all) => all.filter((other) => other.id !== item.id));
                }}
              />
            </View>
          );
        }}
      />
      {items.length > 0 && (
        <View style={styles.bottom}>
          <Text style={[styles.note, { color: palette.muted }]}>{`🔒 ${t.historyNote}`}</Text>
          <WideButton icon="delete" label={t.deleteAll} background={RED} color="#FFFFFF" onPress={askDeleteAll} />
        </View>
      )}
      <NavBar current="history" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: { fontSize: 26, lineHeight: 40, fontWeight: '700', paddingHorizontal: 18, paddingTop: 12 },
  note: { fontSize: 17, lineHeight: 26, textAlign: 'center' },
  list: { flexGrow: 1, padding: 14, gap: 10 },
  empty: { flexGrow: 1, justifyContent: 'center', gap: 18, padding: 10 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 22, padding: 12, gap: 4 },
  words: { flex: 1, gap: 6 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  flag: { width: 28, height: 19, borderRadius: 4, marginTop: 4 },
  said: { flex: 1, fontSize: 18, lineHeight: 28, fontWeight: '700' },
  translated: { flex: 1, fontSize: 17, lineHeight: 27 },
  when: { fontSize: 14, lineHeight: 21 },
  bottom: { paddingHorizontal: 14, paddingBottom: 8, gap: 6 },
});
