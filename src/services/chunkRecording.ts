/**
 * Chunked capture using expo-av (Expo-managed, reliable on SDK 52 + Android).
 *
 * Codec note: Android exposes AAC inside MPEG-4 (.m4a), not Opus. For similar
 * travel efficiency we record mono 16 kHz with a user-tunable bitrate (16–24 kbps).
 * Native Opus recording would require a custom native encoder or a future library
 * revision with stable Expo alignment.
 */
import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import type { JourneySettings } from '../types/settings';

export async function ensureChunksDirectory(): Promise<string> {
  const base = FileSystem.documentDirectory;
  if (!base) throw new Error('documentDirectory unavailable');
  const dir = `${base}chunks/`;
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }
  return dir;
}

async function applyRecordingAudioMode(): Promise<void> {
  await Audio.setAudioModeAsync({
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
    staysActiveInBackground: true,
    shouldDuckAndroid: true,
    playThroughEarpieceAndroid: false,
    interruptionModeIOS: InterruptionModeIOS.DoNotMix,
    interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
  });
}

export async function beginChunkSession(
  settings: JourneySettings,
): Promise<InstanceType<typeof Audio.Recording>> {
  const perm = await Audio.requestPermissionsAsync();
  if (!perm.granted) {
    throw new Error('Microphone permission denied');
  }
  await applyRecordingAudioMode();

  const recording = new Audio.Recording();
  await recording.prepareToRecordAsync({
    isMeteringEnabled: false,
    android: {
      extension: '.m4a',
      outputFormat: Audio.AndroidOutputFormat.MPEG_4,
      audioEncoder: Audio.AndroidAudioEncoder.AAC,
      sampleRate: 16000,
      numberOfChannels: 1,
      bitRate: settings.bitRateBps,
    },
    // iOS block required by types; this app targets Android builds only.
    ios: {
      ...Audio.RecordingOptionsPresets.LOW_QUALITY,
    },
    web: {
      mimeType: 'audio/webm',
      bitsPerSecond: settings.bitRateBps,
    },
  });
  await recording.startAsync();
  return recording;
}

/**
 * Stops encoder, moves the temp file into chunks/ with a stable name, returns file URI.
 */
export async function stopChunkAndMove(
  recording: InstanceType<typeof Audio.Recording>,
  chunksDir: string,
  fileBase: string,
): Promise<string> {
  const status = await recording.stopAndUnloadAsync();
  const uri =
    (status as { uri?: string }).uri ??
    (typeof recording.getURI === 'function' ? recording.getURI() : null);
  if (!uri) throw new Error('Recording produced no file');

  const dest = `${chunksDir}${fileBase}.m4a`;
  await FileSystem.moveAsync({ from: uri, to: dest });
  return dest;
}
