import * as Speech from 'expo-speech';
import { initWhisper, initWhisperVad } from 'whisper.rn/index';

import { cleanTranscript, WhisperAsr } from '@/services/asr/whisperAsr';
import { VoiceDetector } from '@/services/audio/voiceDetector';
import { SystemTts } from '@/services/tts/systemTts';

jest.mock('whisper.rn/index', () => ({ initWhisper: jest.fn(), initWhisperVad: jest.fn() }));
jest.mock('expo-speech', () => ({
  getAvailableVoicesAsync: jest.fn(async () => [{ identifier: 'bn-local', language: 'bn-BD' }]),
  speak: jest.fn(),
  stop: jest.fn(async () => {}),
}));

describe('speech recognition', () => {
  it('takes one sentence at a time, also after a failure', async () => {
    let working = 0;
    let calls = 0;
    (initWhisper as jest.Mock).mockResolvedValue({
      transcribeData: () => ({
        promise: (async () => {
          if (working > 0) throw new Error('Context is already transcribing');
          working += 1;
          await new Promise((resolve) => setTimeout(resolve, 20));
          working -= 1;
          calls += 1;
          if (calls === 1) throw new Error('first one fails');
          return { result: 'hello', language: 'en' };
        })(),
      }),
      release: async () => {},
    });
    const asr = new WhisperAsr('test');
    await asr.load({ main: 'main', bangla: 'bangla' });
    const options = { allowed: ['bn', 'en'] as ('bn' | 'en')[] };
    const audio = new Int16Array(16000);
    const results = await Promise.allSettled([1, 2, 3].map(() => asr.transcribe(audio, options)));
    expect(results.map((r) => r.status)).toEqual(['rejected', 'fulfilled', 'fulfilled']);
  });
});

describe('text from Whisper', () => {
  it('drops endless repeats, which mean that nobody spoke', () => {
    expect(cleanTranscript(' এবং এবং এবং এবং এবং এবং')).toBe('');
    expect(cleanTranscript('আমি যাব এবং এবং এবং এবং এবং এবং')).toBe('আমি যাব');
    expect(cleanTranscript('thank you. thank you. thank you. thank you. thank you.')).toBe('');
  });

  it('keeps normal repeats', () => {
    for (const said of ['না না না, যাব না', 'ধীরে ধীরে চলুন', 'no no no no', 'এবংবিধ এবং এবং']) {
      expect(cleanTranscript(said)).toBe(said);
    }
  });
});

describe('voice detection', () => {
  it('loads once and reports places in samples', async () => {
    const release = jest.fn(async () => {});
    (initWhisperVad as jest.Mock).mockResolvedValue({
      detectSpeechData: async () => [{ t0: 50, t1: 101 }],
      release,
    });
    const voice = new VoiceDetector();
    expect(await voice.find(new Int16Array(16000))).toEqual([]);
    await Promise.all([voice.load('file'), voice.load('file')]);
    expect(initWhisperVad).toHaveBeenCalledTimes(1);
    expect(await voice.find(new Int16Array(16000))).toEqual([{ from: 8000, to: 16000 }]);
    await voice.release();
    expect(release).toHaveBeenCalledTimes(1);
  });
});

describe('voice', () => {
  beforeEach(() => jest.clearAllMocks());

  it('stays silent when stopped while the voice is being prepared', async () => {
    const tts = new SystemTts();
    const speaking = tts.speak('আমি আসছি', 'bn');
    await tts.stop();
    await speaking;
    expect(Speech.speak).not.toHaveBeenCalled();
  });

  it('gives up on a voice engine that never answers', async () => {
    jest.useFakeTimers();
    const result = expect(new SystemTts().speak('আমি আসছি', 'bn')).rejects.toThrow('voice-stuck');
    await jest.advanceTimersByTimeAsync(20_000);
    await result;
    expect(Speech.stop).toHaveBeenCalled();
    jest.useRealTimers();
  });
});
