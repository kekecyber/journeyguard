/**
 * Journey recording orchestration:
 * - Foreground service (Notifee) wraps the capture window for Android policy.
 * - expo-av records timed chunks to FileSystem documentDirectory/chunks/.
 * - After each chunk: try Drive upload; ONLY delete local file on confirmed success.
 * - Failures enqueue for flushUploadQueue (network restore, reopen, background fetch).
 */
import { Audio } from 'expo-av';
import * as Network from 'expo-network';
import {
  cancelRecordingForegroundNotification,
  displayRecordingForegroundNotification,
  resolveJourneyForegroundService,
} from '../bootstrapForeground';
import { beginChunkSession, ensureChunksDirectory, stopChunkAndMove } from './chunkRecording';
import {
  getDriveAccessToken,
  ensureGoogleConfigured,
} from './googleAuth';
import {
  rememberLastDriveFile,
  uploadLocalFileToDrive,
} from './driveUpload';
import { loadSettings } from './settingsStore';
import {
  dequeueById,
  enqueueChunk,
  loadQueue,
  type QueuedChunk,
} from './uploadQueue';
import * as FileSystem from 'expo-file-system';
import { setUserWantsRecording } from './journeyPrefs';
import type { JourneySettings } from '../types/settings';

let stopRequested = false;
let runPromise: Promise<void> | null = null;
let activeRecording: InstanceType<typeof Audio.Recording> | null = null;
let nextChunkOverrideMs: number | null = null;

export function isJourneyRecordingActive(): boolean {
  return runPromise !== null;
}

/** Shorten the *next* chunk boundary (motion / panic-style capture). */
export function requestEmergencyChunk(minutes: number): void {
  const m = Math.max(1, Math.min(30, minutes));
  nextChunkOverrideMs = m * 60 * 1000;
}

function chunkDurationMs(settings: JourneySettings): number {
  if (nextChunkOverrideMs != null) {
    const v = nextChunkOverrideMs;
    nextChunkOverrideMs = null;
    return v;
  }
  return settings.chunkMinutes * 60 * 1000;
}

export function requestStopJourney(): void {
  stopRequested = true;
}

async function waitWithAbort(ms: number): Promise<void> {
  const start = Date.now();
  while (!stopRequested && Date.now() - start < ms) {
    await new Promise((r) => setTimeout(r, 400));
  }
}

/**
 * Try upload → ONLY then delete local chunk. Any ambiguous outcome keeps bytes on disk
 * and enqueues for retry (uploadQueue) so nothing is lost silently.
 */
export async function tryUploadThenDelete(
  settings: JourneySettings,
  localUri: string,
  remoteName: string,
): Promise<void> {
  const net = await Network.getNetworkStateAsync();
  if (net.isInternetReachable === false) {
    await enqueueFailure(localUri, remoteName, 'offline');
    return;
  }

  if (!settings.driveFolderId.trim()) {
    await enqueueFailure(localUri, remoteName, 'no_folder');
    return;
  }

  try {
    ensureGoogleConfigured();
    const token = await getDriveAccessToken();
    const ok = await uploadLocalFileToDrive(
      token,
      localUri,
      remoteName,
      settings.driveFolderId.trim(),
    );
    await rememberLastDriveFile(ok);
    await FileSystem.deleteAsync(localUri, { idempotent: true });
  } catch (e) {
    console.warn('JourneyGuard upload failed — keeping file & queueing', e);
    await enqueueFailure(localUri, remoteName, 'upload_error');
  }
}

async function enqueueFailure(
  localUri: string,
  remoteName: string,
  reason: string,
): Promise<void> {
  const id = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const item: QueuedChunk = {
    id,
    localUri,
    remoteName,
    createdAt: Date.now(),
    attempts: 0,
  };
  await enqueueChunk(item);
  console.warn('JourneyGuard queued chunk', reason, id);
}

/**
 * Drain pending uploads with the same upload-then-delete contract.
 */
export async function flushUploadQueue(): Promise<void> {
  const settings = await loadSettings();
  const net = await Network.getNetworkStateAsync();
  if (!net.isInternetReachable) return;
  if (!settings.driveFolderId.trim()) return;

  const q = await loadQueue();
  for (const item of q) {
    const exists = await FileSystem.getInfoAsync(item.localUri);
    if (!exists.exists) {
      await dequeueById(item.id);
      continue;
    }
    try {
      ensureGoogleConfigured();
      const token = await getDriveAccessToken();
      const ok = await uploadLocalFileToDrive(
        token,
        item.localUri,
        item.remoteName,
        settings.driveFolderId.trim(),
      );
      await rememberLastDriveFile(ok);
      await FileSystem.deleteAsync(item.localUri, { idempotent: true });
      await dequeueById(item.id);
    } catch {
      /* will retry later */
    }
  }
}

async function runJourneyLoop(): Promise<void> {
  stopRequested = false;
  try {
    await setUserWantsRecording(true);
    await displayRecordingForegroundNotification();

    const chunksDir = await ensureChunksDirectory();

    while (!stopRequested) {
      const settings = await loadSettings();
      const duration = chunkDurationMs(settings);
      const base = `jg_${Date.now()}`;

      activeRecording = await beginChunkSession(settings);

      await waitWithAbort(duration);

      if (activeRecording) {
        try {
          const uri = await stopChunkAndMove(activeRecording, chunksDir, base);
          activeRecording = null;
          const remoteName = `${base}.m4a`;
          await tryUploadThenDelete(settings, uri, remoteName);
        } catch (e) {
          console.warn('Chunk finalize error', e);
        }
      }
    }

    /* stop mid-chunk */
    if (activeRecording) {
      try {
        const settings = await loadSettings();
        const base = `jg_${Date.now()}_final`;
        const uri = await stopChunkAndMove(activeRecording, chunksDir, base);
        activeRecording = null;
        await tryUploadThenDelete(settings, uri, `${base}.m4a`);
      } catch (e) {
        console.warn('Final chunk error', e);
      }
    }
  } finally {
    await cancelRecordingForegroundNotification().catch(() => {});
    resolveJourneyForegroundService();
    await setUserWantsRecording(false);
  }
}

/** Starts the journey loop without blocking until stop (foreground service + chunks). */
export function startJourneyRecording(): void {
  if (runPromise) return;
  runPromise = (async () => {
    try {
      await runJourneyLoop();
    } finally {
      runPromise = null;
      activeRecording = null;
    }
  })();
}

export async function stopJourneyRecording(): Promise<void> {
  requestStopJourney();
  if (runPromise) await runPromise;
}
