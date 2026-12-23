import { isMicHeld, isMicOpen, nextTurnState } from '@/services/turn/turnStateMachine';

describe('turn state machine', () => {
  it('runs a full listen → process → speak → listen cycle', () => {
    let s = nextTurnState('idle', { type: 'START' });
    expect(s).toBe('listening');
    s = nextTurnState(s, { type: 'SPEECH_ENDED' });
    expect(s).toBe('processing');
    s = nextTurnState(s, { type: 'TRANSLATION_READY' });
    expect(s).toBe('speaking');
    s = nextTurnState(s, { type: 'PLAYBACK_DONE' });
    expect(s).toBe('listening');
  });

  it('gates the mic while processing and speaking (no echo loop)', () => {
    expect(isMicOpen('listening')).toBe(true);
    expect(isMicOpen('processing')).toBe(false);
    expect(isMicOpen('speaking')).toBe(false);
    expect(isMicOpen('paused')).toBe(false);
  });

  it('releases the mic on stop from any active state', () => {
    for (const state of ['listening', 'processing', 'speaking', 'paused'] as const) {
      const next = nextTurnState(state, { type: 'STOP' });
      expect(next).toBe('idle');
      expect(isMicHeld(next)).toBe(false);
    }
  });

  it('returns to listening when there is nothing to say', () => {
    expect(nextTurnState('processing', { type: 'NOTHING_TO_SAY' })).toBe('listening');
  });

  it('replays only while listening, with the mic gated', () => {
    expect(nextTurnState('listening', { type: 'REPLAY' })).toBe('speaking');
    expect(nextTurnState('processing', { type: 'REPLAY' })).toBe('processing');
    expect(nextTurnState('paused', { type: 'REPLAY' })).toBe('paused');
  });

  it('ignores events that do not apply', () => {
    expect(nextTurnState('idle', { type: 'PLAYBACK_DONE' })).toBe('idle');
    expect(nextTurnState('paused', { type: 'SPEECH_ENDED' })).toBe('paused');
  });
});
