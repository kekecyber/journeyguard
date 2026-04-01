import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import {
  loadSettings,
  saveSettings,
} from '../services/settingsStore';
import { ensureGoogleConfigured } from '../services/googleAuth';
import { flushUploadQueue } from '../services/recordingService';
import type { JourneySettings, ChunkMinutes } from '../types/settings';
import type { RootStackParamList } from '../navigation/types';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Settings'>;
};

const CHUNK_OPTIONS: ChunkMinutes[] = [5, 10, 15];
const EMERGENCY_MIN_OPTIONS = [3, 5, 10] as const;

export function SettingsScreen({ navigation }: Props): React.ReactElement {
  const [settings, setSettings] = useState<JourneySettings | null>(null);
  const [signedEmail, setSignedEmail] = useState<string | null>(null);

  useEffect(() => {
    void loadSettings().then(setSettings);
    ensureGoogleConfigured();
    try {
      const u = GoogleSignin.getCurrentUser();
      setSignedEmail(u?.user.email ?? null);
    } catch {
      setSignedEmail(null);
    }
  }, []);

  if (!settings) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Loading…</Text>
      </View>
    );
  }

  const patch = (p: Partial<JourneySettings>) => {
    void saveSettings(p).then(setSettings);
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
    >
      <Text style={styles.h1}>Journey options</Text>

      <Text style={styles.label}>Chunk length</Text>
      <View style={styles.row}>
        {CHUNK_OPTIONS.map((m) => (
          <Pressable
            key={m}
            style={[styles.chip, settings.chunkMinutes === m && styles.chipOn]}
            onPress={() => patch({ chunkMinutes: m })}
          >
            <Text
              style={[
                styles.chipText,
                settings.chunkMinutes === m && styles.chipTextOn,
              ]}
            >
              {m} min
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Target AAC bitrate (bps)</Text>
      <TextInput
        key={`br-${settings.bitRateBps}`}
        style={styles.input}
        keyboardType="number-pad"
        defaultValue={String(settings.bitRateBps)}
        onEndEditing={(e) => {
          const n = parseInt(e.nativeEvent.text.replace(/\D/g, ''), 10);
          if (!Number.isNaN(n) && n >= 12_000 && n <= 64_000) {
            patch({ bitRateBps: n });
          }
        }}
      />
      <Text style={styles.help}>Recommended 16 000–24 000 for voice + data savings.</Text>

      <Text style={styles.label}>Drive folder ID</Text>
      <TextInput
        style={styles.input}
        autoCapitalize="none"
        placeholder="From folder URL (…folders/FOLDER_ID/…)"
        placeholderTextColor="#5c6b58"
        value={settings.driveFolderId}
        onChangeText={(t) => patch({ driveFolderId: t })}
      />

      <Text style={styles.label}>Accelerometer threshold (g)</Text>
      <TextInput
        key={`ac-${settings.accelThresholdG}`}
        style={styles.input}
        keyboardType="decimal-pad"
        defaultValue={String(settings.accelThresholdG)}
        onEndEditing={(e) => {
          const n = parseFloat(e.nativeEvent.text);
          if (!Number.isNaN(n) && n > 0.5 && n < 8) {
            patch({ accelThresholdG: n });
          }
        }}
      />
      <Text style={styles.help}>Typical spikes ~1.8–2.5g; lower = easier to trigger.</Text>

      <Text style={styles.label}>Emergency chunk length (motion spike)</Text>
      <View style={styles.row}>
        {EMERGENCY_MIN_OPTIONS.map((m) => (
          <Pressable
            key={m}
            style={[
              styles.chip,
              settings.emergencyChunkMinutes === m && styles.chipOn,
            ]}
            onPress={() => patch({ emergencyChunkMinutes: m })}
          >
            <Text
              style={[
                styles.chipText,
                settings.emergencyChunkMinutes === m && styles.chipTextOn,
              ]}
            >
              {m} min
            </Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        style={styles.toggle}
        onPress={() => patch({ restartOnUnlock: !settings.restartOnUnlock })}
      >
        <Text style={styles.toggleText}>
          Restart on unlock (USER_PRESENT marker):{' '}
          {settings.restartOnUnlock ? 'On' : 'Off'}
        </Text>
      </Pressable>

      <Text style={styles.h1}>Google account</Text>
      <Text style={styles.help}>
        {signedEmail ? `Signed in: ${signedEmail}` : 'Not signed in'}
      </Text>

      <Pressable
        style={styles.btn}
        onPress={() => {
          void (async () => {
            try {
              ensureGoogleConfigured();
              await GoogleSignin.hasPlayServices({
                showPlayServicesUpdateDialog: true,
              });
              await GoogleSignin.signIn();
              const u = await GoogleSignin.getCurrentUser();
              setSignedEmail(u?.user.email ?? null);
            } catch (e) {
              Alert.alert('Sign-in failed', String(e));
            }
          })();
        }}
      >
        <Text style={styles.btnText}>Sign in with Google (Drive)</Text>
      </Pressable>

      <Pressable
        style={styles.btnSecondary}
        onPress={() => {
          void (async () => {
            await GoogleSignin.signOut();
            setSignedEmail(null);
          })();
        }}
      >
        <Text style={styles.btnSecondaryText}>Sign out</Text>
      </Pressable>

      <Pressable
        style={styles.btnSecondary}
        onPress={() => {
          void flushUploadQueue();
          Alert.alert('Upload queue', 'Flush attempted (see logs if offline).');
        }}
      >
        <Text style={styles.btnSecondaryText}>Retry uploads now</Text>
      </Pressable>

      <Pressable style={styles.back} onPress={() => navigation.goBack()}>
        <Text style={styles.backText}>← Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#0f1419' },
  content: { padding: 24, paddingBottom: 48 },
  center: { flex: 1, backgroundColor: '#0f1419', justifyContent: 'center' },
  muted: { color: '#8b9a88', textAlign: 'center' },
  h1: {
    color: '#e8f0e6',
    fontSize: 20,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 8,
  },
  label: { color: '#b8c9b4', marginTop: 12, marginBottom: 6 },
  help: { color: '#6f806c', fontSize: 12, marginTop: 4 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#1b2a24',
  },
  chipOn: { backgroundColor: '#2d6a4f' },
  chipText: { color: '#9fb89d' },
  chipTextOn: { color: '#fff', fontWeight: '600' },
  input: {
    backgroundColor: '#161f1a',
    borderRadius: 10,
    padding: 12,
    color: '#e8f0e6',
    borderWidth: 1,
    borderColor: '#2a3a32',
  },
  toggle: {
    marginTop: 16,
    padding: 14,
    backgroundColor: '#1b2a24',
    borderRadius: 12,
  },
  toggleText: { color: '#cde5d4' },
  btn: {
    marginTop: 12,
    backgroundColor: '#2d6a4f',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontWeight: '600' },
  btnSecondary: {
    marginTop: 10,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#262d28',
    alignItems: 'center',
  },
  btnSecondaryText: { color: '#a8c4ad' },
  back: { marginTop: 28 },
  backText: { color: '#6f806c', fontSize: 16 },
});
