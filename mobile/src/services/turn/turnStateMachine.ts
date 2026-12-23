/**
 * Live-mode turn state machine (spec §4 "Echo/turn control").
 *
 * idle → listening → processing → speaking → listening ...
 *
 * MVP rule: the microphone is gated whenever we are not listening, so the app
 * never transcribes its own TTS output. Barge-in with AEC comes later.
 */

export type TurnState = 'idle' | 'listening' | 'processing' | 'speaking' | 'paused';

export type TurnEvent =
  | { type: 'START' }
  | { type: 'SPEECH_ENDED' }
  | { type: 'TRANSLATION_READY' }
  | { type: 'NOTHING_TO_SAY' }
  | { type: 'PLAYBACK_DONE' }
  | { type: 'REPLAY' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'STOP' }
  | { type: 'ERROR' };

const transitions: Record<TurnState, Partial<Record<TurnEvent['type'], TurnState>>> = {
  idle: { START: 'listening' },
  listening: { SPEECH_ENDED: 'processing', REPLAY: 'speaking', PAUSE: 'paused', STOP: 'idle', ERROR: 'listening' },
  processing: {
    TRANSLATION_READY: 'speaking',
    NOTHING_TO_SAY: 'listening',
    PAUSE: 'paused',
    STOP: 'idle',
    ERROR: 'listening',
  },
  speaking: { PLAYBACK_DONE: 'listening', PAUSE: 'paused', STOP: 'idle', ERROR: 'listening' },
  paused: { RESUME: 'listening', STOP: 'idle' },
};

/** Returns the next state; unknown events leave the state unchanged. */
export function nextTurnState(state: TurnState, event: TurnEvent): TurnState {
  return transitions[state][event.type] ?? state;
}

/** Mic frames reach VAD/ASR only while listening. */
export function isMicOpen(state: TurnState): boolean {
  return state === 'listening';
}

/** The mic hardware is held only during an active session. */
export function isMicHeld(state: TurnState): boolean {
  return state !== 'idle';
}
