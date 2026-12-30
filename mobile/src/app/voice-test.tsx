import * as Device from 'expo-device';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Linking, Pressable, ScrollView, Share, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useVoiceTest } from '@/hooks/useVoiceTest';
import { errorText } from '@/localization/strings';
import { useStrings } from '@/localization/useStrings';
import { formatReport, seconds, type EngineChoice } from '@/services/feasibility/voiceTestReport';
import type { LanguageCode } from '@/types/pipeline';

const TEAL = '#0F766E';
const ORANGE = '#C2410C';
const RED = '#B42318';

const LIGHT = { page: '#EAF5F3', card: '#FFFFFF', text: '#14202B', muted: '#4B5965', line: '#C9D6D4' };
const DARK = { page: '#0F1B2A', card: '#1A2938', text: '#E8EEF4', muted: '#A9B6C2', line: '#3A4B5C' };

function Button(props: {
  label: string;
  onPress: () => void;
  color?: string;
  disabled?: boolean;
  selected?: boolean;
  large?: boolean;
}) {
  const { label, onPress, color = TEAL, disabled = false, selected, large } = props;
  const outlined = selected === false;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      style={({ pressed }) => [
        styles.button,
        large && styles.large,
        { borderColor: color, backgroundColor: outlined ? 'transparent' : color },
        (disabled || pressed) && styles.dim,
      ]}>
      <Text style={[styles.buttonText, large && styles.largeText, outlined && styles.outlinedText]}>{label}</Text>
    </Pressable>
  );
}

