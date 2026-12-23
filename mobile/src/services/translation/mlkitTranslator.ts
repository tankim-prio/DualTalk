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
    return { text: await nativeTools.translate(text, source, target), source, target };
  },
};

export async function downloadTranslation(languages: LanguageCode[]): Promise<void> {
  for (const language of languages) await nativeTools.downloadLanguage(language);
}
