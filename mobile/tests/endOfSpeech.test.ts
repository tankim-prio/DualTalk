import { END_OF_SPEECH, EndOfSpeech, type FindVoice } from '@/services/audio/endOfSpeech';

const RATE = 16000;
const sound = (ms: number, loudness: number) =>
  Int16Array.from({ length: (RATE * ms) / 1000 }, (_, i) => Math.sin(i / 4) * loudness * 32767);
const VOICE = 0.3;
const NOISE = 0.05;

/** Stands in for the real model: only the loudness of VOICE counts as a voice. */
const findVoice: FindVoice = async (audio) => {
  const parts: { from: number; to: number }[] = [];
  for (let i = 0; i < audio.length; i += 160) {
    if (Math.max(...audio.subarray(i, i + 160)) < 0.2 * 32767) continue;
    const last = parts[parts.length - 1];
    if (last && i - last.to < 1600) last.to = i + 160;
    else parts.push({ from: i, to: i + 160 });
  }
  return parts;
};

function setUp(find = findVoice) {
  const found: number[] = [];
  const errors: unknown[] = [];
  const detector = new EndOfSpeech(find);
  detector.listen({
    onSentence: (audio) => found.push((audio.length / RATE) * 1000),
    onError: (e) => errors.push(e),
  });
  /** Feeds audio in odd-sized pieces, as a phone does. */
  const feed = async (...parts: Int16Array[]) => {
    for (const part of parts) {
      for (let i = 0; i < part.length; i += 1001) {
        detector.push(part.slice(i, i + 1001));
        await new Promise<void>((resolve) => setImmediate(resolve));
      }
    }
  };
  return { detector, feed, found, errors };
}

describe('end of speech', () => {
  it('returns one sentence after a pause, with a little sound around it', async () => {
    const { feed, found } = setUp();
    await feed(sound(4000, NOISE), sound(1500, VOICE), sound(2000, NOISE));
    expect(found).toHaveLength(1);
    expect(Math.abs(found[0] - (1500 + 2 * END_OF_SPEECH.marginMs))).toBeLessThan(40);
  });

  it('does not split at a pause for breath', async () => {
    const { feed, found } = setUp();
    await feed(sound(800, VOICE), sound(850, NOISE), sound(800, VOICE), sound(2000, NOISE));
    expect(found).toHaveLength(1);
    expect(found[0]).toBeGreaterThan(2450);
  });

  it('never starts for noise, however loud it changes', async () => {
    const { detector, feed, found } = setUp();
    await feed(sound(2000, 0.001), sound(3000, 0.15), sound(3000, 0.02), sound(3000, 0.15));
    expect(found).toEqual([]);
    expect(detector.hearing).toBe(false);
  });

  it('cuts very long speech and finds the next sentence too', async () => {
    const { feed, found } = setUp();
    await feed(sound(17000, VOICE), sound(2000, NOISE), sound(600, VOICE), sound(2000, NOISE));
    expect(found).toHaveLength(3);
    expect(Math.abs(found[0] - END_OF_SPEECH.maxMs)).toBeLessThan(400);
  });

  it('misses nothing when the phone is too busy to check often', async () => {
    const slow: FindVoice = async (audio) => {
      await new Promise((resolve) => setTimeout(resolve, 250));
      return findVoice(audio);
    };
    const { feed, found } = setUp(slow);
    // Fed far faster than real time, so each check finds seconds of new sound.
    await feed(sound(1000, NOISE), sound(1500, VOICE), sound(9000, NOISE));
    await new Promise((resolve) => setTimeout(resolve, 900));
    expect(found).toHaveLength(1);
    expect(found[0]).toBeGreaterThan(1700);
  });

  it('hands over an unfinished sentence once', async () => {
    const { detector, feed } = setUp();
    await feed(sound(600, NOISE), sound(1000, VOICE));
    expect(detector.hearing).toBe(true);
    expect((detector.flush()?.length ?? 0) / RATE).toBeCloseTo(1.3, 1);
    expect(detector.flush()).toBeNull();
  });

  it('ignores a check that ends after a reset', async () => {
    let answer = (_: { from: number; to: number }[]) => {};
    const { detector, found } = setUp(() => new Promise((resolve) => (answer = resolve)));
    detector.push(sound(400, VOICE));
    detector.reset();
    answer([{ from: 0, to: 6400 }]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(detector.hearing).toBe(false);
    expect(found).toEqual([]);
  });

  it('reports a failing model and can go on', async () => {
    let fail = true;
    const { feed, found, errors } = setUp(async (audio) => {
      if (fail) throw new Error('broken');
      return findVoice(audio);
    });
    await feed(sound(400, NOISE));
    expect(errors).toHaveLength(1);
    fail = false;
    await feed(sound(1000, VOICE), sound(2000, NOISE));
    expect(found).toHaveLength(1);
  });
});
