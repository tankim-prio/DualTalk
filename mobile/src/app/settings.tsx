import Constants from 'expo-constants';
import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NavBar } from '@/components/NavBar';
import { openVoiceSettings } from '@/components/Preparation';
import { Icon, type IconName } from '@/components/RoundButton';
import { TEAL, usePalette } from '@/components/theme';
import { WideButton } from '@/components/WideButton';
import { useStrings } from '@/localization/useStrings';
import { installedModel, removeModel } from '@/services/models/modelInstaller';
import { updateSettings, useSettings } from '@/services/settings';
import { APP_LANGUAGES } from '@/localization/appLanguages';

const SIZES = ['tiny', 'base', 'bangla', 'voice'] as const;

function Section(props: { icon: NonNullable<IconName>; title: string; children: ReactNode }) {
  const palette = usePalette();
  return (
    <View style={[styles.section, { backgroundColor: palette.card }]}>
      <View style={styles.heading}>
        <Icon name={props.icon} size={28} color={palette.text} />
        <Text style={[styles.headingText, { color: palette.text }]} accessibilityRole="header">
          {props.title}
        </Text>
      </View>
      {props.children}
    </View>
  );
}

function Choices<T extends string | number>(props: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const palette = usePalette();
  return (
    <View style={styles.choices} accessibilityRole="radiogroup">
      {props.options.map(({ value, label }) => {
        const selected = value === props.value;
        return (
          <Pressable
            key={value}
            onPress={() => props.onChange(value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={[styles.choice, { borderColor: selected ? TEAL : palette.muted }, selected && styles.chosen]}>
            <Text style={[styles.choiceText, { color: selected ? '#FFFFFF' : palette.text }]}>
              {`${selected ? '✓ ' : ''}${label}`}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function Settings() {
  const t = useStrings();
  const palette = usePalette();
  const settings = useSettings();
  const [hasFiles, setHasFiles] = useState(() => SIZES.some((size) => installedModel(size) !== null));
  const text = [styles.body, { color: palette.text }];

  const askRemove = () =>
    Alert.alert(t.removeFiles, t.removeFilesQuestion, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.removeFiles,
        style: 'destructive',
        onPress: () => {
          SIZES.forEach(removeModel);
          setHasFiles(false);
        },
      },
    ]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: palette.page }]}>
      <Text style={[styles.title, { color: palette.text }]} accessibilityRole="header">
        {t.settings}
      </Text>
      <ScrollView contentContainerStyle={styles.content}>
        <Section icon="language" title={t.appLanguage}>
          <Choices value={settings.appLanguage} onChange={(appLanguage) => updateSettings({ appLanguage })} options={APP_LANGUAGES} />
        </Section>
        <Section icon="volume_up" title={t.voiceSpeed}>
          <Choices
            value={settings.rate}
            onChange={(rate) => updateSettings({ rate })}
            options={[
              { value: 0.75, label: t.slow },
              { value: 1, label: t.normal },
              { value: 1.25, label: t.fast },
            ]}
          />
          <WideButton icon="settings" label={t.openVoiceSettings} onPress={openVoiceSettings} />
        </Section>
        <Section icon="bolt" title={t.fastOrExact}>
          <Choices
            value={settings.engine}
            onChange={(engine) => updateSettings({ engine })}
            options={[
              { value: 'tiny', label: t.faster },
              { value: 'base', label: t.moreExact },
            ]}
          />
          <Text style={text}>{t.engineNote}</Text>
          {hasFiles && <WideButton icon="delete" label={t.removeFiles} onPress={askRemove} />}
        </Section>
        <Section icon="history" title={t.keepHistory}>
          <View style={styles.switchRow}>
            <Text style={[text, styles.grow]}>{t.keepHistoryNote}</Text>
            <Switch
              value={settings.keepHistory}
              onValueChange={(keepHistory) => updateSettings({ keepHistory })}
              accessibilityLabel={t.keepHistory}
              trackColor={{ true: TEAL, false: palette.muted }}
            />
          </View>
        </Section>
        <Section icon="lock" title={t.privacy}>
          <Text style={text}>{t.privacyText}</Text>
        </Section>
        <Section icon="help" title={t.help}>
          <Text style={text}>{t.helpText}</Text>
          <Pressable onPress={() => router.push('/voice-test')} accessibilityRole="button" style={styles.link}>
            <Text style={[styles.body, styles.linkText, { color: palette.text }]}>{t.openVoiceTest}</Text>
          </Pressable>
        </Section>
        <Section icon="info" title={t.about}>
          <Text style={text}>{`DualTalk ${Constants.expoConfig?.version ?? ''}`}</Text>
          <Text style={text}>{t.credits}</Text>
        </Section>
      </ScrollView>
      <NavBar current="settings" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: { fontSize: 26, lineHeight: 40, fontWeight: '700', paddingHorizontal: 18, paddingTop: 12 },
  content: { padding: 14, gap: 12 },
  section: { borderRadius: 24, padding: 16, gap: 12 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headingText: { flex: 1, fontSize: 20, lineHeight: 30, fontWeight: '700' },
  body: { fontSize: 17, lineHeight: 27 },
  grow: { flex: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { flexGrow: 1, minHeight: 52, borderRadius: 18, borderWidth: 2, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  chosen: { backgroundColor: TEAL },
  choiceText: { fontSize: 17, lineHeight: 26, fontWeight: '700' },
  link: { minHeight: 48, justifyContent: 'center' },
  linkText: { textDecorationLine: 'underline' },
});
