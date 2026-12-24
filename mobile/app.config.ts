import type { ConfigContext, ExpoConfig } from 'expo/config';

/** Adds the version code to app.json: 100 + GitHub run number, so every cloud APK installs as an update. */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  // The call server from app.json, or another one while testing.
  extra: { ...config.extra, signalingUrl: process.env.DUALTALK_SERVER_URL ?? config.extra?.signalingUrl ?? '' },
  android: {
    ...config.android,
    versionCode: 100 + Number(process.env.DUALTALK_BUILD_NUMBER ?? 0),
  },
});
