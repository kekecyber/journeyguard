import AsyncStorage from '@react-native-async-storage/async-storage';

/** User explicitly enabled journey mode (survives process death for resume logic). */
const WANT_RECORDING = 'journeyguard_want_recording_v1';
const LAST_UNLOCK_HANDLED = 'journeyguard_last_unlock_ts_v1';

export async function setUserWantsRecording(wants: boolean): Promise<void> {
  await AsyncStorage.setItem(WANT_RECORDING, wants ? '1' : '0');
}

export async function getUserWantsRecording(): Promise<boolean> {
  return (await AsyncStorage.getItem(WANT_RECORDING)) === '1';
}

export async function getLastUnlockHandledTs(): Promise<number> {
  const v = await AsyncStorage.getItem(LAST_UNLOCK_HANDLED);
  return v ? parseInt(v, 10) || 0 : 0;
}

export async function setLastUnlockHandledTs(ts: number): Promise<void> {
  await AsyncStorage.setItem(LAST_UNLOCK_HANDLED, String(ts));
}
