import * as Speech from 'expo-speech';

import type { LanguageCode, SpeechSynthesizer } from '@/types/pipeline';

const LOCALE: Record<LanguageCode, string> = { bn: 'bn-BD', en: 'en-US' };
/** Phones report either two-letter or three-letter language codes. */
const CODES: Record<LanguageCode, RegExp> = { bn: /^(bn|ben)\b/i, en: /^(en|eng)\b/i };

export function pickVoice(
  voices: Pick<Speech.Voice, 'identifier' | 'language'>[],
  language: LanguageCode,
): { identifier: string; language: string } | undefined {
  const matching = voices.filter((v) => CODES[language].test(v.language.replace('_', '-')));
  const exact = matching.find((v) => v.language.replace('_', '-') === LOCALE[language]);
  // Prefer voices stored on the phone: Google names online ones "...-network".
  const offline = matching.filter((v) => !/network/i.test(v.identifier));
  return offline.find((v) => v.language.replace('_', '-') === LOCALE[language]) ?? offline[0] ?? exact ?? matching[0];
}

async function findVoice(language: LanguageCode) {
  return pickVoice(await Speech.getAvailableVoicesAsync(), language);
}

/** The voice already installed on the phone. */
export class SystemTts implements SpeechSynthesizer {
  readonly id = 'android-system-tts';
  /** Increases on stop, so a voice that is still being prepared stays silent. */
  private stops = 0;

  async hasVoice(language: LanguageCode): Promise<boolean> {
    return (await findVoice(language)) !== undefined;
  }

  async speak(
    text: string,
    language: LanguageCode,
    options: { rate?: number; onStart?: () => void } = {},
  ): Promise<void> {
    const { stops } = this;
    const voice = await findVoice(language);
    if (stops !== this.stops) return;
    if (!voice) throw new Error('no-voice');
    let timer: ReturnType<typeof setTimeout> | undefined;
    await new Promise<void>((resolve, reject) => {
      // A voice engine that never reports back must not keep the microphone closed for good.
      timer = setTimeout(() => {
        void Speech.stop();
        reject(new Error('voice-stuck'));
      }, 10_000 + text.length * 200);
      Speech.speak(text, {
        language: LOCALE[language],
        voice: voice.identifier,
        rate: options.rate,
        onStart: options.onStart,
        onDone: () => resolve(),
        onStopped: () => resolve(),
        onError: (error) => reject(error),
      });
    }).finally(() => clearTimeout(timer));
  }

  async stop(): Promise<void> {
    this.stops += 1;
    await Speech.stop();
  }
}
