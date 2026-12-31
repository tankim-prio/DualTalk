import { requestRecordingPermissionsAsync, useAudioStream } from 'expo-audio';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { WhisperAsr } from '@/services/asr/whisperAsr';
import { EndOfSpeech } from '@/services/audio/endOfSpeech';
import { VoiceDetector } from '@/services/audio/voiceDetector';
import { padTo, resample, toMono } from '@/services/audio/pcm';
import { installedModel, installedSpeech } from '@/services/models/modelInstaller';
import { WHISPER_MODELS, type WhisperSize } from '@/services/models/whisperModels';
import { getSettings } from '@/services/settings';
import type { LanguageCode, TranscriptSegment } from '@/types/pipeline';

const SAMPLE_RATE = 16000;
const KEEP_AWAKE = 'conversation';
/** Ignored after the phone speaks, so the end of its own voice is not heard as a person. */
const ECHO_GUARD_MS = 400;

/** Waits while the app is out of sight, so the microphone never opens in the background. */
function untilVisible(): Promise<void> {
  if (AppState.currentState !== 'background') return Promise.resolve();
  return new Promise((resolve) => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      subscription.remove();
      resolve();
    });
  });
}

/** Microphone that hands over whole sentences, plus speech recognition for them. */
export function useSentenceMic(options: {
  /** Sound is thrown away while this is false. */
  isOpen: () => boolean;
  onSentence: (audio: Int16Array) => void;
  onError: (error: unknown) => void;
}) {
  const { isOpen, onSentence, onError } = options;
  const [level, setLevel] = useState(0);
  const whisper = useRef<{ size: WhisperSize; asr: WhisperAsr } | null>(null);
  const [voice] = useState(() => new VoiceDetector());
  const micOn = useRef(false);
  const listenAfter = useRef(0);
  const levelAt = useRef(0);
  /** Increases on close, so a microphone that is still opening closes again. */
  const session = useRef(0);

  const [detector] = useState(() => new EndOfSpeech((audio) => voice.find(audio)));
  useEffect(() => {
    detector.listen({
      onSentence: (audio) => {
        // The check may end just after the microphone was closed or the phone started to speak.
        if (!micOn.current || !isOpen()) return;
        setLevel(0);
        onSentence(audio);
      },
      onError,
    });
  });

  const { stream } = useAudioStream({
    sampleRate: SAMPLE_RATE,
    channels: 1,
    encoding: 'int16',
    onBuffer: (buffer) => {
      if (!micOn.current || !isOpen() || Date.now() < listenAfter.current) return;
      const mono = toMono(new Int16Array(buffer.data), buffer.channels);
      detector.push(resample(mono, buffer.sampleRate, SAMPLE_RATE));
      if (Date.now() - levelAt.current > 100) {
        levelAt.current = Date.now();
        setLevel(detector.level);
      }
    },
  });

  const stopStream = useCallback(() => {
    if (!micOn.current) return;
    micOn.current = false;
    try {
      stream.stop();
    } catch {
      // Leaving the screen already released the stream, which also closes the microphone.
    }
  }, [stream]);

  const close = useCallback(() => {
    session.current += 1;
    stopStream();
    detector.reset();
    setLevel(0);
    deactivateKeepAwake(KEEP_AWAKE).catch(() => {});
  }, [detector, stopStream]);

  /** Forget what was heard and listen afresh, for example after the phone has spoken. */
  const restart = useCallback(() => {
    detector.reset();
    listenAfter.current = Date.now() + ECHO_GUARD_MS;
  }, [detector]);

  /** Hands over an unfinished sentence now, so it is not lost when the phone starts speaking. */
  const finishSentence = () => {
    const said = detector.flush();
    if (said) onSentence(said);
  };

  /** Returns false when it was closed while still opening. */
  const open = async (): Promise<boolean> => {
    const id = ++session.current;
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) throw new Error('not-allowed');
    if (session.current !== id) return false;

    const size = getSettings().engine;
    if (whisper.current?.size !== size) {
      const files = installedSpeech(size);
      if (!files) throw new Error('model-missing');
      await whisper.current?.asr.release();
      whisper.current = null;
      const asr = new WhisperAsr(WHISPER_MODELS[size].id);
      await asr.load(files);
      if (session.current !== id) {
        await asr.release();
        return false;
      }
      whisper.current = { size, asr };
    }

    const voiceFile = installedModel('voice');
    if (!voiceFile) throw new Error('model-missing');
    await voice.load(voiceFile);

    await untilVisible();
    if (session.current !== id) return false;
    detector.reset();
    listenAfter.current = 0;
    micOn.current = true;
    try {
      await stream.start();
    } catch (e) {
      micOn.current = false;
      throw e;
    }
    if (session.current !== id) {
      // Closed while the microphone was opening.
      micOn.current = true;
      stopStream();
      return false;
    }
    activateKeepAwakeAsync(KEEP_AWAKE).catch(() => {});
    return true;
  };

  /** Without a language hint, Bangla or English is detected. */
  const transcribe = (audio: Int16Array, languageHint?: LanguageCode): Promise<TranscriptSegment> => {
    if (!whisper.current) return Promise.reject(new Error('model-missing'));
    return whisper.current.asr.transcribe(padTo(audio, SAMPLE_RATE * 1.2), {
      languageHint,
      allowed: ['bn', 'en'],
    });
  };

  useEffect(
    () => () => {
      close();
      void whisper.current?.asr.release();
      whisper.current = null;
      void voice.release();
    },
    [close, voice],
  );

  return { open, close, restart, finishSentence, transcribe, level, isHearing: () => detector.hearing };
}
