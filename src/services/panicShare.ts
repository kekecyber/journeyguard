import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import { getLastDriveFile } from './driveUpload';

function buildMessage(lat: number | null, lng: number | null, link: string | null): string {
  const lines = [
    'JourneyGuard safety share',
    link ? `Latest uploaded file: ${link}` : 'No Drive link stored yet (upload a chunk first).',
    lat != null && lng != null ? `Location: ${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'Location: unavailable',
    `Time (UTC): ${new Date().toISOString()}`,
  ];
  return lines.join('\n');
}

export async function sharePanicViaWhatsAppOrSms(): Promise<void> {
  const last = await getLastDriveFile();
  let lat: number | null = null;
  let lng: number | null = null;

  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status === 'granted') {
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    lat = pos.coords.latitude;
    lng = pos.coords.longitude;
  }

  const body = buildMessage(lat, lng, last?.webViewLink ?? null);
  const enc = encodeURIComponent(body);

  const whatsapp = `whatsapp://send?text=${enc}`;
  const canWa = await Linking.canOpenURL(whatsapp);
  if (canWa) {
    await Linking.openURL(whatsapp);
    return;
  }
  await Linking.openURL(`sms:?body=${enc}`);
}
