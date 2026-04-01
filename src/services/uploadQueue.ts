import AsyncStorage from '@react-native-async-storage/async-storage';

export type QueuedChunk = {
  id: string;
  localUri: string;
  /** Suggested Drive object name */
  remoteName: string;
  createdAt: number;
  attempts: number;
};

const QUEUE_KEY = 'journeyguard_upload_queue_v1';

export async function loadQueue(): Promise<QueuedChunk[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveQueue(items: QueuedChunk[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

export async function enqueueChunk(item: QueuedChunk): Promise<void> {
  const q = await loadQueue();
  q.push(item);
  await saveQueue(q);
}

export async function dequeueById(id: string): Promise<void> {
  const q = await loadQueue();
  await saveQueue(q.filter((c) => c.id !== id));
}

export async function updateQueue(
  updater: (items: QueuedChunk[]) => QueuedChunk[],
): Promise<void> {
  const q = await loadQueue();
  await saveQueue(updater(q));
}