/** Check of the real speech, translation and voice tools before the full design is built. */
export default function VoiceTest() {
  const t = useStrings();
  const c = useColorScheme() === 'dark' ? DARK : LIGHT;
  const v = useVoiceTest();
  const busy = v.step !== 'idle';
  const languageName = (l: LanguageCode) => (l === 'bn' ? t.bangla : t.english);
  const target: LanguageCode = v.speaker === 'bn' ? 'en' : 'bn';
  const stepText = {
    idle: t.stepIdle,
    starting: t.stepStarting,
    listening: v.engine === 'phone' ? t.stepListeningPhone : t.stepListening,
    recognizing: t.stepRecognizing,
    translating: t.stepTranslating,
    speaking: t.stepSpeaking,
  }[v.step];

  const share = () =>
    void Share.share({
      message: formatReport(v.results, {
        model: Device.modelName ?? '?',
        android: Device.osVersion ?? '?',
        date: new Date().toISOString().slice(0, 10),
      }),
    });

  const card = (title: string, children: ReactNode) => (
    <View style={[styles.card, { backgroundColor: c.card }]}>
      <Text style={[styles.heading, { color: c.text }]} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
  const line = (text: string) => <Text style={[styles.body, { color: c.muted }]}>{text}</Text>;
  const status = (name: string, ok: boolean) => (
    <Text style={[styles.body, { color: c.text }]}>{`${ok ? '✅' : '⬜'} ${name}: ${ok ? t.ready : t.notReady}`}</Text>
  );
  const engines: [EngineChoice, string][] = [
    ['base', t.engineBase],
    ['tiny', t.engineTiny],
    ['phone', t.enginePhone],
  ];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.page }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.row}>
          <Button label={t.back} onPress={() => router.back()} selected={false} />
          <Text style={[styles.title, { color: c.text }]} accessibilityRole="header">
            {t.voiceTestTitle}
          </Text>
        </View>

        {card(
          t.engineHeading,
          <>
            {engines.map(([id, label]) => (
              <Button
                key={id}
                label={label}
                selected={v.engine === id}
                disabled={busy || v.download !== null}
                onPress={() => v.setEngine(id)}
              />
            ))}
            {line(v.engine === 'phone' ? t.privacyPhone : t.privacyWhisper)}
          </>,
        )}

        {card(
          t.prepareHeading,
          <>
            {status(t.speechModel, v.modelReady)}
            {!v.modelReady && v.engine !== 'phone' && (
              <Button
                label={v.engine === 'base' ? t.downloadBase : t.downloadTiny}
                disabled={v.download !== null || busy}
                onPress={() => void v.getSpeechModel()}
              />
            )}
            {status(t.translationModel, v.translationReady)}
            {!v.translationReady && (
              <Button
                label={t.downloadTranslation}
                disabled={v.download !== null || busy}
                onPress={() => void v.getTranslation()}
              />
            )}
            {status(t.banglaVoice, v.voices.bn)}
            {status(t.englishVoice, v.voices.en)}
            {(!v.voices.bn || !v.voices.en) && (
              <>
                {line(t.voiceHelp)}
                <Button
                  label={t.openVoiceSettings}
                  selected={false}
                  onPress={() => {
                    Linking.sendIntent('com.android.settings.TTS_SETTINGS').catch(() => Linking.openSettings());
                  }}
                />
              </>
            )}
            {v.download !== null && (
              <Text style={[styles.body, { color: c.text }]} accessibilityLiveRegion="polite">
                {v.download === 'busy' ? t.downloading : `${t.downloading} ${Math.floor(v.download * 100)}%`}
              </Text>
            )}
          </>,
        )}

        {card(
          t.talkHeading,
          <>
            {line(t.sampleHint)}
            {line(`🇧🇩 ${t.sampleBangla}`)}
            {line(`🇺🇸 ${t.sampleEnglish}`)}
            {v.step === 'listening' || v.step === 'speaking' ? (
              <Button
                large
                color={RED}
                label={v.step === 'listening' ? t.finishedTalking : t.stopVoice}
                onPress={v.stop}
              />
            ) : (
              <>
                <Button large label={`🎤 ${t.speakBangla}`} disabled={!v.ready || busy} onPress={() => void v.start('bn')} />
                <Button
                  large
                  color={ORANGE}
                  label={`🎤 ${t.speakEnglish}`}
                  disabled={!v.ready || busy}
                  onPress={() => void v.start('en')}
                />
              </>
            )}
            <Text style={[styles.step, { color: c.text }]} accessibilityLiveRegion="polite">
              {v.ready ? stepText : t.prepareFirst}
            </Text>
            {v.error !== null && (
              <Text style={[styles.body, { color: c.text }]} accessibilityLiveRegion="assertive">
                {`⚠️ ${errorText(t, v.error)}`}
              </Text>
            )}
            <View style={[styles.box, { borderColor: c.line }]}>
              {line(`${t.heardLabel} (${languageName(v.speaker)})`)}
              <Text style={[styles.speech, { color: c.text }]}>{v.heard || '…'}</Text>
            </View>
            <View style={[styles.box, { borderColor: c.line }]}>
              {line(`${t.translatedLabel} (${languageName(target)})`)}
              <Text style={[styles.speech, { color: c.text }]}>{v.translated || '…'}</Text>
            </View>
          </>,
        )}

        {v.results.length > 0 &&
          card(
            t.resultsHeading,
            <>
              {line(t.verdictHint)}
              {[...v.results].reverse().map((r) => (
                <View key={r.id} style={[styles.box, { borderColor: c.line }]}>
                  <Text style={[styles.body, { color: c.text }]}>{`${r.heard}\n→ ${r.translated}`}</Text>
                  {line(
                    `${engines.find(([id]) => id === r.engine)?.[1]}\n` +
                      `${t.timeAsr} ${seconds(r.asrMs)} · ${t.timeTranslate} ${seconds(r.translateMs)} · ${t.timeTotal} ${seconds(r.totalMs)}`,
                  )}
                  <View style={styles.row}>
                    <Button label={`👍 ${t.good}`} selected={r.verdict === 'good'} onPress={() => v.mark(r.id, 'good')} />
                    <Button
                      label={`👎 ${t.bad}`}
                      color={ORANGE}
                      selected={r.verdict === 'bad'}
                      onPress={() => v.mark(r.id, 'bad')}
                    />
                  </View>
                </View>
              ))}
              <Button label={t.shareResults} onPress={share} />
              {line(t.shareNote)}
            </>,
          )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  title: { fontSize: 24, fontWeight: '700', flexShrink: 1 },
  card: { borderRadius: 20, padding: 16, gap: 12 },
  heading: { fontSize: 20, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24 },
  step: { fontSize: 18, fontWeight: '600', textAlign: 'center' },
  speech: { fontSize: 22, lineHeight: 32 },
  box: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  button: {
    minHeight: 48,
    borderWidth: 2,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  large: { minHeight: 72, borderRadius: 24 },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  largeText: { fontSize: 20 },
  outlinedText: { color: '#0F766E' },
  dim: { opacity: 0.5 },
});
