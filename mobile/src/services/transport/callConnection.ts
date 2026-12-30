import type { LanguageCode, Transport, TransportStatus, UtteranceMessage } from '@/types/pipeline';

import { MessageSequencer, parseUtteranceMessage } from './messageSequencer';

/** The parts of WebRTC and WebSocket used here, so tests can replace them. */
export interface CallChannel {
  readyState: string;
  onopen: (() => void) | null;
  onclose: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  send(data: string): void;
}
export interface CallPeer {
  connectionState: string;
  onicecandidate: ((event: { candidate: unknown }) => void) | null;
  onconnectionstatechange: (() => void) | null;
  ondatachannel: ((event: { channel: CallChannel }) => void) | null;
  createDataChannel(label: string): CallChannel;
  createOffer(): Promise<Description>;
  createAnswer(): Promise<Description>;
  setLocalDescription(description: Description): Promise<void>;
  setRemoteDescription(description: Description): Promise<void>;
  addIceCandidate(candidate: unknown): Promise<void>;
  close(): void;
}
export interface CallSocket {
  readyState: number;
  onopen: (() => void) | null;
  onclose: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  send(data: string): void;
  close(): void;
}
interface Description {
  type: string;
  sdp: string;
}

/** other-left: hung up there; no-path: the phones never reached each other; lost: dropped and did not return; expired: nobody came in time. */
export type EndReason = 'other-left' | 'no-path' | 'lost' | 'server' | 'expired';

export interface CallOptions {
  session: string;
  /** The phone that made the room makes every offer. */
  host: boolean;
  language: LanguageCode;
  createPeer: () => CallPeer;
  openSocket: () => CallSocket;
  onStatus: (status: TransportStatus) => void;
  onLanguage: (language: LanguageCode) => void;
  onMessage: (message: UtteranceMessage) => void;
  onEnd: (reason: EndReason) => void;
}

const OPEN = 1;
const PING_MS = 25_000;
const GIVE_UP_MS = 45_000;
const MAX_SOCKET_FAILURES = 8;

function parse(data: unknown): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(String(data));
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Text between two phones. The server only introduces them; sentences travel directly and encrypted (DTLS).
 * Each new connection attempt has a number, so late signals from an older attempt are ignored.
 * A sentence is kept until the other phone confirms it, and sent again after a reconnection.
 */
export class CallConnection implements Transport {
  private socket: CallSocket | null = null;
  private peer: CallPeer | null = null;
  private channel: CallChannel | null = null;
  private attempt = 0;
  private described = false;
  private ice: { attempt: number; candidate: unknown }[] = [];

  private status: TransportStatus = 'idle';
  private everConnected = false;
  private ended = false;
  private socketOpens = 0;
  private socketFailures = 0;

  private sequence = 0;
  private outbox: UtteranceMessage[] = [];
  /** No expiry: the two phones' clocks may differ. */
  private readonly sequencer = new MessageSequencer({ staleAfterMs: Infinity });

