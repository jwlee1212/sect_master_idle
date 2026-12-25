import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cheongunmun.app',
  appName: '장문인 키우기',
  webDir: 'dist',
  ios: {
    contentInset: 'never',
    backgroundColor: '#15403B'
  },
  android: {
    backgroundColor: '#15403B'
  }
};

export default config;
