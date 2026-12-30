import { DarkTheme, DefaultTheme, type ErrorBoundaryProps, Stack, ThemeProvider } from 'expo-router';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';

import { usePalette } from '@/components/theme';
import { WideButton } from '@/components/WideButton';
import { guessLanguage, stringsFor } from '@/localization/strings';

/** Shown instead of a blank screen or a sudden exit. Reads no settings, because those may be the cause. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const t = stringsFor(guessLanguage());
  const palette = usePalette();
  return (
    <View style={[styles.crash, { backgroundColor: palette.page }]}>
      <Text style={[styles.title, { color: palette.text }]} accessibilityRole="header">
        {t.crashTitle}
      </Text>
      <Text style={[styles.body, { color: palette.text }]}>{t.crashBody}</Text>
      <WideButton icon="replay" label={t.tryAgain} onPress={() => void retry()} />
      <Text style={[styles.detail, { color: palette.muted }]}>{error.message}</Text>
    </View>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }} />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  crash: { flex: 1, justifyContent: 'center', gap: 18, padding: 24 },
  title: { fontSize: 26, lineHeight: 38, fontWeight: '700', textAlign: 'center' },
  body: { fontSize: 18, lineHeight: 28, textAlign: 'center' },
  detail: { fontSize: 14, lineHeight: 21, textAlign: 'center' },
});
