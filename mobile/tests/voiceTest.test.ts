import manifest from '../../models/model-manifest.json';

import { errorText, stringsFor } from '@/localization/strings';
import { cleanTranscript, WhisperAsr } from '@/services/asr/whisperAsr';
import { joinPcm, loudness, padTo, resample, toMono } from '@/services/audio/pcm';
import { formatReport, type VoiceTestResult } from '@/services/feasibility/voiceTestReport';
import { WHISPER_MODELS } from '@/services/models/whisperModels';
import { pickVoice } from '@/services/tts/systemTts';

const mockTranscribe = jest.fn();
jest.mock('whisper.rn/index', () => ({
  initWhisper: jest.fn(async ({ filePath }) => ({
    transcribeData: (...args: unknown[]) => mockTranscribe(...args, filePath),
    release: jest.fn(),
  })),
}));

const FILES = { main: 'main', bangla: 'bangla' };
const pcm = (...values: number[]) => new Int16Array(values);

describe('microphone audio', () => {
  it('joins chunks in order', () => {
    expect([...joinPcm([pcm(1, 2), pcm(), pcm(3)])]).toEqual([1, 2, 3]);
  });

  it('mixes stereo to mono', () => {
    expect([...toMono(pcm(10, 20, -4, -6), 2)]).toEqual([15, -5]);
  });

  it('converts 48 kHz and 8 kHz to 16 kHz', () => {
    expect([...resample(pcm(3, 6, 9, 30, 30, 30), 48000)]).toEqual([6, 30]);
    expect([...resample(pcm(0, 10), 8000)]).toEqual([0, 5, 10, 10]);
  });

  it('measures silence and pads short clips', () => {
    expect(loudness(new Int16Array(100))).toBe(0);
    expect(loudness(pcm(16384, -16384))).toBeCloseTo(0.5);
    expect([...padTo(pcm(7), 3)]).toEqual([7, 0, 0]);
  });
});

describe('Whisper', () => {
  it('removes sound notes but keeps the words', () => {
    expect(cleanTranscript(' [BLANK_AUDIO] ')).toBe('');
    expect(cleanTranscript(' আমি  ভালো (music) আছি। ')).toBe('আমি ভালো আছি।');
  });

  it('gets only the spoken samples, in the chosen language', async () => {
    mockTranscribe.mockReturnValue({
      promise: Promise.resolve({ result: ' hello ', language: 'en', segments: [], isAborted: false }),
    });
    const asr = new WhisperAsr('test');
    await expect(asr.transcribe(pcm(1), { allowed: ['en'] })).rejects.toThrow('model-missing');
    await asr.load(FILES);
    const view = pcm(1, 2, 3, 4).subarray(1, 3);
    const segment = await asr.transcribe(view, { languageHint: 'en', allowed: ['bn', 'en'] });
    expect(segment).toMatchObject({ text: 'hello', language: 'en', isFinal: true });
    const [buffer, options] = mockTranscribe.mock.calls[0];
    expect([...new Int16Array(buffer)]).toEqual([2, 3]);
    expect(options.language).toBe('en');
  });

  it('sends known Bangla straight to the Bangla model', async () => {
    mockTranscribe.mockReset().mockReturnValue({ promise: Promise.resolve({ result: 'আমি', language: 'bn' }) });
    const asr = new WhisperAsr('test');
    await asr.load(FILES);
    await asr.transcribe(pcm(1), { languageHint: 'bn', allowed: ['bn', 'en'] });
    expect(mockTranscribe.mock.calls.map((c) => c[2])).toEqual(['bangla']);
  });

  it.each(['bn', 'hi'])('detects the language, and lets the Bangla model write it (guess: %s)', async (guess) => {
    const answer = (result: string, language: string) => ({
      promise: Promise.resolve({ result, language, segments: [], isAborted: false }),
    });
    const asr = new WhisperAsr('test');
    await asr.load(FILES);
    mockTranscribe.mockReset().mockReturnValueOnce(answer('hello', 'en'));
    expect(await asr.transcribe(pcm(1), { allowed: ['bn', 'en'] })).toMatchObject({ text: 'hello', language: 'en' });
    expect(mockTranscribe).toHaveBeenCalledTimes(1);

    mockTranscribe.mockReset().mockReturnValueOnce(answer('apni kemon', guess)).mockReturnValueOnce(answer('আপনি কেমন', 'bn'));
    expect(await asr.transcribe(pcm(1), { allowed: ['bn', 'en'] })).toMatchObject({ text: 'আপনি কেমন', language: 'bn' });
    expect(mockTranscribe.mock.calls.map((c) => c[1].language)).toEqual(['auto', 'bn']);
    expect(mockTranscribe.mock.calls.map((c) => c[2])).toEqual(['main', 'bangla']);
  });

  it('offers the same files as the model manifest', () => {
    for (const model of Object.values(WHISPER_MODELS)) {
      expect(manifest.models.find((m) => m.id === model.id)).toMatchObject(model);
    }
  });
});

describe('phone voice', () => {
  const voices = [
    { identifier: 'en-us-x-network', language: 'en-US' },
    { identifier: 'bn-in-x-local', language: 'bn-IN' },
    { identifier: 'bn-bd-x-network', language: 'bn-BD' },
  ];

  it('prefers a voice that works offline', () => {
    expect(pickVoice(voices, 'bn')?.identifier).toBe('bn-in-x-local');
  });

  it('falls back to an online voice, and reports a missing language', () => {
    expect(pickVoice(voices, 'en')?.identifier).toBe('en-us-x-network');
    expect(pickVoice([voices[0]], 'bn')).toBeUndefined();
    expect(pickVoice([{ identifier: 'a', language: 'ben_BGD' }], 'bn')?.identifier).toBe('a');
  });
});

describe('results', () => {
  const result: VoiceTestResult = {
    id: 1, engine: 'phone', source: 'bn', heard: 'কেমন আছেন', translated: 'How are you',
    asrMs: null, translateMs: 250, totalMs: null, spoken: false,
  };

  it('shows unknown times as unknown', () => {
    const report = formatReport([result], { model: 'Mi A3', android: '11', date: '2026-12-24' });
    expect(report).toContain('Mi A3, Android 11, 2026-12-24');
    expect(report).toContain('speech-to-text ? s, translation 0.3 s, until voice ? s');
    expect(report).toContain('verdict: not marked');
  });

  it('explains known errors and keeps details of unknown ones', () => {
    const t = stringsFor('bn');
    expect(errorText(t, 'no-speech')).toBe(t.errNoSpeech);
    expect(errorText(t, 'E42')).toBe(`${t.errOther} E42`);
  });
});
