import { requestRecordingPermissionsAsync, useAudioStream } from 'expo-audio';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { WhisperAsr } from '@/services/asr/whisperAsr';
import { EndOfSpeech } from '@/services/audio/endOfSpeech';
import { padTo, resample, toMono } from '@/services/audio/pcm';
import { installedModel, installModel } from '@/services/models/modelInstaller';
import { WHISPER_MODELS } from '@/services/models/whisperModels';
import { downloadTranslation, mlkitTranslator } from '@/services/translation/mlkitTranslator';
import { SystemTts } from '@/services/tts/systemTts';
import { isMicOpen, nextTurnState, type TurnEvent, type TurnState } from '@/services/turn/turnStateMachine';
import type { LanguageCode } from '@/types/pipeline';

const SAMPLE_RATE = 16000;
const KEEP_AWAKE = 'live-talk';
/** Ignored after the phone speaks, so the end of its own voice is not heard as a person. */
const ECHO_GUARD_MS = 400;
const other = (l: LanguageCode): LanguageCode => (l === 'bn' ? 'en' : 'bn');
const codeOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export interface Sentence {
  id: number;
  source: LanguageCode;
  bn: string;
  en: string;
}

/** Hands-free conversation on one phone: listen, detect the language, translate, speak, listen again. */
export function useLiveTalk() {
  const [state, setState] = useState<TurnState>('idle');
  const [opening, setOpening] = useState(false);
  /** The sentence on screen. Its translation is empty until it is ready. */
  const [current, setCurrent] = useState<Sentence | null>(null);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  /** null while checking. */
  const [ready, setReady] = useState<boolean | null>(null);
  const [voices, setVoices] = useState<Record<LanguageCode, boolean> | null>(null);
  const [download, setDownload] = useState<number | 'busy' | null>(null);

  const [tts] = useState(() => new SystemTts());
  const [detector] = useState(() => new EndOfSpeech());
  const whisper = useRef<WhisperAsr | null>(null);
  const stateRef = useRef<TurnState>('idle');
  const micOn = useRef(false);
  const listenAfter = useRef(0);
  const levelAt = useRef(0);
  /** Increases on stop and pause, so late answers from before are ignored. */
  const run = useRef(0);
  const nextId = useRef(1);

  const send = useCallback((type: TurnEvent['type']) => {
    stateRef.current = nextTurnState(stateRef.current, { type });
    setState(stateRef.current);
  }, []);

  /** Back to listening with an empty buffer. */
  const listenAgain = useCallback(
    (type: 'PLAYBACK_DONE' | 'NOTHING_TO_SAY' | 'ERROR') => {
      detector.reset();
      listenAfter.current = Date.now() + ECHO_GUARD_MS;
      send(type);
    },
    [detector, send],
  );

  const speak = async (sentence: Sentence, id: number) => {
    const target = other(sentence.source);
    try {
      await tts.speak(sentence[target], target);
    } catch (e) {
      if (run.current === id) setError(codeOf(e));
    }
    if (run.current === id) listenAgain('PLAYBACK_DONE');
  };

  const handleSentence = async (audio: Int16Array) => {
    const id = run.current;
    send('SPEECH_ENDED');
    setLevel(0);
    setError(null);
    try {
      const heard = await whisper.current!.transcribe(padTo(audio, SAMPLE_RATE * 1.2), {
        allowed: ['bn', 'en'],
      });
      if (run.current !== id) return;
      if (!heard.text) {
        listenAgain('NOTHING_TO_SAY');
        return;
      }
      const source = heard.language;
      const sentence: Sentence = { id: nextId.current++, source, bn: '', en: '', [source]: heard.text };
      setCurrent(sentence);
      const { text } = await mlkitTranslator.translate(heard.text, source, other(source));
      if (run.current !== id) return;
      const complete = { ...sentence, [other(source)]: text };
      setCurrent(complete);
      send('TRANSLATION_READY');
      await speak(complete, id);
    } catch (e) {
      if (run.current !== id) return;
      setError(codeOf(e));
      listenAgain('ERROR');
    }
  };

  const { stream } = useAudioStream({
    sampleRate: SAMPLE_RATE,
    channels: 1,
    encoding: 'int16',
    onBuffer: (buffer) => {
      if (!isMicOpen(stateRef.current) || Date.now() < listenAfter.current) return;
      const mono = toMono(new Int16Array(buffer.data), buffer.channels);
      const sentence = detector.push(resample(mono, buffer.sampleRate, SAMPLE_RATE));
      if (sentence) {
        void handleSentence(sentence);
      } else if (Date.now() - levelAt.current > 100) {
        levelAt.current = Date.now();
        setLevel(detector.level);
      }
    },
  });

  const closeMic = useCallback(() => {
    if (!micOn.current) return;
    micOn.current = false;
    try {
      stream.stop();
    } catch {
      // Leaving the screen already released the stream, which also closes the microphone.
    }
  }, [stream]);

  /** Ends or pauses: the microphone closes and the phone goes quiet at once. */
  const halt = useCallback(
    (type: 'STOP' | 'PAUSE') => {
      run.current += 1;
      closeMic();
      detector.reset();
      void tts.stop();
      deactivateKeepAwake(KEEP_AWAKE).catch(() => {});
      setLevel(0);
      send(type);
    },
    [closeMic, detector, send, tts],
  );

  const refresh = useCallback(async () => {
    try {
      const translation = await mlkitTranslator.isPairAvailable('bn', 'en');
      setReady(translation && installedModel('base') !== null);
      setVoices({ bn: await tts.hasVoice('bn'), en: await tts.hasVoice('en') });
    } catch (e) {
      setReady(false);
      setError(codeOf(e));
    }
  }, [tts]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refresh();
      // No background recording.
      else if (next === 'background' && stateRef.current !== 'idle') halt('PAUSE');
    });
    const first = setTimeout(() => void refresh(), 0);
    return () => {
      clearTimeout(first);
      subscription.remove();
    };
  }, [halt, refresh]);

  useEffect(
    () => () => {
      halt('STOP');
      void whisper.current?.release();
      whisper.current = null;
    },
    [halt],
  );

  /** One button gets everything that is still missing. */
  const prepare = async () => {
    if (download !== null) return;
    setError(null);
    try {
      if (!installedModel('base')) {
        setDownload(0);
        await installModel('base', setDownload);
      }
      setDownload('busy');
      await downloadTranslation(['bn', 'en']);
      await refresh();
    } catch (e) {
      setError(codeOf(e));
    } finally {
      setDownload(null);
    }
  };

  /** Starts, or continues after a pause. */
  const start = async () => {
    if (opening || (stateRef.current !== 'idle' && stateRef.current !== 'paused')) return;
    const id = ++run.current;
    setOpening(true);
    setError(null);
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) throw new Error('not-allowed');
      if (!whisper.current) {
        const uri = installedModel('base');
        if (!uri) throw new Error('model-missing');
        const asr = new WhisperAsr(WHISPER_MODELS.base.id);
        await asr.load(uri);
        if (run.current !== id) {
          await asr.release();
          return;
        }
        whisper.current = asr;
      }
      if (run.current !== id) return;
      micOn.current = true;
      await stream.start();
      if (run.current !== id) {
        // Stopped while the microphone was opening.
        micOn.current = true;
        closeMic();
        return;
      }
      activateKeepAwakeAsync(KEEP_AWAKE).catch(() => {});
      detector.reset();
      listenAfter.current = 0;
      send(stateRef.current === 'paused' ? 'RESUME' : 'START');
    } catch (e) {
      closeMic();
      if (run.current === id) setError(codeOf(e));
    } finally {
      setOpening(false);
    }
  };

  const replay = () => {
    if (stateRef.current !== 'listening' || !current) return;
    detector.reset();
    send('REPLAY');
    void speak(current, run.current);
  };

  const stop = () => {
    halt('STOP');
    setCurrent(null);
    setError(null);
  };

  return {
    state, opening, current, level, error, ready, voices, download,
    prepare, start, pause: () => halt('PAUSE'), stop, replay,
  };
}
