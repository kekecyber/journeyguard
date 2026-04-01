import * as FileSystem from 'expo-file-system';
import {
  getLastUnlockHandledTs,
  getUserWantsRecording,
  setLastUnlockHandledTs,
} from './journeyPrefs';
import type { JourneySettings } from '../types/settings';

const MARKER = `${FileSystem.documentDirectory ?? ''}.journeyguard_user_present`;

/**
 * USER_PRESENT bridge: native receiver writes the marker; JS consumes it here.
 * Safe to call on every resume — idempotent via timestamp comparison.
 */
export async function consumeUnlockMarkerIfAny(
  settings: JourneySettings,
  onResumeJourney: () => void | Promise<void>,
): Promise<void> {
  if (!settings.restartOnUnlock) return;
  const info = await FileSystem.getInfoAsync(MARKER);
  if (!info.exists) return;

  let ts = 0;
  try {
    const raw = await FileSystem.readAsStringAsync(MARKER);
    ts = parseInt(raw, 10) || 0;
  } catch {
    return;
  }

  const lastHandled = await getLastUnlockHandledTs();
  if (ts <= lastHandled) return;

  await setLastUnlockHandledTs(ts);
  await FileSystem.deleteAsync(MARKER, { idempotent: true }).catch(() => {});

  if (await getUserWantsRecording()) {
    await onResumeJourney();
  }
}
