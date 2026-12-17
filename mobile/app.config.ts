import type { ConfigContext, ExpoConfig } from 'expo/config';

/** Adds the version code to app.json: 100 + GitHub run number, so every cloud APK installs as an update. */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  android: {
    ...config.android,
    versionCode: 100 + Number(process.env.DUALTALK_BUILD_NUMBER ?? 0),
  },
});
