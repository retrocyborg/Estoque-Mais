const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withDemoCleartext(config) {
  return withAndroidManifest(config, (modConfig) => {
    const application = modConfig.modResults.manifest.application?.[0];
    if (!application) throw new Error('Android application manifest entry is missing.');

    const localHttpDemo = process.env.ESTOQUE_DEMO_HTTP === 'true'
      && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(process.env.EXPO_PUBLIC_API_BASE_URL ?? '');
    if (localHttpDemo) application.$['android:usesCleartextTraffic'] = 'true';
    else delete application.$['android:usesCleartextTraffic'];

    return modConfig;
  });
};
