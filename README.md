# JourneyGuard

Expo-managed **Android** app (TypeScript) for **personal travel safety logging**: chunked **mono 16 kHz AAC** in `.m4a` at a configurable **16–24 kbps** (typical) bitrate, **explicit start/stop**, **Google Drive** upload with **resumable REST**, **Notifee** microphone foreground service, accelerometer “shorten next chunk” behavior, and an **unlock marker** ( `USER_PRESENT` ) to help resume journeys after interruptions.

> **Codec honesty:** `expo-av` does **not** expose Opus encoders on Android today, and `react-native-audio-api` versions that match Expo SDK 52 vary from the public “file + Opus” docs. This project uses **AAC-LC in M4A** as the smallest practical choice inside **managed Expo** without custom native Opus encoders. If you add a native Opus path later, swap `src/services/chunkRecording.ts`.

## Requirements

- Node.js + npm or Yarn
- Android device or emulator (**API 24+**)
- [Expo dev client / prebuild workflow](https://docs.expo.dev/workflow/prebuild/) — Notifee, Google Sign-In, and unlock receiver require native code.

## Quick start

```bash
cd JourneyGuard
npm install
npx expo prebuild --platform android
npx expo run:android
```

Align versions if prompted:

```bash
npx expo install --fix
```

Set your **Web client ID** (see below) via `app.config.js`:

```js
extra: {
  googleWebClientId: process.env.GOOGLE_WEB_CLIENT_ID ?? 'YOUR.apps.googleusercontent.com',
}
```

Or export before prebuild:

```bash
set GOOGLE_WEB_CLIENT_ID=xxxxx.apps.googleusercontent.com
npx expo prebuild --platform android --clean
```

## Google Cloud Console — Drive API + Android OAuth

1. Create a project (or pick an existing one) in [Google Cloud Console](https://console.cloud.google.com/).
2. **APIs & Services → Enable APIs** → enable **Google Drive API**.
3. **APIs & Services → OAuth consent screen**
   - User type: **External** (or internal if Workspace).
   - Add scope: `https://www.googleapis.com/auth/drive.file`.
4. **Credentials → Create credentials**
   - **OAuth client ID → Web application** → copy the **Client ID** → this is `googleWebClientId` / `GOOGLE_WEB_CLIENT_ID` (used by `@react-native-google-signin/google-signin`).
   - **OAuth client ID → Android**
     - **Package name:** must match `expo.android.package` in `app.config.js` (default `com.journeyguard.app`).
     - **SHA-1:** use your **debug** keystore SHA-1 for local builds; use **release** SHA-1 for Play builds.
       - Debug: `cd android && .\gradlew signingReport` (Windows) and copy `SHA1` under `Variant: debug`.
5. In the app **Settings** screen: sign in, paste a **Drive folder ID** (from the folder URL `https://drive.google.com/drive/folders/FOLDER_ID`).

> `drive.file` creates/uploads files your app owns. If uploads fail with permission errors, verify SHA-1, package name, and that the Google account has access to the target folder.

## After build — customize notification / “stealth”

Edit these files (honest wording only):

| File | What to change |
|------|----------------|
| `src/services/notificationConfig.ts` | **Title, body**, channel name/description, accent color. |
| `src/bootstrapForeground.ts` | Channel **importance**, vibration, `lightUpScreen`, optional icon name. |

Android **still** requires a visible ongoing notification while a **microphone** foreground service is active; you can make it calmer (low importance, muted, sober copy) but **not** fake system text (e.g. “Battery optimization”).

## Upload → delete contract (local cleanup)

Implementation: `src/services/recordingService.ts` and `src/services/driveUpload.ts`.

1. Finish a chunk on disk under `documentDirectory/chunks/`.
2. **Try upload** with a valid OAuth token and Drive folder id.
3. **Only** if the Drive response includes a **file `id`** after HTTP 200 → `FileSystem.deleteAsync(chunkUri, { idempotent: true })`.
4. On failure (offline, 4xx/5xx, ambiguous body) → enqueue in AsyncStorage (`src/services/uploadQueue.ts`) and **keep** the file.
5. **Retry** via `flushUploadQueue()` on demand, when the app returns to foreground, and on **background fetch** (minimum interval ~15 minutes — OS controlled).

## Testing background recording, upload, and cleanup (real device)

1. Install a **release-like** build (debug is fine for first tests).
2. Sign in to Google in **Settings**, set **folder ID**.
3. **Start Safety Recording** → confirm the **foreground notification** appears.
4. Lock the screen **10+ minutes** (or lower chunk duration in Settings): verify a new `.m4a` appears, uploads (Wi-Fi + mobile), and **disappears locally** after success.
5. Toggle **airplane mode** before a chunk ends: confirm the file **remains**, then restore network → **Retry uploads now** or wait for background task / next app open.
6. Optional: revoking Drive permission should leave files queued locally (no silent delete).

## Battery optimization (multi-day trips)

For **3–4 day** runs, disable aggressive OEM/Android killing:

1. **Settings → Apps → JourneyGuard → Battery** → **Unrestricted** (wording varies by OEM).
2. Allow **Autostart** / **Background activity** if your vendor provides it.
3. Keep **mobile data/Wi-Fi** available if you rely on auto-upload.

## Realistic Android limitations

- **Doze & app standby** can delay background **upload** work; recording while the **foreground service** is active is much more reliable than “pure background”.
- **Background fetch** is **not** real-time; minimum interval is often **15+ minutes** and may be deferred.
- **Only one recorder** should run at a time (`expo-av` constraint).
- **Accelerometer** reliability drops if the vendor throttles sensors with screen off; motion shortcuts are best-effort.
- **Location** for panic share needs **location permission** and may be slow indoors.
- **Long trips**: monitor Storage; failed uploads accumulate until cleared — the queue is bounded only by disk.

## Project layout (key files)

```
app.config.js                 # Expo config + plugins
plugins/withUserPresentReceiver.js
index.ts                      # Notifee + background task registration first
App.tsx
src/bootstrapForeground.ts    # Foreground service + notification channel
src/services/notificationConfig.ts  # ← Edit notification text / “stealth” tone
src/services/chunkRecording.ts    # expo-av chunk encode
src/services/recordingService.ts  # Chunk loop, upload-then-delete
src/services/driveUpload.ts       # Drive resumable upload
src/services/uploadQueue.ts
src/services/googleAuth.ts
src/services/unlockCoordinator.ts # USER_PRESENT marker file
src/tasks/registerBackgroundTasks.ts
src/screens/HomeScreen.tsx
src/screens/SettingsScreen.tsx
```

## Legal / ethics

Obey **local law** on recording consent, **privacy**, and **Drive / OAuth** terms. This tool is for **personal safety logging** you **explicitly** start; it is not covert surveillance software.

## License

Private / your choice — template provided as-is.
