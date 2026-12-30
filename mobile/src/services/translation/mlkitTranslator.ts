import type { LanguageCode, TranslationResult, Translator } from '@/types/pipeline';

import nativeTools from '../../../modules/dualtalk-native';

/** Google ML Kit, running on the phone. */
export const mlkitTranslator: Translator = {
  id: 'mlkit-translate-17.0.3',

  async isPairAvailable(source, target) {
    const ready = await Promise.all([source, target].map((l) => nativeTools.isLanguageReady(l)));
    return ready.every(Boolean);
  },

  async translate(text, source, target): Promise<TranslationResult> {
    try {
      return { text: await nativeTools.translate(text, source, target), source, target };
    } catch (e) {
      console.warn('Translation failed', e);
      throw new Error('translate-failed');
    }
  },
};

const DOWNLOAD_LIMIT_MS = 4 * 60_000;

/** ML Kit waits silently when there is no internet, so the wait has a limit. */
export async function downloadTranslation(languages: LanguageCode[]): Promise<void> {
  for (const language of languages) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tooLong = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('network')), DOWNLOAD_LIMIT_MS);
    });
    await Promise.race([nativeTools.downloadLanguage(language), tooLong]).finally(() => clearTimeout(timer));
  }
}
