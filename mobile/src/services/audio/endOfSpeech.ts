const RATE = 16000;
const perMs = RATE / 1000;

export const END_OF_SPEECH = {
  /** Quiet time that means the person has finished. */
  silenceMs: 1200,
  /** Sound kept around the voice, so the first and last letters are not cut. */
  marginMs: 300,
  maxMs: 15000,
  /** How often the sound is checked for a voice. */
  checkMs: 300,
  /** How much of the latest sound each check looks at. */
  windowMs: 2500,
};

/** Half a second is looked at twice, so a voice at the edge of a check is found whole. */
const OVERLAP = RATE / 2;

/** Where a human voice was found, in samples from the start of the given audio. */
export interface VoicePart {
  from: number;
  to: number;
}
export interface SentenceListener {
  onSentence: (audio: Int16Array) => void;
  onError: (error: unknown) => void;
}
export type FindVoice = (audio: Int16Array) => Promise<VoicePart[]>;

/**
 * Cuts 16 kHz microphone audio into sentences. A small model decides what is a human voice,
 * so claps, horns, fans and traffic neither start a sentence nor keep one open.
 */
export class EndOfSpeech {
  private chunks: Int16Array[] = [];
  /** Position of the first kept sample and of the end, counted since the last reset. */
  private first = 0;
  private end = 0;
  private checkedTo = 0;
  private startedAt: number | null = null;
  private voiceUntil = 0;
  private checking = false;
  /** Increases on reset, so a check that is still running is ignored. */
  private generation = 0;
  /** Loudness of the latest sound, 0 to 1, for the sound bars. */
  level = 0;

  private listener: SentenceListener | null = null;

  constructor(private readonly findVoice: FindVoice) {}

  /** Replaces the earlier listener. */
  listen(listener: SentenceListener): void {
    this.listener = listener;
  }

  push(samples: Int16Array): void {
    if (samples.length === 0) return;
    let sum = 0;
    for (const s of samples) sum += s * s;
    this.level = Math.min(1, (Math.sqrt(sum / samples.length) / 32768) * 8);
    this.chunks.push(samples);
    this.end += samples.length;
    if (!this.checking) void this.check();
  }

  /** True while someone is in the middle of a sentence. */
  get hearing(): boolean {
    return this.startedAt !== null;
  }

  /** Hands over what was said so far, or null when nobody spoke. */
  flush(): Int16Array | null {
    const said = this.startedAt === null ? null : this.slice(this.startedAt, this.end);
    this.reset();
    return said;
  }

  reset(): void {
    this.generation += 1;
    this.chunks = [];
    this.first = 0;
    this.end = 0;
    this.checkedTo = 0;
    this.startedAt = null;
    this.voiceUntil = 0;
    this.level = 0;
  }

  private async check(): Promise<void> {
    this.checking = true;
    try {
      while (this.end - this.checkedTo >= END_OF_SPEECH.checkMs * perMs) {
        const { generation } = this;
        const now = this.end;
        // A busy phone may check late; then the look back is longer, so nothing is skipped.
        const since = Math.min(now - END_OF_SPEECH.windowMs * perMs, this.checkedTo - OVERLAP);
        const from = Math.max(this.first, since);
        this.checkedTo = now;
        const parts = await this.findVoice(this.slice(from, now));
        if (generation === this.generation) this.update(parts, from, now);
      }
    } catch (e) {
      this.reset();
      this.listener?.onError(e);
    } finally {
      this.checking = false;
    }
  }

  private update(parts: VoicePart[], from: number, now: number): void {
    const margin = END_OF_SPEECH.marginMs * perMs;
    if (parts.length > 0) {
      this.startedAt ??= Math.max(this.first, from + parts[0].from - margin);
      this.voiceUntil = Math.max(this.voiceUntil, from + parts[parts.length - 1].to);
    }
    if (this.startedAt === null) {
      this.forget(now - END_OF_SPEECH.windowMs * perMs - margin);
      return;
    }
    const finished = now - this.voiceUntil >= END_OF_SPEECH.silenceMs * perMs;
    if (!finished && now - this.startedAt < END_OF_SPEECH.maxMs * perMs) return;
    const sentence = this.slice(this.startedAt, Math.min(now, this.voiceUntil + margin));
    this.startedAt = null;
    this.forget(now);
    this.listener?.onSentence(sentence);
  }

  /** Drops whole chunks before this position; the rest of a chunk is cut off. */
  private forget(position: number): void {
    while (this.chunks.length > 0 && this.first < position) {
      const [chunk] = this.chunks;
      const drop = Math.min(chunk.length, position - this.first);
      if (drop === chunk.length) this.chunks.shift();
      else this.chunks[0] = chunk.slice(drop);
      this.first += drop;
    }
  }

  private slice(from: number, to: number): Int16Array {
    const out = new Int16Array(to - from);
    let at = this.first;
    for (const chunk of this.chunks) {
      const start = Math.max(from, at);
      const stop = Math.min(to, at + chunk.length);
      if (stop > start) out.set(chunk.subarray(start - at, stop - at), start - from);
      at += chunk.length;
    }
    return out;
  }
}
