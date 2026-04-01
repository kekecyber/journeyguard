export type ChunkMinutes = 5 | 10 | 15;

export type JourneySettings = {
  chunkMinutes: ChunkMinutes;
  /** Target AAC bitrate (bps). Smaller = less data; 16–24k is speech-oriented. */
  bitRateBps: number;
  /** Google Drive folder id (from folder URL) where chunks upload. */
  driveFolderId: string;
  /** Rough acceleration magnitude (in g) to flag emergency chunking. */
  accelThresholdG: number;
  emergencyChunkMinutes: number;
  /** If true, attempts to resume journey mode after unlock markers / app restart. */
  restartOnUnlock: boolean;
};

export const DEFAULT_SETTINGS: JourneySettings = {
  chunkMinutes: 10,
  bitRateBps: 20_000,
  driveFolderId: '',
  accelThresholdG: 2.2,
  emergencyChunkMinutes: 5,
  restartOnUnlock: true,
};