  private giveUp: ReturnType<typeof setTimeout> | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private reopen: ReturnType<typeof setTimeout> | null = null;
  private ping: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly options: CallOptions) {}

  start(): void {
    this.setStatus('connecting');
    if (!this.options.host) this.startGiveUp();
    this.connectSocket();
  }

  send(text: string, language: LanguageCode): void {
    if (this.ended) return;
    const sequence = this.sequence++;
    const message: UtteranceMessage = {
      schema_version: 1,
      session_id: this.options.session,
      utterance_id: `${this.options.host ? 'h' : 'g'}${sequence}`,
      sequence,
      source_language: language,
      text: text.slice(0, 2000),
      is_final: true,
      timestamp: Date.now(),
    };
    this.outbox.push(message);
    this.transmit(message);
  }

  /** Hangs up and tells the other phone. */
  close(): void {
    if (this.ended) return;
    this.transmit({ type: 'bye' });
    this.signal({ type: 'bye' });
    this.shutDown();
  }

  private end(reason: EndReason): void {
    if (this.ended) return;
    this.shutDown();
    this.options.onEnd(reason);
  }

  private shutDown(): void {
    this.ended = true;
    if (this.giveUp) clearTimeout(this.giveUp);
    if (this.retry) clearTimeout(this.retry);
    if (this.reopen) clearTimeout(this.reopen);
    if (this.ping) clearInterval(this.ping);
    const { socket, peer } = this;
    this.socket = null;
    this.peer = null;
    this.channel = null;
    // A moment for the goodbye to leave the phone.
    setTimeout(() => {
      socket?.close();
      peer?.close();
    }, 300);
    this.setStatus('closed');
  }

  private setStatus(status: TransportStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.options.onStatus(status);
  }

  private startGiveUp(): void {
    this.giveUp ??= setTimeout(() => this.end(this.everConnected ? 'lost' : 'no-path'), GIVE_UP_MS);
  }

  // Introduction through the server

  private connectSocket(): void {
    const socket = this.options.openSocket();
    this.socket = socket;
    socket.onopen = () => {
      if (this.socket !== socket) return;
      this.socketFailures = 0;
      this.socketOpens += 1;
      if (this.ping) clearInterval(this.ping);
      this.ping = setInterval(() => this.signal({ type: 'ping' }), PING_MS);
      if (this.options.host && this.status !== 'connected') {
        // After a dropped line the other phone may already be waiting.
        if (this.socketOpens > 1) void this.offer();
        else this.setStatus('waiting');
      }
    };
    socket.onmessage = ({ data }) => {
      const message = parse(data);
      if (this.socket === socket && message) void this.onSignal(message);
    };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.socketFailures += 1;
      if (this.socketFailures > MAX_SOCKET_FAILURES && this.status !== 'connected') {
        this.end('server');
        return;
      }
      this.reopen = setTimeout(() => this.connectSocket(), Math.min(1000 * 2 ** (this.socketFailures - 1), 15_000));
    };
  }

  private signal(message: object): void {
    if (this.socket?.readyState === OPEN) this.socket.send(JSON.stringify(message));
  }

  private async onSignal(message: Record<string, unknown>): Promise<void> {
    const attempt = typeof message.attempt === 'number' ? message.attempt : 0;
    if (message.type === 'bye') {
      this.end('other-left');
    } else if (message.type === 'expired') {
      if (this.status === 'waiting') this.end('expired');
    } else if (message.type === 'peer-joined') {
      if (this.options.host && this.status !== 'connected') await this.offer();
    } else if (message.type === 'offer' && this.options.host) {
      // The other phone lost this attempt and asks for a new one.
      if (attempt === this.attempt) await this.offer();
    } else if (message.type === 'offer' && typeof message.sdp === 'string') {
      if (attempt > this.attempt) await this.answer(message.sdp, attempt);
    } else if (message.type === 'answer' && typeof message.sdp === 'string') {
      if (this.options.host && attempt === this.attempt && this.peer) {
        await this.describe(this.peer, { type: 'answer', sdp: message.sdp });
      }
    } else if (message.type === 'ice' && message.candidate && attempt >= this.attempt) {
      this.ice.push({ attempt, candidate: message.candidate });
      if (this.described) await this.addIce();
    }
  }

  // Direct connection

  private newPeer(attempt: number): CallPeer {
    this.peer?.close();
    if (this.status !== 'reconnecting') this.setStatus(this.everConnected ? 'reconnecting' : 'connecting');
    this.startGiveUp();
    const peer = this.options.createPeer();
    this.attempt = attempt;
    this.described = false;
    this.channel = null;
    this.peer = peer;
    peer.onicecandidate = ({ candidate }) => {
      if (candidate && this.peer === peer) this.signal({ type: 'ice', candidate, attempt });
    };
    peer.onconnectionstatechange = () => {
      if (this.peer !== peer) return;
      if (peer.connectionState === 'failed') this.failed(peer);
      else if (peer.connectionState === 'disconnected') this.interrupted();
      else if (peer.connectionState === 'connected' && this.channel?.readyState === 'open') this.connected();
    };
    return peer;
  }

  private async offer(): Promise<void> {
    const attempt = this.attempt + 1;
    const peer = this.newPeer(attempt);
    try {
      this.useChannel(peer, peer.createDataChannel('talk'));
      const description = await peer.createOffer();
      await peer.setLocalDescription(description);
      if (this.peer === peer) this.signal({ type: 'offer', sdp: description.sdp, attempt });
    } catch {
      this.failed(peer);
    }
  }

  private async answer(sdp: string, attempt: number): Promise<void> {
    const peer = this.newPeer(attempt);
    peer.ondatachannel = ({ channel }) => this.useChannel(peer, channel);
    await this.describe(peer, { type: 'offer', sdp });
    if (this.peer !== peer) return;
    try {
      const description = await peer.createAnswer();
      await peer.setLocalDescription(description);
      if (this.peer === peer) this.signal({ type: 'answer', sdp: description.sdp, attempt });
    } catch {
      this.failed(peer);
    }
  }

  private async describe(peer: CallPeer, description: Description): Promise<void> {
    try {
      await peer.setRemoteDescription(description);
      if (this.peer !== peer) return;
      this.described = true;
      await this.addIce();
    } catch {
      this.failed(peer);
    }
  }

  private async addIce(): Promise<void> {
    const { peer, attempt } = this;
    const ready = this.ice.filter((item) => item.attempt === attempt);
    this.ice = this.ice.filter((item) => item.attempt > attempt);
    for (const { candidate } of ready) {
      // One unusable address does not matter; others may work.
      await peer?.addIceCandidate(candidate).catch(() => {});
    }
  }

  private interrupted(): void {
    if (this.status === 'connected') this.setStatus('reconnecting');
    this.startGiveUp();
  }

  private failed(peer: CallPeer): void {
    if (this.peer !== peer || this.ended) return;
    this.interrupted();
    const { attempt } = this;
    if (this.retry) clearTimeout(this.retry);
    this.retry = setTimeout(() => {
      if (this.ended || this.attempt !== attempt) return;
      if (this.options.host) void this.offer();
      else this.signal({ type: 'offer', attempt });
    }, 1000);
  }

  private useChannel(peer: CallPeer, channel: CallChannel): void {
    if (this.peer !== peer) return;
    this.channel = channel;
    channel.onopen = () => {
      if (this.channel === channel) this.connected();
    };
    channel.onclose = () => {
      if (this.channel === channel) this.failed(peer);
    };
    channel.onmessage = ({ data }) => {
      if (this.channel === channel) this.onData(parse(data));
    };
    if (channel.readyState === 'open') this.connected();
  }

  private connected(): void {
    if (this.ended || this.status === 'connected') return;
    if (this.giveUp) clearTimeout(this.giveUp);
    this.giveUp = null;
    this.everConnected = true;
    this.setStatus('connected');
    this.transmit({ type: 'hello', language: this.options.language });
    this.outbox.forEach((message) => this.transmit(message));
  }

  private transmit(message: object): void {
    if (this.channel?.readyState !== 'open') return;
    try {
      this.channel.send(JSON.stringify(message));
    } catch {
      // Closing just now; unconfirmed sentences are sent again after reconnecting.
    }
  }

  private onData(message: Record<string, unknown> | null): void {
    if (!message) return;
    if (message.type === 'bye') {
      this.end('other-left');
    } else if (message.type === 'hello') {
      if (message.language === 'bn' || message.language === 'en') this.options.onLanguage(message.language);
    } else if (message.type === 'ack') {
      this.outbox = this.outbox.filter((sent) => sent.sequence !== message.sequence);
    } else {
      const sentence = parseUtteranceMessage(message);
      if (!sentence) return;
      this.transmit({ type: 'ack', sequence: sentence.sequence });
      this.sequencer.accept(sentence).forEach(this.options.onMessage);
    }
  }
}
