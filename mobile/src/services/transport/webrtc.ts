import { RTCPeerConnection } from 'react-native-webrtc';

import type { CallPeer } from './callConnection';
import type { IceServer } from './rooms';

export function createPeer(iceServers: IceServer[]): CallPeer {
  return new RTCPeerConnection({ iceServers }) as unknown as CallPeer;
}
