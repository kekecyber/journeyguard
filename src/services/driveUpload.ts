/**
 * Google Drive resumable upload (v3) + helpers.
 * Scope: https://www.googleapis.com/auth/drive.file
 *
 * Upload-then-delete flow (called from recording pipeline):
 * 1. Finish encoding chunk locally (expo-file-system URI).
 * 2. Obtain OAuth access token (Google Sign-In).
 * 3. Start resumable session (POST) → session URL in Location header.
 * 4. PUT bytes to session URL (expo-file-system.uploadAsync).
 * 5. Only if HTTP 200 and JSON contains id → delete local chunk (idempotent).
 * 6. Otherwise enqueue for retry (network/Drive errors) — never delete ambiguous failures.
 */
import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LAST_LINK_KEY = 'journeyguard_last_drive_file_v1';

export type DriveUploadOk = { fileId: string; webViewLink: string };

export async function rememberLastDriveFile(meta: DriveUploadOk): Promise<void> {
  await AsyncStorage.setItem(LAST_LINK_KEY, JSON.stringify(meta));
}

export async function getLastDriveFile(): Promise<DriveUploadOk | null> {
  const raw = await AsyncStorage.getItem(LAST_LINK_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DriveUploadOk;
  } catch {
    return null;
  }
}

export async function uploadLocalFileToDrive(
  accessToken: string,
  localUri: string,
  remoteName: string,
  parentFolderId: string,
): Promise<DriveUploadOk> {
  const info = await FileSystem.getInfoAsync(localUri);
  if (!info.exists || !('size' in info) || !info.size) {
    throw new Error('Chunk missing on disk');
  }
  const size = info.size;

  const init = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': 'audio/mp4',
        'X-Upload-Content-Length': String(size),
      },
      body: JSON.stringify({
        name: remoteName,
        parents: parentFolderId ? [parentFolderId] : [],
      }),
    },
  );

  if (!init.ok) {
    const errText = await init.text();
    throw new Error(`Drive resumable init ${init.status}: ${errText}`);
  }

  const sessionUrl = init.headers.get('Location');
  if (!sessionUrl) {
    throw new Error('Drive resumable init: missing Location header');
  }

  const put = await FileSystem.uploadAsync(sessionUrl, localUri, {
    httpMethod: 'PUT',
    headers: {
      'Content-Type': 'audio/mp4',
      'Content-Length': String(size),
    },
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
  });

  if (put.status !== 200) {
    throw new Error(`Drive upload PUT failed ${put.status}: ${put.body}`);
  }

  let fileId = '';
  try {
    const json = JSON.parse(put.body) as { id?: string };
    fileId = json.id ?? '';
  } catch {
    /* body might be empty on some clients */
  }

  if (!fileId) {
    throw new Error('Drive upload: 200 but no file id in body');
  }

  const webViewLink = `https://drive.google.com/file/d/${fileId}/view`;
  return { fileId, webViewLink };
}
