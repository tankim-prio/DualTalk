// The package exports only sub-paths, so the bare name does not resolve.
import { initWhisper, type WhisperContext } from 'whisper.rn/index';

import type { ASREngine, LanguageCode, TranscriptSegment } from '@/types/pipeline';

const SAMPLE_RATE = 16000;

/** The same one to four words at least five times in a row: Whisper got stuck, nobody talks like that. */
const LOOP = /(?<=^|\s)(\S+(?: \S+){0,3})(?: \1){4,}(?=\s|$)/gu;

/** Whisper writes notes such as [BLANK_AUDIO] or (music) when nobody speaks. */
export function cleanTranscript(text: string): string {
  return text
    .replace(/\[[^\]]*\]|\([^)]*\)|♪/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(LOOP, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** whisper.cpp, running fully on the phone. Expects 16 kHz mono 16-bit audio. */
export class WhisperAsr implements ASREngine {
  private context: WhisperContext | null = null;
  private bangla: WhisperContext | null = null;
  /** whisper.cpp refuses a second sentence while it works on one, for example after pausing and continuing. */
  private last: Promise<unknown> = Promise.resolve();

  constructor(readonly id: string) {}

  async load(files: { main: string; bangla: string }): Promise<void> {
    await this.release();
    try {
      this.context = await initWhisper({ filePath: files.main, useGpu: false });
      this.bangla = await initWhisper({ filePath: files.bangla, useGpu: false });
    } catch (e) {
      await this.release();
      throw e;
    }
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
    const { context, bangla } = this;
    if (!context || !bangla) throw new Error('model-missing');
    // Copy: whisper.rn reads the whole underlying buffer.
    const buffer = new Int16Array(audio).buffer as ArrayBuffer;
    // Without temperatureInc 0, an unclear sentence is tried up to six times and takes far too long.
    const run = (model: WhisperContext, language: string) =>
      model.transcribeData(buffer, { language, maxThreads: 4, temperatureInc: 0 }).promise;
    let spoken = languageHint;
    let result = '';
    if (spoken !== 'bn') {
      const first = await run(context, spoken ?? 'auto');
      result = first.result;
      // Whisper sometimes takes Bangla for a neighbouring language such as Hindi.
      spoken ??= allowed.find((l) => l === first.language) ?? allowed[0];
    }
    if (spoken === 'bn') ({ result } = await run(bangla, 'bn'));
    return {
      text: cleanTranscript(result),
      language: spoken,
      isFinal: true,
      startMs: 0,
      endMs: Math.round((audio.length / SAMPLE_RATE) * 1000),
    };
  }

  async release(): Promise<void> {
    const { context, bangla } = this;
    this.context = null;
    this.bangla = null;
    await Promise.all([context?.release(), bangla?.release()]);
  }
}
