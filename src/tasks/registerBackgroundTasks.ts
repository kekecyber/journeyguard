/**
 * Background retry cadence for the upload queue (Android JobScheduler minimums apply).
 * Does not start microphone capture — only drains queued files created while offline.
 */
import * as BackgroundFetch from 'expo-background-fetch';
import * as TaskManager from 'expo-task-manager';
import { flushUploadQueue } from '../services/recordingService';

export const UPLOAD_QUEUE_TASK = 'JOURNEYGUARD_UPLOAD_QUEUE_V1';

TaskManager.defineTask(UPLOAD_QUEUE_TASK, async () => {
  try {
    await flushUploadQueue();
    return BackgroundFetch.BackgroundFetchResult.NewData;
  } catch {
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

export async function registerUploadQueueBackgroundFetch(): Promise<void> {
  const stat = await BackgroundFetch.getStatusAsync();
  if (
    stat === BackgroundFetch.BackgroundFetchStatus.Denied ||
    stat === BackgroundFetch.BackgroundFetchStatus.Restricted
  ) {
    return;
  }
  const registered = await TaskManager.isTaskRegisteredAsync(UPLOAD_QUEUE_TASK);
  if (registered) return;

  await BackgroundFetch.registerTaskAsync(UPLOAD_QUEUE_TASK, {
    minimumInterval: 15 * 60,
    stopOnTerminate: false,
    startOnBoot: true,
  });
}
