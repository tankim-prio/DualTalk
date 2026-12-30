import { requestRecordingPermissionsAsync, useAudioStream } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { listenWithPhone, phoneAsrAvailable, type PhoneListening } from '@/services/asr/phoneAsr';
import { WhisperAsr } from '@/services/asr/whisperAsr';
import { joinPcm, loudness, padTo, resample, toMono } from '@/services/audio/pcm';
import type { EngineChoice, VoiceTestResult } from '@/services/feasibility/voiceTestReport';
import { installedSpeech, installSpeech } from '@/services/models/modelInstaller';
import { WHISPER_MODELS } from '@/services/models/whisperModels';
import { downloadTranslation, mlkitTranslator } from '@/services/translation/mlkitTranslator';
import { SystemTts } from '@/services/tts/systemTts';
import type { LanguageCode } from '@/types/pipeline';

export type Step = 'idle' | 'starting' | 'listening' | 'recognizing' | 'translating' | 'speaking';

const SAMPLE_RATE = 16000;
const MAX_RECORDING_MS = 15000;
const SILENCE = 0.002;
const other = (l: LanguageCode): LanguageCode => (l === 'bn' ? 'en' : 'bn');
const codeOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Runs one sentence at a time: microphone → text → translation → voice, with real timings. */
export function useVoiceTest() {
  const [engine, setEngineState] = useState<EngineChoice>('base');
  const [step, setStep] = useState<Step>('idle');
  const [speaker, setSpeaker] = useState<LanguageCode>('bn');
  const [heard, setHeard] = useState('');
  const [translated, setTranslated] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<VoiceTestResult[]>([]);
  const [translationReady, setTranslationReady] = useState(false);
  const [voices, setVoices] = useState<Record<LanguageCode, boolean>>({ bn: false, en: false });
  const [modelReady, setModelReady] = useState(() => installedSpeech('base') !== null);
  /** 0..1 for the speech model; 'busy' for Google's language pack, which reports no progress. */
  const [download, setDownload] = useState<number | 'busy' | null>(null);

  const [tts] = useState(() => new SystemTts());
  const whisper = useRef<{ size: EngineChoice; asr: WhisperAsr } | null>(null);
  const phone = useRef<PhoneListening | null>(null);
  const chunks = useRef<Int16Array[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stepRef = useRef<Step>('idle');
  const micOn = useRef(false);
  /** Increases on every cancel, so late answers from an old run are ignored. */
  const run = useRef(0);

  const { stream } = useAudioStream({
    sampleRate: SAMPLE_RATE,
    channels: 1,
    encoding: 'int16',
    onBuffer: (buffer) => {
      if (stepRef.current !== 'listening') return;
      const mono = toMono(new Int16Array(buffer.data), buffer.channels);
      chunks.current.push(resample(mono, buffer.sampleRate, SAMPLE_RATE));
    },
  });

  const go = useCallback((next: Step) => {
    stepRef.current = next;
    setStep(next);
  }, []);

  const releaseMic = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!micOn.current) return;
    micOn.current = false;
    try {
      stream.stop();
    } catch {
      // Leaving the screen already released the stream, which also closes the microphone.
    }
  }, [stream]);

  const cancel = useCallback(() => {
    run.current += 1;
    releaseMic();
    phone.current?.abort();
    phone.current = null;
    void tts.stop();
    chunks.current = [];
    go('idle');
  }, [go, releaseMic, tts]);

  const refresh = useCallback(async () => {
    try {
      setTranslationReady(await mlkitTranslator.isPairAvailable('bn', 'en'));
      setVoices({ bn: await tts.hasVoice('bn'), en: await tts.hasVoice('en') });
    } catch (e) {
      setError(codeOf(e));
    }
  }, [tts]);

  useEffect(() => {
    // Also runs on return from the phone's settings, where a voice may have been added.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
      // The permission dialog also makes the app inactive for a moment.
      else if (state === 'background' && stepRef.current !== 'starting') cancel();
    });
    const first = setTimeout(() => void refresh(), 0);
    return () => {
      clearTimeout(first);
      subscription.remove();
    };
  }, [cancel, refresh]);

  useEffect(
    () => () => {
      cancel();
      void whisper.current?.asr.release();
      whisper.current = null;
    },
    [cancel],
  );

  const setEngine = (next: EngineChoice) => {
    if (stepRef.current !== 'idle' || download !== null) return;
    setError(null);
    setEngineState(next);
    setModelReady(next === 'phone' ? phoneAsrAvailable() : installedSpeech(next) !== null);
  };

  const getSpeechModel = async () => {
    if (engine === 'phone' || download !== null) return;
    setError(null);
    setDownload(0);
    try {
      await installSpeech(engine, setDownload);
      setModelReady(true);
    } catch (e) {
      setError(codeOf(e));
    } finally {
      setDownload(null);
    }
  };

  const getTranslation = async () => {
    if (download !== null) return;
    setError(null);
    setDownload('busy');
    try {
      await downloadTranslation(['bn', 'en']);
      await refresh();
    } catch (e) {
      setError(codeOf(e));
    } finally {
      setDownload(null);
    }
  };

  /** Translates and speaks one finished sentence. */
  const finish = async (
    id: number,
    source: LanguageCode,
    text: string,
    speechEndedAt: number | null,
    heardAt: number,
  ) => {
    setHeard(text);
    go('translating');
    const target = other(source);
    const translation = await mlkitTranslator.translate(text, source, target);
    if (run.current !== id) return;
    const translatedAt = Date.now();
    setTranslated(translation.text);

    let voiceAt: number | null = null;
    let voiceError: string | null = null;
    go('speaking');
    try {
      await tts.speak(translation.text, target, {
        onStart: () => {
          voiceAt = Date.now();
        },
      });
    } catch (e) {
      voiceError = codeOf(e);
    }
    if (run.current !== id) return;
    setResults((list) => [
      ...list,
      {
        id,
        engine,
        source,
        heard: text,
        translated: translation.text,
        asrMs: speechEndedAt === null ? null : heardAt - speechEndedAt,
        translateMs: translatedAt - heardAt,
        totalMs: speechEndedAt === null || voiceAt === null ? null : voiceAt - speechEndedAt,
        spoken: voiceAt !== null,
      },
    ]);
    setError(voiceError);
    go('idle');
  };

  const fail = (id: number, e: unknown) => {
    if (run.current !== id) return;
    cancel();
    setError(codeOf(e));
  };

  const stopWhisperRecording = async (id: number, source: LanguageCode) => {
    if (run.current !== id || stepRef.current !== 'listening') return;
    const stoppedAt = Date.now();
    go('recognizing');
    releaseMic();
    const audio = joinPcm(chunks.current);
    chunks.current = [];
    try {
      if (loudness(audio) < SILENCE) throw new Error('no-speech');
      const segment = await whisper.current!.asr.transcribe(padTo(audio, SAMPLE_RATE * 1.2), {
        languageHint: source,
        allowed: ['bn', 'en'],
      });
      if (run.current !== id) return;
      if (!segment.text) throw new Error('no-speech');
      await finish(id, source, segment.text, stoppedAt, Date.now());
    } catch (e) {
      fail(id, e);
    }
  };

  const start = async (source: LanguageCode) => {
    if (stepRef.current !== 'idle') return;
    const id = ++run.current;
    setSpeaker(source);
    setHeard('');
    setTranslated('');
    setError(null);
    go('starting');
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (run.current !== id) return;
      if (!granted) throw new Error('not-allowed');

      if (engine === 'phone') {
        const listening = listenWithPhone(source, setHeard);
        phone.current = listening;
        go('listening');
        const { text, speechEndedAt } = await listening.result;
        if (run.current !== id) return;
        phone.current = null;
        await finish(id, source, text, speechEndedAt, Date.now());
        return;
      }

      if (whisper.current?.size !== engine) {
        const files = installedSpeech(engine);
        if (!files) throw new Error('model-missing');
        await whisper.current?.asr.release();
        whisper.current = null;
        const asr = new WhisperAsr(WHISPER_MODELS[engine].id);
        await asr.load(files);
        if (run.current !== id) {
          await asr.release();
          return;
        }
        whisper.current = { size: engine, asr };
      }
      chunks.current = [];
      micOn.current = true;
      await stream.start();
      if (run.current !== id) {
        // Cancelled while the microphone was opening.
        micOn.current = true;
        releaseMic();
        return;
      }
      go('listening');
      timer.current = setTimeout(() => void stopWhisperRecording(id, source), MAX_RECORDING_MS);
    } catch (e) {
      fail(id, e);
    }
  };

  /** "I finished talking", or "stop the voice". */
  const stop = () => {
    if (stepRef.current === 'speaking') void tts.stop();
    else if (stepRef.current === 'listening') {
      if (phone.current) phone.current.stop();
      else void stopWhisperRecording(run.current, speaker);
    }
  };

  const mark = (id: number, verdict: 'good' | 'bad') =>
    setResults((list) => list.map((r) => (r.id === id ? { ...r, verdict } : r)));

  return {
    engine, setEngine, step, speaker, heard, translated, error, results, mark,
    translationReady, voices, modelReady, download, getSpeechModel, getTranslation, start, stop,
    ready: translationReady && modelReady,
  };
}
