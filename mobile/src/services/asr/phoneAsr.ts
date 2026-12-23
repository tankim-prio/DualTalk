import { ExpoSpeechRecognitionModule as Recognizer } from 'expo-speech-recognition';

import type { LanguageCode } from '@/types/pipeline';

const LOCALE: Record<LanguageCode, string> = { bn: 'bn-BD', en: 'en-US' };

export interface PhoneTranscript {
  text: string;
  /** When the person stopped talking; null if the phone did not report it. */
  speechEndedAt: number | null;
}

export interface PhoneListening {
  result: Promise<PhoneTranscript>;
  stop(): void;
  abort(): void;
}

export function phoneAsrAvailable(): boolean {
  return Recognizer.isRecognitionAvailable();
}

/**
 * The phone's own speech recognizer. It owns the microphone, so it cannot
 * take audio frames like an ASREngine. The phone may send the audio to
 * Google; the screen must say so before use.
 */
export function listenWithPhone(
  language: LanguageCode,
  onPartial: (text: string) => void,
): PhoneListening {
  let speechEndedAt: number | null = null;
  let subscriptions: { remove(): void }[] = [];

  const result = new Promise<PhoneTranscript>((resolve, reject) => {
    const finish = (settle: () => void) => {
      subscriptions.forEach((s) => s.remove());
      subscriptions = [];
      settle();
    };
    subscriptions = [
      Recognizer.addListener('speechend', () => {
        speechEndedAt = Date.now();
      }),
      Recognizer.addListener('result', (event) => {
        const text = event.results[0]?.transcript.trim() ?? '';
        if (!event.isFinal) onPartial(text);
        else if (text) finish(() => resolve({ text, speechEndedAt }));
        else finish(() => reject(new Error('no-speech')));
      }),
      Recognizer.addListener('error', (event) => finish(() => reject(new Error(event.error)))),
      // Ended without a final result.
      Recognizer.addListener('end', () => finish(() => reject(new Error('no-speech')))),
    ];
    Recognizer.start({
      lang: LOCALE[language],
      interimResults: true,
      maxAlternatives: 1,
      continuous: false,
    });
  });

  return { result, stop: () => Recognizer.stop(), abort: () => Recognizer.abort() };
}
