import { cleanIceServers } from '@/services/transport/webrtc';

jest.mock('react-native-webrtc', () => ({ RTCPeerConnection: jest.fn() }));

describe('connection helpers for a call', () => {
  it('leaves out empty logins, which would close the app on Android', () => {
    const [stun] = cleanIceServers([{ urls: ['stun:a'], username: null, credential: null }]);
    expect(Object.keys(stun)).toEqual(['urls']);
  });

  it('keeps a complete login', () => {
    const turn = { urls: ['turn:a'], username: 'u', credential: 'c' };
    expect(cleanIceServers([turn])).toEqual([turn]);
  });
});
