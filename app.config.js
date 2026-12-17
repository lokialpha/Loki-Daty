module.exports = ({ config }) => {
  if (process.env.LOKI_ANDROID_PREVIEW !== '1') {
    return config;
  }

  return {
    ...config,
    name: 'Loki - Daty Preview',
    scheme: 'lokidaty-preview',
    android: { ...config.android, package: 'com.lokialpha.lokidaty.preview' },
    extra: { ...config.extra, seedSampleData: false },
  };
};
