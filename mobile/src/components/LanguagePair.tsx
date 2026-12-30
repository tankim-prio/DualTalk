import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { useStrings } from '@/localization/useStrings';

import { Icon } from './RoundButton';
import { usePalette } from './theme';

export const FLAGS = {
  bn: require('@/assets/images/talk/flag-bn.png'),
  en: require('@/assets/images/talk/flag-en.png'),
};

export function LanguagePair() {
  const t = useStrings();
  const palette = usePalette();
  return (
    <View
      style={[styles.pair, { backgroundColor: palette.card }]}
      accessible
      accessibilityLabel={t.languagePair}>
      <Image source={FLAGS.bn} style={styles.flag} />
      <Icon name="sync_alt" size={22} color={palette.text} />
      <Image source={FLAGS.en} style={styles.flag} />
    </View>
  );
}

const styles = StyleSheet.create({
  pair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 26,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  flag: { width: 38, height: 26, borderRadius: 5 },
});
