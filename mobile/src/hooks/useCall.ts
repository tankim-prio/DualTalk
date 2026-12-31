import { requestRecordingPermissionsAsync } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { saveSentence } from '@/services/history';
import { getSettings } from '@/services/settings';
import { codeOf } from '@/services/errors';
import { CallConnection } from '@/services/transport/callConnection';
import { createRoom, joinRoom, signalingAddress, type RoomTicket } from '@/services/transport/rooms';
import { createPeer } from '@/services/transport/webrtc';
import { mlkitTranslator } from '@/services/translation/mlkitTranslator';
import { SystemTts } from '@/services/tts/systemTts';
import type { LanguageCode, TransportStatus, UtteranceMessage } from '@/types/pipeline';

import { useSentenceMic } from './useSentenceMic';

export type CallPhase = 'setup' | 'opening' | 'waiting' | 'connecting' | 'talking' | 'reconnecting';

export interface CallSentence {
  mine: boolean;
  /** What was said, and what the other side reads and hears. */
  text: string;
  translation: string;
}

const PHASES: Partial<Record<TransportStatus, CallPhase>> = {
  connecting: 'connecting',
  waiting: 'waiting',
  connected: 'talking',
  reconnecting: 'reconnecting',
};
/** The voice waits this long at most for a sentence being said here to finish. */
const MAX_WAIT_MS = 8000;
const pauseFor = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Call between two phones. Each person speaks and hears their own language. */
export function useCall() {
  const [phase, setPhase] = useState<CallPhase>('setup');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<CallSentence | null>(null);
  const [theirLanguage, setTheirLanguage] = useState<LanguageCode>('en');
  const [speaking, setSpeaking] = useState(false);
  const [recognizing, setRecognizing] = useState(false);
  const [muted, setMuted] = useState(false);
  const [connectedAt, setConnectedAt] = useState<number | null>(null);

  const [tts] = useState(() => new SystemTts());
  const connection = useRef<CallConnection | null>(null);
  const speakingRef = useRef(false);
  const mutedRef = useRef(false);
  const theirs = useRef<LanguageCode>('en');
  const micWanted = useRef(false);
  /** Increases when a call ends, so late answers from it are ignored. */
  const run = useRef(0);
  /** One sentence at a time in each direction. */
  const outgoing = useRef<Promise<void>>(Promise.resolve());
  const incoming = useRef<Promise<void>>(Promise.resolve());

  const mic = useSentenceMic({
    isOpen: () => !speakingRef.current,
    onSentence: (audio) => {
      const id = run.current;
      outgoing.current = outgoing.current.then(() => say(audio, id));
    },
    onError: (e) => setError(codeOf(e)),
  });
  const { close: closeMic } = mic;

  const translate = async (text: string, from: LanguageCode, to: LanguageCode) =>
    from === to ? text : (await mlkitTranslator.translate(text, from, to)).text;

  const remember = (source: LanguageCode, target: LanguageCode, text: string, translation: string) => {
    if (source === target) return;
    saveSentence({ mode: 'call', source, bn: source === 'bn' ? text : translation, en: source === 'en' ? text : translation });
  };

  const sendText = async (text: string, id: number) => {
    const from = getSettings().myLanguage;
    const to = theirs.current;
    connection.current?.send(text, from);
    setCurrent({ mine: true, text, translation: '' });
    const translation = await translate(text, from, to);
    if (run.current !== id) return;
    setCurrent((shown) => (shown?.mine && shown.text === text ? { ...shown, translation } : shown));
    remember(from, to, text, translation);
  };

  const say = async (audio: Int16Array, id: number) => {
    if (run.current !== id) return;
    setRecognizing(true);
    try {
      const { text } = await mic.transcribe(audio, getSettings().myLanguage);
      if (run.current !== id) return;
      setError(null);
      if (text) await sendText(text, id);
    } catch (e) {
      if (run.current === id) setError(codeOf(e));
    } finally {
      setRecognizing(false);
    }
  };

  const hear = async (message: UtteranceMessage, id: number) => {
    if (run.current !== id) return;
    const mine = getSettings().myLanguage;
    try {
      const translation = await translate(message.text, message.source_language, mine);
      // Do not talk over a sentence this person is still saying.
      for (let waited = 0; mic.isHearing() && waited < MAX_WAIT_MS; waited += 200) await pauseFor(200);
      if (run.current !== id) return;
      mic.finishSentence();
      setCurrent({ mine: false, text: message.text, translation });
      remember(message.source_language, mine, message.text, translation);
      speakingRef.current = true;
      setSpeaking(true);
      await tts.speak(translation, mine, { rate: getSettings().rate });
    } catch (e) {
      if (run.current === id) setError(codeOf(e));
    } finally {
      speakingRef.current = false;
      setSpeaking(false);
      mic.restart();
    }
  };

  const openMic = async () => {
    if (micWanted.current || mutedRef.current || !connection.current) return;
    micWanted.current = true;
    try {
      await mic.open();
    } catch (e) {
      micWanted.current = false;
      setError(codeOf(e));
    }
  };
  const openMicRef = useRef(openMic);
  useEffect(() => {
    openMicRef.current = openMic;
  });

  const stopMic = useCallback(() => {
    micWanted.current = false;
    closeMic();
  }, [closeMic]);

  const finish = useCallback(
    (reason: string | null) => {
      run.current += 1;
      connection.current?.close();
      connection.current = null;
      stopMic();
      void tts.stop();
      mutedRef.current = false;
      setMuted(false);
      setCurrent(null);
      setConnectedAt(null);
      setCode('');
      setError(reason);
      setPhase('setup');
    },
    [stopMic, tts],
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      // No background recording.
      if (next === 'background') stopMic();
      else if (next === 'active') void openMicRef.current();
    });
    return () => {
      subscription.remove();
      finish(null);
    };
  }, [finish, stopMic]);

  const begin = async (host: boolean, getTicket: () => Promise<RoomTicket>) => {
    if (phase !== 'setup') return;
    const id = ++run.current;
    setError(null);
    setPhase('opening');
    try {
      // Asked before the call, because the question interrupts the app.
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) throw new Error('not-allowed');
      const ticket = await getTicket();
      if (run.current !== id) return;
      setCode(ticket.room_code);
      const language = getSettings().myLanguage;
      theirs.current = language === 'bn' ? 'en' : 'bn';
      setTheirLanguage(theirs.current);
      const live = new CallConnection({
        session: ticket.room_code,
        host,
        language,
        createPeer: () => createPeer(ticket.ice_servers),
        openSocket: () => new WebSocket(signalingAddress(ticket)) as never,
        onStatus: (status) => {
          const next = PHASES[status];
          if (run.current !== id || !next) return;
          setPhase(next);
          if (next === 'talking') {
            setConnectedAt((since) => since ?? Date.now());
            void openMicRef.current();
          }
        },
        onLanguage: (their) => {
          theirs.current = their;
          setTheirLanguage(their);
        },
        onMessage: (message) => {
          incoming.current = incoming.current.then(() => hear(message, id));
        },
        onEnd: (reason) => {
          if (run.current === id) finish(reason);
        },
      });
      connection.current = live;
      live.start();
    } catch (e) {
      if (run.current === id) finish(codeOf(e));
    }
  };

  const toggleMute = () => {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
    if (mutedRef.current) stopMic();
    else void openMic();
  };

  const type = (text: string) => {
    const id = run.current;
    if (!connection.current) return;
    sendText(text, id).catch((e) => {
      if (run.current === id) setError(codeOf(e));
    });
  };

  return {
    phase, code, error, current, theirLanguage, speaking, recognizing, muted, connectedAt,
    level: mic.level,
    call: () => void begin(true, createRoom),
    join: (typed: string) => void begin(false, () => joinRoom(typed)),
    hangUp: () => finish(null),
    toggleMute,
    type,
  };
}
