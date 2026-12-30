import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FLAGS, LanguagePair } from '@/components/LanguagePair';
import { MissingVoice, Preparation } from '@/components/Preparation';
import { RoundButton } from '@/components/RoundButton';
import { FACES, StatusRow, TalkBox } from '@/components/TalkBox';
import { BLUE, RED, usePalette } from '@/components/theme';
import { WideButton } from '@/components/WideButton';
import { useConfirmLeave } from '@/hooks/useConfirmLeave';
import { useCall } from '@/hooks/useCall';
import { usePreparation } from '@/hooks/usePreparation';
import { errorText } from '@/localization/strings';
import { useStrings } from '@/localization/useStrings';
import { updateSettings, useSettings } from '@/services/settings';
import { cleanCode, CODE_LENGTH, SERVER_URL } from '@/services/transport/rooms';

const PHONE = require('@/assets/images/talk/phone.png');

function Timer({ since }: { since: number }) {
  const palette = usePalette();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - since) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [since]);
  return (
    <Text style={[styles.timer, { color: palette.text }]}>
      {`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}
    </Text>
  );
}

/** The code as six big tiles. */
function CodeTiles({ code }: { code: string }) {
  return (
    <View style={styles.tiles} accessible accessibilityLabel={code.split('').join(' ')}>
      {Array.from({ length: CODE_LENGTH }, (_, i) => (
        <View key={i} style={[styles.tile, !code[i] && styles.tileEmpty]}>
          <Text style={styles.tileText} maxFontSizeMultiplier={1.2}>{code[i] ?? ' '}</Text>
        </View>
      ))}
    </View>
  );
}

/** Two phones, far apart. Each person speaks and hears their own language. */
export default function Call() {
  const t = useStrings();
  const palette = usePalette();
  const { myLanguage } = useSettings();
  const preparation = usePreparation();
  const call = useCall();
  const { phase, current } = call;
  const inCall = phase === 'talking' || phase === 'reconnecting';
  useConfirmLeave({ active: inCall, title: t.leaveCall, body: t.leaveCallBody, onLeave: call.hangUp });
  const [entering, setEntering] = useState(false);
  const [typedCode, setTypedCode] = useState('');
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');

  const page = palette.callPage;
  const body = [styles.small, { color: palette.text }];
  const problem = call.error !== null && (
    <Text style={body} accessibilityLiveRegion="assertive">
      {`⚠️ ${errorText(t, call.error)}`}
    </Text>
  );
  const people = (
    <View style={styles.people}>
      <Image source={FACES.bn.quiet} style={styles.person} />
      <Image source={PHONE} style={styles.phone} contentFit="contain" />
      <Image source={PHONE} style={styles.phone} contentFit="contain" />
      <Image source={FACES.en.quiet} style={styles.person} />
    </View>
  );

  const setup = (
    <>
      {people}
      {problem}
      <Preparation preparation={preparation} />
      {preparation.ready === true && !SERVER_URL && (
        <Text style={[styles.big, { color: palette.text }]}>{t.noServer}</Text>
      )}
      {preparation.ready === true && SERVER_URL !== '' && !entering && (
        <>
          <Text style={body}>{t.iSpeak}</Text>
          <View style={styles.languages} accessibilityRole="radiogroup">
            {(['bn', 'en'] as const).map((language) => {
              const selected = myLanguage === language;
              return (
                <Pressable
                  key={language}
                  onPress={() => updateSettings({ myLanguage: language })}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[styles.language, { backgroundColor: palette.card, borderColor: selected ? BLUE : palette.card }]}>
                  <Image source={FLAGS[language]} style={styles.flag} />
                  <Text style={[styles.languageText, { color: palette.text }]}>
                    {`${selected ? '✓ ' : ''}${language === 'bn' ? t.bangla : t.english}`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <WideButton icon="call" label={t.iWillCall} background={BLUE} color="#FFFFFF" onPress={call.call} />
          <WideButton
            icon="dialpad"
            label={t.haveCode}
            background={palette.card}
            color={palette.text}
            onPress={() => setEntering(true)}
          />
          <Text style={[styles.small, { color: palette.muted }]}>{t.callNote}</Text>
          <MissingVoice preparation={preparation} />
        </>
      )}
      {entering && (
        <>
          <Text style={body}>{t.theirCode}</Text>
          <CodeTiles code={typedCode} />
          <TextInput
            value={typedCode}
            onChangeText={(value) => setTypedCode(cleanCode(value))}
            autoCapitalize="characters"
            autoCorrect={false}
            autoFocus
            accessibilityLabel={t.theirCode}
            placeholder={t.writeCode}
            placeholderTextColor={palette.muted}
            style={[styles.input, styles.codeInput, { backgroundColor: palette.card, color: palette.text }]}
          />
          <WideButton
            icon="call"
            label={t.startCall}
            background={BLUE}
            color="#FFFFFF"
            disabled={typedCode.length !== CODE_LENGTH}
            onPress={() => {
              setEntering(false);
              call.join(typedCode);
              setTypedCode('');
            }}
          />
        </>
      )}
    </>
  );

  const waiting = (
    <>
      {people}
      {phase === 'waiting' && (
        <>
          <Text style={[styles.big, { color: palette.text }]}>{t.giveCode}</Text>
          <CodeTiles code={call.code} />
          <WideButton
            icon="share"
            label={t.sendCode}
            background={BLUE}
            color="#FFFFFF"
            onPress={() => {
              Share.share({ message: t.codeMessage.replace('{code}', call.code) }).catch(() => {});
            }}
          />
        </>
      )}
      <Text style={body} accessibilityLiveRegion="polite">
        {{ opening: t.openingRoom, waiting: t.waitingForThem, connecting: t.connecting }[phase as 'opening'] ?? ''}
      </Text>
      <RoundButton icon="close" label={t.cancel} background={RED} color="#FFFFFF" onPress={call.hangUp} />
    </>
  );

  const theirs = call.theirLanguage;
  const said = current?.mine ? current.text : (current?.translation ?? '');
  const other = current?.mine ? current.translation : (current?.text ?? '');
  const status =
    phase === 'reconnecting'
      ? t.reconnecting
      : call.speaking
        ? t.stepSpeaking
        : call.muted
          ? t.muted
          : call.recognizing
            ? t.stepRecognizing
            : t.callListening;
  const statusIcon =
    phase === 'reconnecting'
      ? 'sync'
      : call.speaking
        ? 'volume_up'
        : call.muted
          ? 'mic_off'
          : call.recognizing
            ? 'hourglass_top'
            : undefined;

  const talking = (
    <>
      <ScrollView contentContainerStyle={styles.boxes} keyboardShouldPersistTaps="handled">
        <TalkBox
          language={myLanguage}
          label={current === null ? t.you : current.mine ? t.youSaid : t.youHear}
          text={said}
          icon={current === null ? undefined : current.mine ? 'check' : 'volume_up'}
          highlight={call.speaking ? BLUE : undefined}
        />
        <StatusRow text={status} icon={statusIcon} level={call.level} />
        <TalkBox
          language={theirs}
          label={current === null ? t.them : current.mine ? t.theyHear : t.theySaid}
          text={other}
          icon={current === null ? undefined : current.mine ? 'volume_up' : 'check'}
        />
        {problem}
      </ScrollView>
      {typing && (
        <View style={styles.typeRow}>
          <TextInput
            value={text}
            onChangeText={setText}
            autoFocus
            maxLength={500}
            accessibilityLabel={t.type}
            placeholder={t.typeHere}
            placeholderTextColor={palette.muted}
            style={[styles.input, styles.typeInput, { backgroundColor: palette.card, color: palette.text }]}
          />
          <RoundButton
            icon="send"
            label={t.send}
            hideLabel
            size={56}
            background={BLUE}
            color="#FFFFFF"
            disabled={text.trim() === ''}
            onPress={() => {
              call.type(text.trim());
              setText('');
              setTyping(false);
            }}
          />
        </View>
      )}
      <View style={styles.controls}>
        <RoundButton
          icon={call.muted ? 'mic' : 'mic_off'}
          label={call.muted ? t.unmute : t.mute}
          onPress={call.toggleMute}
        />
        <RoundButton icon="keyboard" label={t.type} onPress={() => setTyping(!typing)} />
        <RoundButton icon="call_end" label={t.endTalk} size={76} background={RED} color="#FFFFFF" onPress={call.hangUp} />
      </View>
    </>
  );

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: page }]}>
      <KeyboardAvoidingView behavior="padding" style={styles.root}>
        <View style={styles.top}>
          {phase === 'setup' ? (
            <RoundButton
              icon="arrow_back"
              label={t.back}
              hideLabel
              size={52}
              onPress={() => (entering ? setEntering(false) : router.back())}
            />
          ) : (
            <View style={styles.topSpace}>{call.connectedAt !== null && <Timer since={call.connectedAt} />}</View>
          )}
          <LanguagePair />
          <View style={styles.topSpace} />
        </View>
        {inCall ? (
          talking
        ) : (
          <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
            {phase === 'setup' ? setup : waiting}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8 },
  topSpace: { width: 60 },
  timer: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 20 },
  people: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  person: { width: 84, height: 84 },
  phone: { width: 38, height: 66, marginBottom: 8 },
  big: { fontSize: 24, lineHeight: 36, fontWeight: '700', textAlign: 'center' },
  small: { fontSize: 17, lineHeight: 26, textAlign: 'center' },
  languages: { flexDirection: 'row', alignSelf: 'stretch', gap: 12 },
  language: { flex: 1, minHeight: 76, borderRadius: 22, borderWidth: 4, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 6 },
  languageText: { fontSize: 18, lineHeight: 26, fontWeight: '700' },
  flag: { width: 38, height: 26, borderRadius: 5 },
  tiles: { flexDirection: 'row', gap: 6 },
  tile: { width: 42, height: 56, borderRadius: 12, backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center' },
  tileEmpty: { opacity: 0.35 },
  tileText: { color: '#FFFFFF', fontSize: 28, fontWeight: '700' },
  input: { minHeight: 56, borderRadius: 18, paddingHorizontal: 16, fontSize: 20 },
  codeInput: { alignSelf: 'stretch', textAlign: 'center' },
  boxes: { flexGrow: 1, gap: 10, paddingHorizontal: 14, paddingBottom: 10 },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingBottom: 8 },
  typeInput: { flex: 1, minWidth: 0 },
  controls: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', paddingHorizontal: 14, paddingTop: 4, paddingBottom: 12 },
});
