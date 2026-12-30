import { EndOfSpeech } from '@/services/audio/endOfSpeech';

const RATE = 16000;
/** A steady tone; loudness 0 to 1. */
const sound = (ms: number, loudness: number) =>
  Int16Array.from({ length: (RATE * ms) / 1000 }, (_, i) => Math.sin(i / 4) * loudness * 32767);

/** Speech: loud syllables with tiny gaps in which only the room is heard. */
function talk(ms: number, loudness: number, room: number): Int16Array {
  const parts = Array.from({ length: Math.ceil(ms / 260) }, () => [sound(180, loudness), sound(80, room)]).flat();
  return Int16Array.from(parts.flatMap((part) => Array.from(part)));
}

/** Feeds audio in odd-sized pieces, as a phone does, and collects the sentences. */
function feed(detector: EndOfSpeech, ...parts: Int16Array[]): number[] {
  const found: number[] = [];
  for (const part of parts) {
    for (let i = 0; i < part.length; i += 1001) {
      const sentence = detector.push(part.subarray(i, i + 1001));
      if (sentence) found.push((sentence.length / RATE) * 1000);
    }
  }
  return found;
}

describe('end of speech', () => {
  it('returns one sentence after a pause, with a short lead-in', () => {
    const found = feed(new EndOfSpeech(), sound(1000, 0.001), sound(1500, 0.2), sound(1200, 0.001));
    expect(found).toHaveLength(1);
    // 0.3 s before + 1.5 s speech + 0.9 s silence
    expect(found[0]).toBeGreaterThan(2600);
    expect(found[0]).toBeLessThan(2800);
  });

  it('does not split at a short breath', () => {
    const found = feed(new EndOfSpeech(), sound(800, 0.2), sound(500, 0.001), sound(800, 0.2), sound(1000, 0.001));
    expect(found).toHaveLength(1);
  });

  it('ignores silence and a short knock', () => {
    expect(feed(new EndOfSpeech(), sound(3000, 0.001), sound(100, 0.5), sound(2000, 0.001))).toEqual([]);
  });

  it('cuts very long speech', () => {
    expect(feed(new EndOfSpeech(), sound(1000, 0.001), talk(16000, 0.2, 0.001))[0]).toBeCloseTo(15000, -2);
  });

  it('finds the next sentence too', () => {
    const one = [sound(600, 0.2), sound(1100, 0.001)];
    expect(feed(new EndOfSpeech(), ...one, ...one)).toHaveLength(2);
  });

  it.each([0.005, 0.015, 0.03, 0.06])('works beside a steady fan of loudness %s', (fan) => {
    const start = sound(100, 0); // Microphones begin with pure zeros.
    expect(feed(new EndOfSpeech(), start, sound(30000, fan))).toEqual([]);
    const found = feed(new EndOfSpeech(), start, sound(2000, fan), talk(2080, 0.3, fan), sound(5000, fan));
    expect(found).toHaveLength(1);
    expect(found[0]).toBeGreaterThan(2900);
    expect(found[0]).toBeLessThan(3400);
  });

  it('settles down after a fan is switched on', () => {
    const found = feed(new EndOfSpeech(), sound(3000, 0.001), sound(20000, 0.04));
    expect(found.length).toBeLessThanOrEqual(1);
    expect(found[0] ?? 0).toBeLessThan(5000);
  });

  it('hands over an unfinished sentence, but not a short sound', () => {
    const detector = new EndOfSpeech();
    feed(detector, sound(600, 0.001), sound(1000, 0.2));
    expect((detector.flush()?.length ?? 0) / RATE).toBeCloseTo(1.3, 1);
    expect(detector.flush()).toBeNull();
    feed(detector, sound(100, 0.2));
    expect(detector.flush()).toBeNull();
  });
});
