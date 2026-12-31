import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { codeOf } from '@/services/errors';
import { installedSpeech, installSpeech, isInstalling, missingBytes } from '@/services/models/modelInstaller';
import { useSettings } from '@/services/settings';
import { downloadTranslation, mlkitTranslator } from '@/services/translation/mlkitTranslator';
import { SystemTts } from '@/services/tts/systemTts';
import type { LanguageCode } from '@/types/pipeline';

const tts = new SystemTts();
/** Google's two language files, roughly. */
const TRANSLATION_MB = 30;

/** What this phone still needs before a conversation, and one action that gets it all. */
export function usePreparation() {
  const { engine } = useSettings();
  /** null while checking. */
  const [ready, setReady] = useState<boolean | null>(null);
  /** What the download button will fetch. */
  const [megabytes, setMegabytes] = useState(0);
  const [voices, setVoices] = useState<Record<LanguageCode, boolean> | null>(null);
  /** 0..1 for the speech model; 'busy' for Google's language pack, which reports no progress. */
  const [download, setDownload] = useState<number | 'busy' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const translation = await mlkitTranslator.isPairAvailable('bn', 'en');
      setMegabytes(Math.ceil(missingBytes(engine) / 1e6) + (translation ? 0 : TRANSLATION_MB));
      setReady(translation && installedSpeech(engine) !== null);
      setVoices({ bn: await tts.hasVoice('bn'), en: await tts.hasVoice('en') });
    } catch (e) {
      setReady(false);
      setError(codeOf(e));
    }
  }, [engine]);

  useEffect(() => {
    // Also on return from the phone's settings, where a voice may have been added.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    const first = setTimeout(() => void refresh(), 0);
    return () => {
      clearTimeout(first);
      subscription.remove();
    };
  }, [refresh]);

  const prepare = async () => {
    if (download !== null) return;
    setError(null);
    try {
      if (!installedSpeech(engine)) {
        setDownload(0);
        await installSpeech(engine, setDownload);
      }
      setDownload('busy');
      await downloadTranslation(['bn', 'en']);
      await refresh();
    } catch (e) {
      setError(codeOf(e));
    } finally {
      setDownload(null);
    }
  };

  const prepareRef = useRef(prepare);
  useEffect(() => {
    prepareRef.current = prepare;
  });
  useEffect(() => {
    // A download started on another screen is still running: show it here as well.
    const join = setTimeout(() => {
      if (isInstalling(engine)) void prepareRef.current();
    }, 0);
    return () => clearTimeout(join);
  }, [engine]);

  return { ready, megabytes, voices, download, error, prepare };
}
