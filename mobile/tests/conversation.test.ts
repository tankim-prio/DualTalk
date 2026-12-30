import { useCall } from '@/hooks/useCall';
import { useLiveTalk } from '@/hooks/useLiveTalk';

import { renderHook, settle } from './renderHook';

const mockMic = {
  open: jest.fn(async () => true), close: jest.fn(), restart: jest.fn(), finishSentence: jest.fn(),
  transcribe: jest.fn(), level: 0, isHearing: jest.fn(() => false),
};
let mockOnSentence: (audio: Int16Array) => void;
let mockIsOpen: () => boolean;
jest.mock('@/hooks/useSentenceMic', () => ({
  useSentenceMic: (options: { onSentence: typeof mockOnSentence; isOpen: () => boolean }) => {
    mockOnSentence = options.onSentence;
    mockIsOpen = options.isOpen;
    return mockMic;
  },
}));
const mockSpeak = jest.fn();
const mockStop = jest.fn(async () => {});
jest.mock('@/services/tts/systemTts', () => ({ SystemTts: jest.fn(() => ({ speak: mockSpeak, stop: mockStop })) }));
jest.mock('@/services/translation/mlkitTranslator', () => ({
  mlkitTranslator: { translate: jest.fn(async (text: string, _: string, to: string) => ({ text: `${to}:${text}` })) },
}));
jest.mock('@/services/history', () => ({ saveSentence: jest.fn() }));
jest.mock('@/services/settings', () => ({ getSettings: () => ({ rate: 1, myLanguage: 'bn' }) }));
jest.mock('expo-audio', () => ({ requestRecordingPermissionsAsync: async () => ({ granted: true }) }));
jest.mock('@/services/transport/webrtc', () => ({ createPeer: jest.fn() }));
jest.mock('@/services/transport/rooms', () => ({
  createRoom: jest.fn(async () => ({ room_code: 'ABC234', ice_servers: [] })),
  joinRoom: jest.fn(async () => {
    throw new Error('code-wrong');
  }),
  signalingAddress: () => 'ws://test',
}));
const mockLine = { start: jest.fn(), send: jest.fn(), close: jest.fn() };
let mockCall: import('@/services/transport/callConnection').CallOptions;
jest.mock('@/services/transport/callConnection', () => ({
  CallConnection: jest.fn((options: typeof mockCall) => {
    mockCall = options;
    return mockLine;
  }),
}));

const AUDIO = new Int16Array(16000);
const theySay = (text: string) =>
  mockCall.onMessage({
    schema_version: 1, session_id: 's', utterance_id: 'g0', sequence: 0,
    source_language: 'en', text, is_final: true, timestamp: 0,
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockSpeak.mockResolvedValue(undefined);
  mockMic.isHearing.mockReturnValue(false);
});

describe('side by side', () => {
  it('translates, speaks and listens again, with the microphone closed in between', async () => {
    const talk = await renderHook(useLiveTalk);
    await talk.do((t) => t.start());
    expect(mockIsOpen()).toBe(true);

    let finishSpeaking = () => {};
    mockSpeak.mockReturnValue(new Promise<void>((resolve) => (finishSpeaking = resolve)));
    mockMic.transcribe.mockResolvedValue({ text: 'কেমন আছেন', language: 'bn' });
    await talk.do(() => mockOnSentence(AUDIO));
    await settle();
    expect(talk.now().current).toMatchObject({ source: 'bn', bn: 'কেমন আছেন', en: 'en:কেমন আছেন' });
    expect(mockSpeak).toHaveBeenCalledWith('en:কেমন আছেন', 'en', { rate: 1 });
    expect(mockIsOpen()).toBe(false);

    finishSpeaking();
    await settle();
    expect(talk.now().state).toBe('listening');
    expect(mockMic.restart).toHaveBeenCalled();
  });

  it('says nothing when paused while a sentence is being recognized', async () => {
    const talk = await renderHook(useLiveTalk);
    await talk.do((t) => t.start());
    let recognized = (_: unknown) => {};
    mockMic.transcribe.mockReturnValue(new Promise((resolve) => (recognized = resolve)));
    await talk.do(() => mockOnSentence(AUDIO));
    await talk.do((t) => t.pause());
    recognized({ text: 'hello', language: 'en' });
    await settle();
    expect(talk.now().state).toBe('paused');
    expect(mockSpeak).not.toHaveBeenCalled();
  });

  it('shows the problem and keeps listening after a failure', async () => {
    const talk = await renderHook(useLiveTalk);
    await talk.do((t) => t.start());
    mockMic.transcribe.mockRejectedValue(new Error('model-missing'));
    await talk.do(() => mockOnSentence(AUDIO));
    await settle();
    expect(talk.now()).toMatchObject({ state: 'listening', error: 'model-missing' });
  });

  it('closes the microphone when the screen is left', async () => {
    const talk = await renderHook(useLiveTalk);
    await talk.do((t) => t.start());
    mockMic.close.mockClear();
    await talk.unmount();
    expect(mockMic.close).toHaveBeenCalled();
    expect(mockStop).toHaveBeenCalled();
  });
});

describe('call', () => {
  const connected = async () => {
    const call = await renderHook(useCall);
    await call.do((c) => c.call());
    await settle();
    await call.do(() => mockCall.onStatus('connected'));
    return call;
  };

  it('sends what was said here', async () => {
    const call = await connected();
    expect(call.now().phase).toBe('talking');
    mockMic.transcribe.mockResolvedValue({ text: 'আমি আসছি', language: 'bn' });
    await call.do(() => mockOnSentence(AUDIO));
    await settle();
    expect(mockMic.transcribe).toHaveBeenCalledWith(AUDIO, 'bn');
    expect(mockLine.send).toHaveBeenCalledWith('আমি আসছি', 'bn');
  });

  it('speaks what the other person said, and keeps a half-said sentence from here', async () => {
    const call = await connected();
    await call.do(() => theySay('hello'));
    await settle();
    expect(mockSpeak).toHaveBeenCalledWith('bn:hello', 'bn', { rate: 1 });
    expect(mockMic.finishSentence.mock.invocationCallOrder[0]).toBeLessThan(mockSpeak.mock.invocationCallOrder[0]);
  });

  it('does not open the microphone while muted', async () => {
    const call = await connected();
    await call.do((c) => c.toggleMute());
    mockMic.open.mockClear();
    await call.do(() => mockCall.onStatus('reconnecting'));
    await call.do(() => mockCall.onStatus('connected'));
    expect(mockMic.open).not.toHaveBeenCalled();
  });

  it('ends cleanly when the other person hangs up, and stays silent afterwards', async () => {
    const call = await connected();
    await call.do(() => mockCall.onEnd('other-left'));
    await call.do(() => theySay('late'));
    await settle();
    expect(call.now()).toMatchObject({ phase: 'setup', error: 'other-left' });
    expect(mockSpeak).not.toHaveBeenCalled();
  });

  it('tells when the code is wrong', async () => {
    const call = await renderHook(useCall);
    await call.do((c) => c.join('ZZZZZZ'));
    await settle();
    expect(call.now()).toMatchObject({ phase: 'setup', error: 'code-wrong' });
  });
});
