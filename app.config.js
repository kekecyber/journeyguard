/**
 * JourneyGuard — Expo app configuration (Android-focused).
 *
 * Customization:
 * - Set extra.googleWebClientId (or env GOOGLE_WEB_CLIENT_ID) for Google Sign-In + Drive.
 * - Notification copy lives in src/services/notificationConfig.ts (edited after build for stealth).
 */
const withUserPresentReceiver = require('./plugins/withUserPresentReceiver');

module.exports = {
  expo: {
    name: 'JourneyGuard',
    slug: 'journeyguard',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'dark',
    scheme: 'journeyguard',
    newArchEnabled: true,
    splash: {
      image: './assets/splash-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#0f1419',
    },
    ios: {
      supportsTablet: false,
      bundleIdentifier: 'com.journeyguard.app',
    },
    android: {
      package: 'com.journeyguard.app',
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#0f1419',
      },
      edgeToEdgeEnabled: true,
      permissions: [
        'android.permission.RECORD_AUDIO',
        'android.permission.FOREGROUND_SERVICE',
        'android.permission.FOREGROUND_SERVICE_MICROPHONE',
        'android.permission.POST_NOTIFICATIONS',
        'android.permission.ACCESS_COARSE_LOCATION',
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.WAKE_LOCK',
        'android.permission.INTERNET',
        'android.permission.RECEIVE_BOOT_COMPLETED',
      ],
    },
    extra: {
      googleWebClientId: process.env.GOOGLE_WEB_CLIENT_ID ?? '',
    },
    plugins: [
      withUserPresentReceiver,
      [
        'expo-build-properties',
        {
          android: {
            minSdkVersion: 24,
            compileSdkVersion: 35,
            targetSdkVersion: 35,
          },
        },
      ],
      [
        'expo-av',
        {
          microphonePermission:
            'JourneyGuard records audio only when you tap Start, for your personal travel safety log.',
        },
      ],
      [
        '@react-native-google-signin/google-signin',
        {
          // iOS URL scheme is required by the plugin even when shipping Android-only builds.
          iosUrlScheme: process.env.GOOGLE_IOS_URL_SCHEME ?? 'com.googleusercontent.apps.REPLACE_ME',
        },
      ],
      'expo-location',
      'expo-task-manager',
      'expo-background-fetch',
    ],
  },
};
