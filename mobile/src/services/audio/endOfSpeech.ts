/** 20 ms at 16 kHz. */
const WINDOW = 320;
const WINDOW_MS = 20;

export const END_OF_SPEECH = {
  /** Quiet time that means the person has finished. */
  silenceMs: 900,
  /** Shorter sounds, such as a knock, are ignored. */
  minSpeechMs: 240,
  /** Audio kept from before the first loud sound, so the first letter is not cut. */
  leadInMs: 300,
  maxMs: 15000,
};

/** The quietest moment of the last 3 s is the room itself: even fast talk has tiny gaps. */
const ROOM_WINDOWS = 150;
/** Until half a second is heard, the room is taken to be no louder than this. */
const FIRST_WINDOWS = 25;
const FIRST_ROOM = 0.02;
/** Microphones start with pure zeros, which say nothing about the room. */
const NO_SIGNAL = 0.0003;

/**
 * Finds whole sentences in 16 kHz microphone audio by loudness. It follows
 * the room's background noise, so a steady fan does not count as speech.
 */
export class EndOfSpeech {
  private rest = new Int16Array(0);
  private lead: Int16Array[] = [];
  private speech: Int16Array[] = [];
  private loudMs = 0;
  private quietMs = 0;
  /** Kept between sentences, because the room stays the same. */
  private recent: number[] = [];
  /** Loudness of the latest sound, 0 to 1, for the sound bars. */
  level = 0;

  /** Returns the audio of a finished sentence, otherwise null. */
  push(samples: Int16Array): Int16Array | null {
    const all = new Int16Array(this.rest.length + samples.length);
    all.set(this.rest);
    all.set(samples, this.rest.length);
    let at = 0;
    for (; at + WINDOW <= all.length; at += WINDOW) {
      const done = this.window(all.slice(at, at + WINDOW));
      if (done) {
        this.reset();
        return done;
      }
    }
    this.rest = all.slice(at);
    return null;
  }

  /** True while someone is in the middle of a sentence. */
  get hearing(): boolean {
    return this.loudMs > 0;
  }

  /** Hands over what was said so far, or null when that is too short. */
  flush(): Int16Array | null {
    const said = this.loudMs >= END_OF_SPEECH.minSpeechMs ? this.join() : null;
    this.reset();
    return said;
  }

  reset(): void {
    this.rest = new Int16Array(0);
    this.lead = [];
    this.speech = [];
    this.loudMs = 0;
    this.quietMs = 0;
    this.level = 0;
  }

  private window(part: Int16Array): Int16Array | null {
    let sum = 0;
    for (const s of part) sum += s * s;
    const rms = Math.sqrt(sum / part.length) / 32768;
    this.level = Math.min(1, rms * 8);
    if (rms > NO_SIGNAL) this.recent.push(rms);
    if (this.recent.length > ROOM_WINDOWS) this.recent.shift();
    const quietest = this.recent.length > 0 ? Math.min(...this.recent) : 0;
    const room = this.recent.length < FIRST_WINDOWS ? Math.min(quietest, FIRST_ROOM) : quietest;
    const loud = rms > Math.max(0.008, room * 3);

    if (this.speech.length === 0) {
      this.lead.push(part);
      if (this.lead.length > END_OF_SPEECH.leadInMs / WINDOW_MS) this.lead.shift();
      if (!loud) return null;
      this.speech = this.lead;
      this.lead = [];
    } else {
      this.speech.push(part);
    }

    if (loud) {
      this.loudMs += WINDOW_MS;
      this.quietMs = 0;
    } else {
      this.quietMs += WINDOW_MS;
    }
    const tooLong = this.speech.length * WINDOW_MS >= END_OF_SPEECH.maxMs;
    if (this.quietMs < END_OF_SPEECH.silenceMs && !tooLong) return null;
    if (this.loudMs >= END_OF_SPEECH.minSpeechMs) return this.join();
    this.speech = [];
    this.loudMs = 0;
    this.quietMs = 0;
    return null;
  }

  private join(): Int16Array {
    const out = new Int16Array(this.speech.length * WINDOW);
    this.speech.forEach((part, i) => out.set(part, i * WINDOW));
    return out;
  }
}

