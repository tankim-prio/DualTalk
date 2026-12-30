import { RTCPeerConnection } from 'react-native-webrtc';

import type { CallPeer } from './callConnection';
import type { IceServer } from './rooms';

/** Android's WebRTC closes the whole app on an empty user name, so only complete logins are passed on. */
export function cleanIceServers(
  servers: IceServer[],
): { urls: string[]; username?: string; credential?: string }[] {
  return servers.map(({ urls, username, credential }) =>
    username && credential ? { urls: [...urls], username, credential } : { urls: [...urls] },
  );
}

export function createPeer(iceServers: IceServer[]): CallPeer {
  return new RTCPeerConnection({ iceServers: cleanIceServers(iceServers) }) as unknown as CallPeer;
}
