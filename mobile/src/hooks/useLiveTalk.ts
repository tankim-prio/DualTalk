import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { saveSentence } from '@/services/history';
import { getSettings } from '@/services/settings';
import { mlkitTranslator } from '@/services/translation/mlkitTranslator';
import { SystemTts } from '@/services/tts/systemTts';
import { isMicOpen, nextTurnState, type TurnEvent, type TurnState } from '@/services/turn/turnStateMachine';
import type { LanguageCode } from '@/types/pipeline';

import { useSentenceMic } from './useSentenceMic';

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
  const [error, setError] = useState<string | null>(null);

  const [tts] = useState(() => new SystemTts());
  const stateRef = useRef<TurnState>('idle');
  /** Increases on stop and pause, so late answers from before are ignored. */
  const run = useRef(0);
  const nextId = useRef(1);

  const send = useCallback((type: TurnEvent['type']) => {
    stateRef.current = nextTurnState(stateRef.current, { type });
    setState(stateRef.current);
  }, []);

  const mic = useSentenceMic({
    isOpen: () => isMicOpen(stateRef.current),
    onSentence: (audio) => void handleSentence(audio),
  });
  const { close, restart } = mic;

  const listenAgain = (type: 'PLAYBACK_DONE' | 'NOTHING_TO_SAY' | 'ERROR') => {
    restart();
    send(type);
  };

  const speak = async (sentence: Sentence, id: number) => {
    const target = other(sentence.source);
    try {
      await tts.speak(sentence[target], target, { rate: getSettings().rate });
    } catch (e) {
      if (run.current === id) setError(codeOf(e));
    }
    if (run.current === id) listenAgain('PLAYBACK_DONE');
  };

  const handleSentence = async (audio: Int16Array) => {
    const id = run.current;
    send('SPEECH_ENDED');
    setError(null);
    try {
      const heard = await mic.transcribe(audio);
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
      saveSentence({ mode: 'live', source, bn: complete.bn, en: complete.en });
      send('TRANSLATION_READY');
      await speak(complete, id);
    } catch (e) {
      if (run.current !== id) return;
      setError(codeOf(e));
      listenAgain('ERROR');
    }
  };

  /** Ends or pauses: the microphone closes and the phone goes quiet at once. */
  const halt = useCallback(
    (type: 'STOP' | 'PAUSE') => {
      run.current += 1;
      close();
      void tts.stop();
      send(type);
    },
    [close, send, tts],
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      // No background recording.
      if (next === 'background' && stateRef.current !== 'idle') halt('PAUSE');
    });
    return () => {
      subscription.remove();
      halt('STOP');
    };
  }, [halt]);

  /** Starts, or continues after a pause. */
  const start = async () => {
    if (opening || (stateRef.current !== 'idle' && stateRef.current !== 'paused')) return;
    const id = ++run.current;
    setOpening(true);
    setError(null);
    try {
      if (await mic.open()) send(stateRef.current === 'paused' ? 'RESUME' : 'START');
    } catch (e) {
      if (run.current === id) setError(codeOf(e));
    } finally {
      setOpening(false);
    }
  };

  const replay = () => {
    if (stateRef.current !== 'listening' || !current) return;
    send('REPLAY');
    void speak(current, run.current);
  };

  const stop = () => {
    halt('STOP');
    setCurrent(null);
    setError(null);
  };

  return { state, opening, current, level: mic.level, error, start, pause: () => halt('PAUSE'), stop, replay };
}
