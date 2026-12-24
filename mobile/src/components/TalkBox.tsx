import { Image } from 'expo-image';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { LanguageCode } from '@/types/pipeline';

import { FLAGS } from './LanguagePair';
import { Icon, type IconName } from './RoundButton';
import { usePalette } from './theme';

export const FACES = {
  bn: { quiet: require('@/assets/images/talk/me.png'), talking: require('@/assets/images/talk/me-talk.png') },
  en: { quiet: require('@/assets/images/talk/other.png'), talking: require('@/assets/images/talk/other-talk.png') },
};
/** Shape of the sound bars; the real loudness sets their height. */
const BARS = [0.3, 0.5, 0.7, 0.9, 1, 0.9, 0.7, 0.5, 0.3];

/** One side of the conversation: face, flag and the words in that language. */
export function TalkBox(props: {
  language: LanguageCode;
  label: string;
  text: string;
  icon?: NonNullable<IconName>;
  /** Filled colour while this side's words are being spoken aloud. */
  highlight?: string;
}) {
  const { language, label, text, icon, highlight } = props;
  const palette = usePalette();
  /** Small phones: both boxes must fit without scrolling. */
  const small = useWindowDimensions().height < 640;
  const color = highlight ? '#FFFFFF' : palette.text;
  return (
    <View style={[styles.box, small && styles.boxSmall, { backgroundColor: highlight ?? palette.card }]}>
      <View style={styles.top}>
        <View style={styles.face}>
          <Image source={FACES[language][highlight ? 'talking' : 'quiet']} style={styles.faceImage} />
        </View>
        <Image source={FLAGS[language]} style={styles.flag} />
        <Text style={[styles.label, { color }]}>{label}</Text>
        {icon && <Icon name={icon} size={28} color={color} />}
      </View>
      <Text style={[styles.words, small && styles.wordsSmall, { color }]} accessibilityLiveRegion="polite">
        {text || '…'}
      </Text>
    </View>
  );
}

/** What the app is doing now, between the two boxes. */
export function StatusRow({ text, icon, level }: { text: string; icon?: NonNullable<IconName>; level: number }) {
  const palette = usePalette();
  return (
    <View style={styles.status}>
      {icon ? (
        <Icon name={icon} size={28} color={palette.text} />
      ) : (
        <View style={styles.bars} accessible={false}>
          {BARS.map((shape, i) => (
            <View key={i} style={[styles.bar, { height: 6 + 30 * shape * level }]} />
          ))}
        </View>
      )}
      <Text style={[styles.statusText, { color: palette.text }]} accessibilityLiveRegion="polite">
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexGrow: 1, minHeight: 170, borderRadius: 28, padding: 16, gap: 14 },
  boxSmall: { minHeight: 120, padding: 10, gap: 6 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  face: { width: 52, height: 52, borderRadius: 26, overflow: 'hidden', backgroundColor: '#D8EAE6', alignItems: 'center', justifyContent: 'flex-end' },
  faceImage: { width: 48, height: 48 },
  flag: { width: 38, height: 26, borderRadius: 5 },
  label: { flex: 1, fontSize: 18, lineHeight: 26, fontWeight: '700' },
  words: { fontSize: 28, lineHeight: 42, fontWeight: '700' },
  wordsSmall: { fontSize: 23, lineHeight: 34 },
  status: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  statusText: { flexShrink: 1, fontSize: 18, lineHeight: 26, fontWeight: '700' },
  bars: { height: 38, flexDirection: 'row', alignItems: 'center', gap: 4 },
  bar: { width: 5, borderRadius: 3, backgroundColor: '#C98A12' },
});
