/**
 * Replaceable pipeline interfaces (spec §11).
 *
 * Every AI/audio/network component sits behind one of these interfaces so a
 * model or library can be swapped after the benchmarks without
 * touching UI or business logic.
 */

export type LanguageCode = 'bn' | 'en';

export interface LanguagePair {
  mine: LanguageCode;
  other: LanguageCode;
}

/** Mono PCM frame. 16 kHz is the target sample rate for ASR. */
export interface AudioFrame {
  samples: Int16Array;
  sampleRate: number;
  /** Monotonic capture time in milliseconds. */
  timestampMs: number;
}

export interface AudioSource {
  start(onFrame: (frame: AudioFrame) => void): Promise<void>;
  /** Must release the microphone: no background recording (spec §4, §9). */
  stop(): Promise<void>;
  /** Gate frames without releasing the mic, e.g. while TTS is speaking. */
  setGated(gated: boolean): void;
  readonly isRunning: boolean;
}

export interface TranscriptSegment {
  text: string;
  language: LanguageCode;
  /** Partial text may still change and must never be sent to TTS. */
  isFinal: boolean;
  startMs: number;
  endMs: number;
}

export interface ASREngine {
  readonly id: string;
  load(modelPath: string): Promise<void>;
  transcribe(
    audio: Int16Array,
    options: { languageHint?: LanguageCode; allowed: LanguageCode[] },
  ): Promise<TranscriptSegment>;
  release(): Promise<void>;
}

export interface TranslationResult {
  text: string;
  source: LanguageCode;
  target: LanguageCode;
  /** Only set when the engine provides a calibrated score (spec §4). */
  confidence?: number;
}

export interface Translator {
  readonly id: string;
  isPairAvailable(source: LanguageCode, target: LanguageCode): Promise<boolean>;
  translate(text: string, source: LanguageCode, target: LanguageCode): Promise<TranslationResult>;
}

export interface SpeechSynthesizer {
  readonly id: string;
  hasVoice(language: LanguageCode): Promise<boolean>;
  /** Resolves when playback has finished, so the mic gate can reopen. */
  speak(text: string, language: LanguageCode, options?: { rate?: number }): Promise<void>;
  stop(): Promise<void>;
}

/** Connected-mode text message (spec §8). No raw audio by default. */
export interface UtteranceMessage {
  schema_version: 1;
  session_id: string;
  utterance_id: string;
  sequence: number;
  source_language: LanguageCode;
  text: string;
  is_final: boolean;
  /** Sender wall-clock time, ms since epoch. */
  timestamp: number;
}

export type TransportStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'closed';

export interface Transport {
  connect(roomCode: string, token: string): Promise<void>;
  send(message: UtteranceMessage): Promise<void>;
  onMessage(handler: (message: UtteranceMessage) => void): () => void;
  onStatus(handler: (status: TransportStatus) => void): () => void;
  close(): Promise<void>;
}
