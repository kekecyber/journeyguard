import Constants from 'expo-constants';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

let configured = false;

export function ensureGoogleConfigured(): void {
  if (configured) return;
  const web = Constants.expoConfig?.extra?.googleWebClientId as string | undefined;
  if (!web) {
    console.warn(
      'JourneyGuard: Set expo.extra.googleWebClientId or GOOGLE_WEB_CLIENT_ID before release.',
    );
  }
  GoogleSignin.configure({
    webClientId: web,
    offlineAccess: false,
    scopes: ['https://www.googleapis.com/auth/drive.file'],
    forceCodeForRefreshToken: false,
  });
  configured = true;
}

export async function getDriveAccessToken(): Promise<string> {
  ensureGoogleConfigured();
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const current = await GoogleSignin.getCurrentUser();
  if (!current) {
    await GoogleSignin.signIn();
  }
  const tokens = await GoogleSignin.getTokens();
  if (!tokens.accessToken) {
    throw new Error('No OAuth access token — check Google Cloud OAuth client IDs.');
  }
  return tokens.accessToken;
}
