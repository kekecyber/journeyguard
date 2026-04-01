/**
 * Registers Notifee’s foreground-service worker early (before UI).
 * The returned Promise keeps Android’s microphone foreground service valid
 * while recording runs; resolving it ends the service.
 */
import notifee, {
  AndroidForegroundServiceType,
  AndroidImportance,
} from '@notifee/react-native';
import {
  ANDROID_FOREGROUND_NOTIFICATION_BODY,
  ANDROID_FOREGROUND_NOTIFICATION_TITLE,
  NOTIFICATION_ACCENT_COLOR,
  NOTIFICATION_CHANNEL_DESCRIPTION,
  NOTIFICATION_CHANNEL_ID,
  NOTIFICATION_CHANNEL_NAME,
} from './services/notificationConfig';

let resolveForeground: (() => void) | undefined;

/** Call when recording fully stops to release the foreground service Promise. */
export function resolveJourneyForegroundService() {
  resolveForeground?.();
  resolveForeground = undefined;
}

notifee.registerForegroundService(() => {
  return new Promise<void>((resolve) => {
    resolveForeground = resolve;
  });
});

export async function ensureJourneyNotificationChannel(): Promise<void> {
  await notifee.createChannel({
    id: NOTIFICATION_CHANNEL_ID,
    name: NOTIFICATION_CHANNEL_NAME,
    description: NOTIFICATION_CHANNEL_DESCRIPTION,
    // Low importance keeps alerts minimal; users can still see the ongoing tile.
    importance: AndroidImportance.LOW,
    sound: undefined,
    vibration: false,
  });
}

/**
 * Starts / updates the microphone foreground service notification.
 * Upload-then-delete for chunks happens elsewhere; this only covers capture legality on Android 10+.
 */
export async function displayRecordingForegroundNotification(): Promise<void> {
  await ensureJourneyNotificationChannel();
  const colorHex = NOTIFICATION_ACCENT_COLOR.startsWith('#')
    ? NOTIFICATION_ACCENT_COLOR
    : `#${NOTIFICATION_ACCENT_COLOR}`;
  await notifee.displayNotification({
    id: 'journeyguard-fg',
    title: ANDROID_FOREGROUND_NOTIFICATION_TITLE,
    body: ANDROID_FOREGROUND_NOTIFICATION_BODY,
    android: {
      channelId: NOTIFICATION_CHANNEL_ID,
      asForegroundService: true,
      foregroundServiceTypes: [
        AndroidForegroundServiceType.FOREGROUND_SERVICE_TYPE_MICROPHONE,
      ],
      color: colorHex,
      lightUpScreen: false,
      ongoing: true,
      onlyAlertOnce: true,
      pressAction: { id: 'default', launchActivity: 'default' },
      // Add ic_notification.xml to android drawable for a custom glyph after prebuild.
      smallIcon: 'ic_launcher',
    },
  });
}

export async function cancelRecordingForegroundNotification(): Promise<void> {
  try {
    await notifee.stopForegroundService();
  } catch {
    /* not running */
  }
  await notifee.cancelNotification('journeyguard-fg');
}
