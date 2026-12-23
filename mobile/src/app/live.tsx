import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FLAGS, LanguagePair } from '@/components/LanguagePair';
import { Icon, RoundButton } from '@/components/RoundButton';
import { AMBER, CORAL, INK, RED, TEAL, usePalette } from '@/components/theme';
import { useLiveTalk } from '@/hooks/useLiveTalk';
import { deviceStrings, errorText } from '@/localization/strings';
import type { LanguageCode } from '@/types/pipeline';

const FACES = {
  bn: { quiet: require('@/assets/images/talk/me.png'), talking: require('@/assets/images/talk/me-talk.png') },
  en: { quiet: require('@/assets/images/talk/other.png'), talking: require('@/assets/images/talk/other-talk.png') },
};
const PHONE = require('@/assets/images/talk/phone.png');
/** Shape of the sound bars; the real loudness sets their height. */
const BARS = [0.3, 0.5, 0.7, 0.9, 1, 0.9, 0.7, 0.5, 0.3];

function WideButton(props: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: props.disabled }}
      style={({ pressed }) => [styles.wide, (pressed || props.disabled) && styles.dim]}>
      <Text style={styles.wideText}>{props.label}</Text>
    </Pressable>
  );
}

/** Side by side on one phone. Everything after the first press is hands-free. */
export default function Live() {
  const t = deviceStrings();
  const palette = usePalette();
  const talk = useLiveTalk();
  /** Small phones: both boxes must fit without scrolling. */
  const small = useWindowDimensions().height < 640;
  const { state, current } = talk;
  const missingVoice = talk.voices !== null && (!talk.voices.bn || !talk.voices.en);

  const status = {
    idle: '',
    listening: t.liveListening,
    processing: current && !current.bn !== !current.en ? t.stepTranslating : t.stepRecognizing,
    speaking: t.stepSpeaking,
    paused: t.livePaused,
  }[state];

  const box = (language: LanguageCode) => {
    const spoken = current?.source === language;
    // The phone is saying this side's text aloud now.
    const aloud = state === 'speaking' && current !== null && !spoken;
    const color = aloud ? '#FFFFFF' : palette.text;
    const label =
      current === null
        ? language === 'bn' ? t.bangla : t.english
        : spoken
          ? language === 'bn' ? t.saidBangla : t.saidEnglish
          : language === 'bn' ? t.inBangla : t.inEnglish;
    return (
      <View
        style={[
          styles.box,
          small && styles.boxSmall,
          { backgroundColor: aloud ? (language === 'bn' ? TEAL : CORAL) : palette.card },
        ]}>
        <View style={styles.boxTop}>
          <View style={styles.face}>
            <Image source={FACES[language][aloud ? 'talking' : 'quiet']} style={styles.faceImage} />
          </View>
          <Image source={FLAGS[language]} style={styles.flag} />
          <Text style={[styles.boxLabel, { color }]}>{label}</Text>
          {current !== null && <Icon name={spoken ? 'check' : 'volume_up'} size={28} color={color} />}
        </View>
        <Text style={[styles.words, small && styles.wordsSmall, { color }]} accessibilityLiveRegion="polite">
          {current?.[language] || '…'}
        </Text>
      </View>
    );
  };

  const problem = talk.error !== null && (
    <Text style={[styles.problem, { color: palette.text }]} accessibilityLiveRegion="assertive">
      {`⚠️ ${errorText(t, talk.error)}`}
    </Text>
  );

  const people = (
    <View style={styles.people}>
      <Image source={FACES.bn.quiet} style={styles.person} />
      <Image source={PHONE} style={styles.phone} contentFit="contain" />
      <Image source={FACES.en.quiet} style={styles.person} />
    </View>
  );

  const before = (
    <ScrollView contentContainerStyle={styles.center}>
      {people}
      {talk.ready === false && (
        <>
          <Text style={[styles.big, { color: palette.text }]}>{t.prepareTitle}</Text>
          <Text style={[styles.small, { color: palette.muted }]}>{t.prepareBody}</Text>
          <WideButton label={t.prepareButton} disabled={talk.download !== null} onPress={() => void talk.prepare()} />
          {talk.download !== null && (
            <Text style={[styles.small, { color: palette.text }]} accessibilityLiveRegion="polite">
              {talk.download === 'busy' ? t.downloading : `${t.downloading} ${Math.floor(talk.download * 100)}%`}
            </Text>
          )}
        </>
      )}
      {talk.ready === true && (
        <>
          <Text style={[styles.big, { color: palette.text }]}>{t.phoneInMiddle}</Text>
          <RoundButton
            icon="mic"
            label={talk.opening ? t.stepStarting : t.tapToTalk}
            size={150}
            background={AMBER}
            disabled={talk.opening}
            onPress={() => void talk.start()}
          />
          <Text style={[styles.small, { color: palette.muted }]}>{t.tellOther}</Text>
          {missingVoice && (
            <>
              <Text style={[styles.small, { color: palette.text }]}>{`🔇 ${t.voiceHelp}`}</Text>
              <WideButton
                label={t.openVoiceSettings}
                onPress={() => {
                  Linking.sendIntent('com.android.settings.TTS_SETTINGS').catch(() => Linking.openSettings());
                }}
              />
            </>
          )}
        </>
      )}
      {problem}
    </ScrollView>
  );

  const during = (
    <>
      <ScrollView contentContainerStyle={styles.boxes}>
        {box('bn')}
        <View style={styles.status}>
          {state === 'listening' ? (
            <View style={styles.bars} accessible={false}>
              {BARS.map((shape, i) => (
                <View key={i} style={[styles.bar, { height: 6 + 30 * shape * talk.level }]} />
              ))}
            </View>
          ) : (
            <Icon
              name={state === 'paused' ? 'pause' : state === 'speaking' ? 'volume_up' : 'hourglass_top'}
              size={28}
              color={palette.text}
            />
          )}
          <Text style={[styles.statusText, { color: palette.text }]} accessibilityLiveRegion="polite">
            {status}
          </Text>
        </View>
        {box('en')}
        {problem}
      </ScrollView>
      <View style={styles.controls}>
        <RoundButton
          icon="replay"
          label={t.replay}
          disabled={state !== 'listening' || current === null}
          onPress={talk.replay}
        />
        {state === 'paused' ? (
          <RoundButton
            icon="mic"
            label={t.continueTalk}
            size={92}
            background={AMBER}
            disabled={talk.opening}
            onPress={() => void talk.start()}
          />
        ) : (
          <RoundButton icon="pause" label={t.pause} size={92} background={AMBER} onPress={talk.pause} />
        )}
        <RoundButton icon="close" label={t.endTalk} background={RED} color="#FFFFFF" onPress={talk.stop} />
      </View>
    </>
  );

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: palette.page }]}>
      <View style={styles.top}>
        <RoundButton icon="arrow_back" label={t.back} hideLabel size={52} onPress={() => router.back()} />
        <LanguagePair />
        <View style={styles.topSpace} />
      </View>
      {state === 'idle' ? before : during}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8 },
  topSpace: { width: 52 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 18, padding: 20 },
  people: { flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  person: { width: 96, height: 96 },
  phone: { width: 54, height: 92 },
  big: { fontSize: 26, lineHeight: 38, fontWeight: '700', textAlign: 'center' },
  small: { fontSize: 17, lineHeight: 26, textAlign: 'center' },
  wide: {
    alignSelf: 'stretch',
    minHeight: 72,
    borderRadius: 24,
    backgroundColor: AMBER,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  wideText: { color: INK, fontSize: 21, lineHeight: 30, fontWeight: '700', textAlign: 'center' },
  dim: { opacity: 0.45 },
  boxes: { flexGrow: 1, gap: 10, paddingHorizontal: 14, paddingBottom: 10 },
  box: { flexGrow: 1, minHeight: 170, borderRadius: 28, padding: 16, gap: 14 },
  boxSmall: { minHeight: 120, padding: 10, gap: 6 },
  boxTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  face: { width: 52, height: 52, borderRadius: 26, overflow: 'hidden', backgroundColor: '#D8EAE6', alignItems: 'center', justifyContent: 'flex-end' },
  faceImage: { width: 48, height: 48 },
  flag: { width: 38, height: 26, borderRadius: 5 },
  boxLabel: { flex: 1, fontSize: 18, lineHeight: 26, fontWeight: '700' },
  words: { fontSize: 28, lineHeight: 42, fontWeight: '700' },
  wordsSmall: { fontSize: 23, lineHeight: 34 },
  status: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  statusText: { flexShrink: 1, fontSize: 18, lineHeight: 26, fontWeight: '700' },
  bars: { height: 38, flexDirection: 'row', alignItems: 'center', gap: 4 },
  bar: { width: 5, borderRadius: 3, backgroundColor: '#C98A12' },
  problem: { fontSize: 17, lineHeight: 26, textAlign: 'center' },
  controls: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', paddingHorizontal: 14, paddingTop: 4, paddingBottom: 12 },
});
