import Constants from 'expo-constants';

/** Address of the call server; empty until one is running. */
export const SERVER_URL: string = String(Constants.expoConfig?.extra?.signalingUrl ?? '').replace(/\/+$/, '');

export interface IceServer {
  urls: string[];
  username?: string | null;
  credential?: string | null;
}

/** Permission to enter one room, for a limited time. */
export interface RoomTicket {
  room_code: string;
  peer_id: string;
  token: string;
  expires_at: number;
  ice_servers: IceServer[];
}

export const CODE_LENGTH = 6;
/** A free server sleeps when unused and may need a minute to wake up. */
const TIMEOUT_MS = 75_000;
const ERRORS: Record<number, string> = { 404: 'code-wrong', 409: 'code-used', 429: 'too-many', 503: 'server-busy' };

export function cleanCode(typed: string): string {
  return typed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
}

async function post(path: string): Promise<RoomTicket> {
  if (!SERVER_URL) throw new Error('no-server');
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(SERVER_URL + path, { method: 'POST', signal: abort.signal });
  } catch {
    throw new Error('network');
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) throw new Error(ERRORS[response.status] ?? 'server-busy');
  return (await response.json()) as RoomTicket;
}

export const createRoom = () => post('/rooms');
export const joinRoom = (code: string) => post(`/rooms/${encodeURIComponent(cleanCode(code))}/join`);

export function signalingAddress(ticket: RoomTicket): string {
  const base = SERVER_URL.replace(/^http/, 'ws');
  return `${base}/ws/rooms/${ticket.room_code}?token=${encodeURIComponent(ticket.token)}`;
}
