// The package exports only sub-paths, so the bare name does not resolve.
import { initWhisper, type WhisperContext } from 'whisper.rn/index';

import type { ASREngine, LanguageCode, TranscriptSegment } from '@/types/pipeline';

const SAMPLE_RATE = 16000;

/** Whisper writes notes such as [BLANK_AUDIO] or (music) when nobody speaks. */
export function cleanTranscript(text: string): string {
  return text.replace(/\[[^\]]*\]|\([^)]*\)|♪/g, ' ').replace(/\s+/g, ' ').trim();
}

/** whisper.cpp, running fully on the phone. Expects 16 kHz mono 16-bit audio. */
export class WhisperAsr implements ASREngine {
  private context: WhisperContext | null = null;

  constructor(readonly id: string) {}

  async load(modelPath: string): Promise<void> {
    await this.release();
    this.context = await initWhisper({ filePath: modelPath, useGpu: false });
  }

  async transcribe(
    audio: Int16Array,
    { languageHint, allowed }: { languageHint?: LanguageCode; allowed: LanguageCode[] },
  ): Promise<TranscriptSegment> {
    if (!this.context) throw new Error('model-missing');
    // Copy: whisper.rn reads the whole underlying buffer.
    const buffer = new Int16Array(audio).buffer as ArrayBuffer;
    const { result, language } = await this.context.transcribeData(buffer, {
      language: languageHint ?? 'auto',
      maxThreads: 4,
    }).promise;
    const detected = allowed.find((l) => l === language);
    return {
      text: cleanTranscript(result),
      language: languageHint ?? detected ?? allowed[0],
      isFinal: true,
      startMs: 0,
      endMs: Math.round((audio.length / SAMPLE_RATE) * 1000),
    };
  }

  async release(): Promise<void> {
    const context = this.context;
    this.context = null;
    await context?.release();
  }
}
