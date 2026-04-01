import { useEffect, useRef } from 'react';
import { Accelerometer } from 'expo-sensors';
import { loadSettings } from '../services/settingsStore';
import { requestEmergencyChunk } from '../services/recordingService';

/**
 * Strong motion → shorten the next chunk to the emergency duration (Settings).
 * Subscribes only while journey recording is on to limit sensor + CPU use.
 */
export function useJourneyMotion(active: boolean): void {
  const lastSpikeRef = useRef(0);
  const motionCfgRef = useRef({ thresholdG: 2.2, emergencyMin: 5 });

  useEffect(() => {
    if (!active) return;

    let cancelled = false;
    void loadSettings().then((s) => {
      motionCfgRef.current = {
        thresholdG: s.accelThresholdG,
        emergencyMin: s.emergencyChunkMinutes,
      };
    });

    Accelerometer.setUpdateInterval(200);
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      if (cancelled) return;
      const { thresholdG, emergencyMin } = motionCfgRef.current;
      const magnitude = Math.sqrt(x * x + y * y + z * z);
      if (magnitude < thresholdG) return;
      const now = Date.now();
      if (now - lastSpikeRef.current < 5000) return;
      lastSpikeRef.current = now;
      requestEmergencyChunk(emergencyMin);
    });

    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [active]);
}
