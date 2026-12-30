import {
  CallConnection,
  type CallChannel,
  type CallPeer,
  type CallSocket,
  type EndReason,
} from '@/services/transport/callConnection';
import type { TransportStatus } from '@/types/pipeline';

/** In-memory server and network joining two phones. */
class Network {
  sockets: Record<string, FakeSocket | null> = { host: null, guest: null };
  peers = new Map<string, FakePeer>();
  blocked = false;

  relay(from: string, data: string) {
    if (JSON.parse(data).type === 'ping') return;
    this.sockets[from === 'host' ? 'guest' : 'host']?.receive(data);
  }
}

class FakeSocket implements CallSocket {
  readyState = 0;
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  constructor(private net: Network, private who: string) {
    setTimeout(() => {
      this.readyState = 1;
      net.sockets[who] = this;
      net.relay(who, JSON.stringify({ type: 'peer-joined' }));
      this.onopen?.();
    }, 10);
  }
  receive(data: string) {
    setTimeout(() => this.onmessage?.({ data }), 5);
  }
  send(data: string) {
    this.net.relay(this.who, data);
  }
  close() {
    if (this.readyState === 3) return;
    this.readyState = 3;
    if (this.net.sockets[this.who] === this) this.net.sockets[this.who] = null;
    this.onclose?.();
  }
}

class FakeChannel implements CallChannel {
  readyState = 'connecting';
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  other: FakeChannel | null = null;
  losing = false;
  send(data: string) {
    if (!this.losing) setTimeout(() => this.other?.onmessage?.({ data }), 5);
  }
  open() {
    this.readyState = 'open';
    this.onopen?.();
  }
  drop() {
    if (this.readyState === 'closed') return;
    this.readyState = 'closed';
    this.onclose?.();
  }
}

let ids = 0;
class FakePeer implements CallPeer {
  connectionState = 'new';
  onicecandidate: ((event: { candidate: unknown }) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  ondatachannel: ((event: { channel: CallChannel }) => void) | null = null;
  channel = new FakeChannel();
  id = `p${++ids}`;
  constructor(private net: Network) {
    net.peers.set(this.id, this);
  }
  createDataChannel() {
    return this.channel;
  }
  async createOffer() {
    return { type: 'offer', sdp: this.id };
  }
  async createAnswer() {
    return { type: 'answer', sdp: this.id };
  }
  async setLocalDescription() {
    this.onicecandidate?.({ candidate: { from: this.id } });
  }
  async setRemoteDescription({ type, sdp }: { type: string; sdp: string }) {
    if (type !== 'answer') return;
    const other = this.net.peers.get(sdp)!;
    setTimeout(() => {
      if (this.net.blocked || this.connectionState === 'closed' || other.connectionState === 'closed') return;
      this.channel.other = other.channel;
      other.channel.other = this.channel;
      other.ondatachannel?.({ channel: other.channel });
      this.channel.open();
      other.channel.open();
    }, 20);
  }
  async addIceCandidate() {}
  close() {
    if (this.connectionState === 'closed') return;
    this.connectionState = 'closed';
    this.channel.drop();
    this.channel.other?.drop();
  }
}

function phone(net: Network, who: 'host' | 'guest') {
  const log = { status: [] as TransportStatus[], heard: [] as string[], ended: null as EndReason | null, language: '' };
  const peers: FakePeer[] = [];
  const call = new CallConnection({
    session: 'K7QH3M',
    host: who === 'host',
    language: who === 'host' ? 'bn' : 'en',
    createPeer: () => {
      peers.push(new FakePeer(net));
      return peers[peers.length - 1];
    },
    openSocket: () => new FakeSocket(net, who),
    onStatus: (s) => log.status.push(s),
    onLanguage: (l) => (log.language = l),
    onMessage: (m) => log.heard.push(m.text),
    onEnd: (r) => (log.ended = r),
  });
  return { call, log, peers };
}

async function connect() {
  const net = new Network();
  const host = phone(net, 'host');
  host.call.start();
  await jest.advanceTimersByTimeAsync(100);
  expect(host.log.status).toEqual(['connecting', 'waiting']);
  const guest = phone(net, 'guest');
  guest.call.start();
  await jest.advanceTimersByTimeAsync(200);
  return { net, host, guest };
}

describe('CallConnection', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('connects two phones, tells each the other language and carries sentences both ways', async () => {
    const { host, guest } = await connect();
    expect(host.log.status.at(-1)).toBe('connected');
    expect(guest.log.status.at(-1)).toBe('connected');
    expect([host.log.language, guest.log.language]).toEqual(['en', 'bn']);
    host.call.send('আপনি কোথায় থাকেন?', 'bn');
    guest.call.send('I live in New York.', 'en');
    await jest.advanceTimersByTimeAsync(50);
    expect(guest.log.heard).toEqual(['আপনি কোথায় থাকেন?']);
    expect(host.log.heard).toEqual(['I live in New York.']);
  });

  it('reconnects and delivers lost sentences once, in order', async () => {
    const { host, guest } = await connect();
    host.call.send('one', 'en');
    await jest.advanceTimersByTimeAsync(50);
    host.peers[0].channel.losing = true;
    host.call.send('two', 'en');
    host.peers[0].channel.drop();
    guest.peers[0].channel.drop();
    host.call.send('three', 'en');
    expect(host.log.status.at(-1)).toBe('reconnecting');
    await jest.advanceTimersByTimeAsync(5000);
    expect(host.log.status.at(-1)).toBe('connected');
    expect(guest.log.heard).toEqual(['one', 'two', 'three']);
  });

  it('recovers when only one phone notices the break and the server line dropped too', async () => {
    const { net, host, guest } = await connect();
    net.sockets.host!.close();
    guest.peers[0].channel.drop();
    await jest.advanceTimersByTimeAsync(3000);
    host.peers[0].channel.drop();
    host.call.send('still here', 'en');
    await jest.advanceTimersByTimeAsync(6000);
    expect(guest.log.heard).toEqual(['still here']);
  });

  it('ends on both phones when one hangs up', async () => {
    const { host, guest } = await connect();
    host.call.close();
    await jest.advanceTimersByTimeAsync(1000);
    expect(guest.log.ended).toBe('other-left');
    expect(host.log.ended).toBeNull();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('gives up when the networks do not let the phones reach each other', async () => {
    const net = new Network();
    net.blocked = true;
    const host = phone(net, 'host');
    host.call.start();
    await jest.advanceTimersByTimeAsync(100_000);
    expect(host.log.ended).toBeNull(); // Waiting alone is not a failure.
    const guest = phone(net, 'guest');
    guest.call.start();
    await jest.advanceTimersByTimeAsync(60_000);
    expect([host.log.ended, guest.log.ended]).toEqual(['no-path', 'no-path']);
  });

  it('stops waiting when the code has ended, but never ends a running call for that', async () => {
    const net = new Network();
    const alone = phone(net, 'host');
    alone.call.start();
    await jest.advanceTimersByTimeAsync(100);
    net.sockets.host!.receive(JSON.stringify({ type: 'expired' }));
    await jest.advanceTimersByTimeAsync(100);
    expect(alone.log.ended).toBe('expired');

    const talking = await connect();
    talking.net.sockets.host!.receive(JSON.stringify({ type: 'expired' }));
    await jest.advanceTimersByTimeAsync(100);
    expect(talking.host.log.ended).toBeNull();
  });
});
