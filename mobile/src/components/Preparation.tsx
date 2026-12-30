import { Linking, StyleSheet, Text } from 'react-native';

import type { usePreparation } from '@/hooks/usePreparation';
import { errorText } from '@/localization/strings';
import { useStrings } from '@/localization/useStrings';
import { useSettings } from '@/services/settings';

import { usePalette } from './theme';
import { WideButton } from './WideButton';

export function openVoiceSettings(): void {
  Linking.sendIntent('com.android.settings.TTS_SETTINGS').catch(() => Linking.openSettings());
}

/** Shown until the speech model and translation are on the phone. */
export function Preparation({ preparation }: { preparation: ReturnType<typeof usePreparation> }) {
  const t = useStrings();
  const palette = usePalette();
  const { engine } = useSettings();
  const { ready, download, error, prepare } = preparation;
  if (ready !== false) return null;
  return (
    <>
      <Text style={[styles.title, { color: palette.text }]}>{t.prepareTitle}</Text>
      <Text style={[styles.body, { color: palette.muted }]}>{t.prepareBody}</Text>
      <WideButton
        icon="download"
        label={engine === 'tiny' ? t.prepareButtonSmall : t.prepareButton}
        disabled={download !== null}
        onPress={() => void prepare()}
      />
      {download !== null && (
        <Text style={[styles.body, { color: palette.text }]} accessibilityLiveRegion="polite">
          {download === 'busy' ? t.downloading : `${t.downloading} ${Math.floor(download * 100)}%`}
        </Text>
      )}
      {error !== null && (
        <Text style={[styles.body, { color: palette.text }]} accessibilityLiveRegion="assertive">
          {`⚠️ ${errorText(t, error)}`}
        </Text>
      )}
    </>
  );
}

/** Tells how to add a voice when the phone lacks one. */
export function MissingVoice({ preparation }: { preparation: ReturnType<typeof usePreparation> }) {
  const t = useStrings();
  const palette = usePalette();
  const { voices } = preparation;
  if (!voices || (voices.bn && voices.en)) return null;
  return (
    <>
      <Text style={[styles.body, { color: palette.text }]}>{`🔇 ${t.voiceHelp}`}</Text>
      <WideButton icon="settings" label={t.openVoiceSettings} onPress={openVoiceSettings} />
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, lineHeight: 38, fontWeight: '700', textAlign: 'center' },
  body: { fontSize: 17, lineHeight: 26, textAlign: 'center' },
});
