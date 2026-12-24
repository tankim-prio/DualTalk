import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { deviceStrings } from '@/localization/strings';

import { Icon } from './RoundButton';
import { TEAL, usePalette } from './theme';

const PAGES = [
  { id: 'home', icon: 'home', path: '/' },
  { id: 'history', icon: 'history', path: '/history' },
  { id: 'settings', icon: 'settings', path: '/settings' },
] as const;

/** Bottom bar. Back always returns to the home page. */
export function NavBar({ current }: { current: (typeof PAGES)[number]['id'] }) {
  const t = deviceStrings();
  const palette = usePalette();
  const names = { home: t.home, history: t.history, settings: t.settings };
  const open = (page: (typeof PAGES)[number]) => {
    if (page.id === current) return;
    if (page.path === '/') router.dismissTo('/');
    else if (current === 'home') router.push(page.path);
    else router.replace(page.path);
  };
  return (
    <View style={[styles.bar, { backgroundColor: palette.card }]} accessibilityRole="tablist">
      {PAGES.map((page) => {
        const selected = page.id === current;
        return (
          <Pressable
            key={page.id}
            onPress={() => open(page)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={styles.item}>
            <View style={[styles.icon, selected && styles.selected]}>
              <Icon name={page.icon} size={26} color={selected ? '#FFFFFF' : palette.text} />
            </View>
            <Text style={[styles.name, { color: palette.text }]}>{names[page.id]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', paddingVertical: 6 },
  item: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 2 },
  icon: { paddingHorizontal: 18, paddingVertical: 3, borderRadius: 16 },
  selected: { backgroundColor: TEAL },
  name: { fontSize: 14, lineHeight: 22, fontWeight: '700', textAlign: 'center' },
});
