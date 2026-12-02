import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cpp.learningapp',
  appName: 'C++',
  webDir: 'dist',
  android: {
    allowMixedContent: true
  }
};

export default config;
