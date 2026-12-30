import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LanguagePair } from '@/components/LanguagePair';
import { MissingVoice, Preparation } from '@/components/Preparation';
import { RoundButton } from '@/components/RoundButton';
import { FACES, StatusRow, TalkBox } from '@/components/TalkBox';
import { AMBER, CORAL, RED, TEAL, usePalette } from '@/components/theme';
import { useConfirmLeave } from '@/hooks/useConfirmLeave';
import { useLiveTalk } from '@/hooks/useLiveTalk';
import { usePreparation } from '@/hooks/usePreparation';
import { errorText } from '@/localization/strings';
import { useStrings } from '@/localization/useStrings';
import type { LanguageCode } from '@/types/pipeline';

const PHONE = require('@/assets/images/talk/phone.png');

/** Side by side on one phone. Everything after the first press is hands-free. */
export default function Live() {
  const t = useStrings();
  const palette = usePalette();
  const talk = useLiveTalk();
  const preparation = usePreparation();
  const { state, current } = talk;
  const askLeave = useConfirmLeave({
    active: state !== 'idle',
    title: t.leaveTalk,
    body: t.leaveTalkBody,
    onLeave: () => {
      talk.stop();
      router.back();
    },
  });

  const status = {
    idle: '',
    listening: t.liveListening,
    processing: current && !current.bn !== !current.en ? t.stepTranslating : t.stepRecognizing,
    speaking: t.stepSpeaking,
    paused: t.livePaused,
  }[state];
  const statusIcon = { idle: undefined, listening: undefined, processing: 'hourglass_top', speaking: 'volume_up', paused: 'pause' } as const;

  const box = (language: LanguageCode) => {
    const spoken = current?.source === language;
    // The phone is saying this side's text aloud now.
    const aloud = state === 'speaking' && current !== null && !spoken;
    const label =
      current === null
        ? language === 'bn' ? t.bangla : t.english
        : spoken
          ? language === 'bn' ? t.saidBangla : t.saidEnglish
          : language === 'bn' ? t.inBangla : t.inEnglish;
    return (
      <TalkBox
        language={language}
        label={label}
        text={current?.[language] ?? ''}
        icon={current === null ? undefined : spoken ? 'check' : 'volume_up'}
        highlight={aloud ? (language === 'bn' ? TEAL : CORAL) : undefined}
      />
    );
  };

  const problem = talk.error !== null && (
    <Text style={[styles.small, { color: palette.text }]} accessibilityLiveRegion="assertive">
      {`⚠️ ${errorText(t, talk.error)}`}
    </Text>
  );

  const before = (
    <ScrollView contentContainerStyle={styles.center}>
      <View style={styles.people}>
        <Image source={FACES.bn.quiet} style={styles.person} />
        <Image source={PHONE} style={styles.phone} contentFit="contain" />
        <Image source={FACES.en.quiet} style={styles.person} />
      </View>
      <Preparation preparation={preparation} />
      {preparation.ready === true && (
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
          <MissingVoice preparation={preparation} />
        </>
      )}
      {problem}
    </ScrollView>
  );

  const during = (
    <>
      <ScrollView contentContainerStyle={styles.boxes}>
        {box('bn')}
        <StatusRow text={status} icon={statusIcon[state]} level={talk.level} />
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
        <RoundButton icon="arrow_back" label={t.back} hideLabel size={52} onPress={() => (state === 'idle' ? router.back() : askLeave())} />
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
  boxes: { flexGrow: 1, gap: 10, paddingHorizontal: 14, paddingBottom: 10 },
  controls: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', paddingHorizontal: 14, paddingTop: 4, paddingBottom: 12 },
});
