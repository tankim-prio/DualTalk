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
  /** whisper.cpp refuses a second sentence while it works on one, for example after pausing and continuing. */
  private last: Promise<unknown> = Promise.resolve();

  constructor(readonly id: string) {}

  async load(modelPath: string): Promise<void> {
    await this.release();
    this.context = await initWhisper({ filePath: modelPath, useGpu: false });
  }

  transcribe(
    audio: Int16Array,
    options: { languageHint?: LanguageCode; allowed: LanguageCode[] },
  ): Promise<TranscriptSegment> {
    const result = this.last.then(() => this.recognize(audio, options));
    this.last = result.catch(() => {});
    return result;
  }

  private async recognize(
    audio: Int16Array,
    { languageHint, allowed }: { languageHint?: LanguageCode; allowed: LanguageCode[] },
  ): Promise<TranscriptSegment> {
    if (!this.context) throw new Error('model-missing');
    // Copy: whisper.rn reads the whole underlying buffer.
    const buffer = new Int16Array(audio).buffer as ArrayBuffer;
    const context = this.context;
    const run = (language: string) => context.transcribeData(buffer, { language, maxThreads: 4 }).promise;
    const first = await run(languageHint ?? 'auto');
    let result = first.result;
    let spoken = languageHint ?? allowed.find((l) => l === first.language);
    if (!spoken) {
      // Whisper often takes Bangla for a neighbouring language such as Hindi and writes that script.
      spoken = allowed[0];
      ({ result } = await run(spoken));
    }
    return {
      text: cleanTranscript(result),
      language: spoken,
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
