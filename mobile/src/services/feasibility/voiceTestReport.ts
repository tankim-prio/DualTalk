import type { LanguageCode } from '@/types/pipeline';

export type EngineChoice = 'base' | 'tiny' | 'phone';

/** One spoken sentence and what the phone made of it. Times are real measurements. */
export interface VoiceTestResult {
  id: number;
  engine: EngineChoice;
  source: LanguageCode;
  heard: string;
  translated: string;
  /** End of speech → text. Null when the phone did not report the end of speech. */
  asrMs: number | null;
  translateMs: number;
  /** End of speech → voice starts. Null when unknown or when there is no voice. */
  totalMs: number | null;
  spoken: boolean;
  /** The tester's own judgement. */
  verdict?: 'good' | 'bad';
}

export function seconds(ms: number | null): string {
  return ms === null ? '?' : (ms / 1000).toFixed(1);
}

/** Plain text the tester can choose to share. Contains no audio. */
export function formatReport(
  results: VoiceTestResult[],
  device: { model: string; android: string; date: string },
): string {
  const lines = results.map((r, i) =>
    [
      `${i + 1}. [${r.engine}] ${r.source} | verdict: ${r.verdict ?? 'not marked'} | voice: ${r.spoken ? 'yes' : 'no'}`,
      `   heard: ${r.heard}`,
      `   translated: ${r.translated}`,
      `   speech-to-text ${seconds(r.asrMs)} s, translation ${seconds(r.translateMs)} s, until voice ${seconds(r.totalMs)} s`,
    ].join('\n'),
  );
  return [
    'DualTalk voice test',
    `${device.model}, Android ${device.android}, ${device.date}`,
    ...lines,
  ].join('\n');
}
