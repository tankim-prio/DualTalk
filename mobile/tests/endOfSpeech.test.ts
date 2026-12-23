import { EndOfSpeech } from '@/services/audio/endOfSpeech';

const RATE = 16000;
/** A steady tone; loudness 0 to 1. */
const sound = (ms: number, loudness: number) =>
  Int16Array.from({ length: (RATE * ms) / 1000 }, (_, i) => Math.sin(i / 4) * loudness * 32767);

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
    expect(feed(new EndOfSpeech(), sound(15500, 0.2))[0]).toBeCloseTo(15000, -2);
  });

  it('finds the next sentence too', () => {
    const one = [sound(600, 0.2), sound(1100, 0.001)];
    expect(feed(new EndOfSpeech(), ...one, ...one)).toHaveLength(2);
  });
});
