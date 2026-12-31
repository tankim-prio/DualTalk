import { initWhisperVad, type WhisperVadContext } from 'whisper.rn/index';

import type { VoicePart } from './endOfSpeech';

/** whisper.cpp reports times in hundredths of a second; the audio has 16 000 samples per second. */
const SAMPLES_PER_UNIT = 160;

/** Silero voice detection, running fully on the phone. Expects 16 kHz mono audio. */
export class VoiceDetector {
  private context: Promise<WhisperVadContext> | null = null;

  /** Loads once, even when called again while still loading. */
  async load(filePath: string): Promise<void> {
    this.context ??= initWhisperVad({ filePath, useGpu: false, nThreads: 1 });
    try {
      await this.context;
    } catch (e) {
      this.context = null;
      throw e;
    }
  }

  async find(audio: Int16Array): Promise<VoicePart[]> {
    const context = await this.context;
    if (!context) return [];
    // Copy: whisper.rn reads the whole underlying buffer.
    const segments = await context.detectSpeechData(new Int16Array(audio).buffer as ArrayBuffer);
    return segments.map(({ t0, t1 }) => ({
      from: Math.round(t0 * SAMPLES_PER_UNIT),
      to: Math.min(audio.length, Math.round(t1 * SAMPLES_PER_UNIT)),
    }));
  }

  async release(): Promise<void> {
    const { context } = this;
    this.context = null;
    await (await context?.catch(() => null))?.release();
  }
}
