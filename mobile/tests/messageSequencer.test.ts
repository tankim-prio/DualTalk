import { MessageSequencer, parseUtteranceMessage } from '@/services/transport/messageSequencer';
import type { UtteranceMessage } from '@/types/pipeline';

const NOW = 1_000_000;

function msg(sequence: number, overrides: Partial<UtteranceMessage> = {}): UtteranceMessage {
  return {
    schema_version: 1,
    session_id: 's1',
    utterance_id: `u${sequence}`,
    sequence,
    source_language: 'bn',
    text: `text ${sequence}`,
    is_final: true,
    timestamp: NOW,
    ...overrides,
  };
}

describe('MessageSequencer', () => {
  it('delivers in order even when messages arrive out of order', () => {
    const seq = new MessageSequencer();
    expect(seq.accept(msg(1), NOW)).toEqual([]);
    expect(seq.accept(msg(0), NOW).map((m) => m.sequence)).toEqual([0, 1]);
  });

  it('never delivers a duplicate twice', () => {
    const seq = new MessageSequencer();
    expect(seq.accept(msg(0), NOW)).toHaveLength(1);
    expect(seq.accept(msg(0), NOW)).toHaveLength(0);
    expect(seq.accept(msg(2), NOW)).toHaveLength(0);
    expect(seq.accept(msg(2), NOW)).toHaveLength(0);
  });

  it('ignores partial (non-final) text', () => {
    const seq = new MessageSequencer();
    expect(seq.accept(msg(0, { is_final: false }), NOW)).toEqual([]);
    expect(seq.accept(msg(0), NOW)).toHaveLength(1);
  });

  it('skips stale messages without blocking later ones', () => {
    const seq = new MessageSequencer({ staleAfterMs: 1000 });
    expect(seq.accept(msg(1), NOW)).toEqual([]);
    const ready = seq.accept(msg(0, { timestamp: NOW - 5000 }), NOW);
    expect(ready.map((m) => m.sequence)).toEqual([1]);
  });

  it('skips a gap that never fills once the queue is full', () => {
    const seq = new MessageSequencer({ maxPending: 2 });
    seq.accept(msg(1), NOW);
    seq.accept(msg(2), NOW);
    const ready = seq.accept(msg(3), NOW);
    expect(ready.map((m) => m.sequence)).toEqual([1, 2, 3]);
  });
});

describe('parseUtteranceMessage', () => {
  it('accepts a valid message', () => {
    expect(parseUtteranceMessage(msg(0))).not.toBeNull();
  });

  it.each([
    ['wrong schema', { schema_version: 2 }],
    ['unsupported language', { source_language: 'fr' }],
    ['negative sequence', { sequence: -1 }],
    ['oversized text', { text: 'x'.repeat(2001) }],
  ])('rejects %s', (_label, overrides) => {
    expect(parseUtteranceMessage({ ...msg(0), ...overrides })).toBeNull();
  });

  it('rejects non-objects', () => {
    expect(parseUtteranceMessage('hello')).toBeNull();
    expect(parseUtteranceMessage(null)).toBeNull();
  });
});
