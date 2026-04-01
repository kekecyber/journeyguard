import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useJourneyMotion } from '../hooks/useJourneyMotion';
import {
  isJourneyRecordingActive,
  startJourneyRecording,
  stopJourneyRecording,
} from '../services/recordingService';
import { sharePanicViaWhatsAppOrSms } from '../services/panicShare';
import { consumeUnlockMarkerIfAny } from '../services/unlockCoordinator';
import { loadSettings } from '../services/settingsStore';
import type { RootStackParamList } from '../navigation/types';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Home'>;
};

export function HomeScreen({ navigation }: Props): React.ReactElement {
  const [journeyOn, setJourneyOn] = useState(isJourneyRecordingActive());
  const tapTimesRef = useRef<number[]>([]);

  useJourneyMotion(journeyOn);

  const syncFromEngine = useCallback(() => {
    setJourneyOn(isJourneyRecordingActive());
  }, []);

  useEffect(() => {
    void (async () => {
      const settings = await loadSettings();
      await consumeUnlockMarkerIfAny(settings, () => {
        if (!isJourneyRecordingActive()) {
          startJourneyRecording();
          setJourneyOn(true);
        }
      });
      syncFromEngine();
    })();
  }, [syncFromEngine]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        void (async () => {
          const settings = await loadSettings();
          await consumeUnlockMarkerIfAny(settings, () => {
            if (!isJourneyRecordingActive()) {
              startJourneyRecording();
              setJourneyOn(true);
            }
          });
          syncFromEngine();
        })();
      }
    });
    return () => sub.remove();
  }, [syncFromEngine]);

  const onStart = (): void => {
    try {
      startJourneyRecording();
      setJourneyOn(true);
    } catch {
      setJourneyOn(false);
    }
  };

  const onStop = async (): Promise<void> => {
    await stopJourneyRecording();
    setJourneyOn(false);
  };

  const onTitleTripleTap = (): void => {
    const now = Date.now();
    tapTimesRef.current = tapTimesRef.current.filter((t) => now - t < 900);
    tapTimesRef.current.push(now);
    if (tapTimesRef.current.length >= 3) {
      tapTimesRef.current = [];
      void sharePanicViaWhatsAppOrSms();
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable onPress={onTitleTripleTap} hitSlop={12}>
          <Text style={styles.title}>JourneyGuard</Text>
        </Pressable>
        <Text style={styles.sub}>
          Honest safety recorder — audio only when you start it.
        </Text>
        <Pressable
          style={styles.settingsBtn}
          onPress={() => navigation.navigate('Settings')}
        >
          <Text style={styles.settingsTxt}>Settings</Text>
        </Pressable>
      </View>

      <Pressable
        style={[styles.bigBtn, journeyOn && styles.bigBtnActive]}
        onPress={journeyOn ? () => void onStop() : onStart}
      >
        <Text style={styles.bigBtnText}>
          {journeyOn ? 'Stop Safety Recording' : 'Start Safety Recording'}
        </Text>
      </Pressable>

      <Text style={styles.hint}>
        • Triple-tap the title to send your latest Drive link + location (WhatsApp or
        SMS).
      </Text>
      <Text style={styles.hint}>
        • Strong motion during recording shortens the next segment (emergency timing).
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0f1419',
    padding: 24,
    justifyContent: 'center',
  },
  header: { marginBottom: 32 },
  title: {
    color: '#e8f0e6',
    fontSize: 28,
    fontWeight: '700',
  },
  sub: {
    color: '#8b9a88',
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
  },
  settingsBtn: {
    marginTop: 16,
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#1b2a24',
  },
  settingsTxt: { color: '#95d5b2' },
  bigBtn: {
    backgroundColor: '#2d6a4f',
    paddingVertical: 26,
    paddingHorizontal: 20,
    borderRadius: 16,
    alignItems: 'center',
  },
  bigBtnActive: { backgroundColor: '#9b2226' },
  bigBtnText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  hint: {
    color: '#6f806c',
    marginTop: 16,
    fontSize: 13,
    lineHeight: 20,
  },
});
