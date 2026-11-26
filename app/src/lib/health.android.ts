/** Health Connect (Android) — ver `health.ts`. Fitbit, Pixel Watch y otros
 *  relojes escriben aquí el pulso y las calorías: FitTrack los lee para el
 *  intervalo del entreno. */
import { initialize, requestPermission, insertRecords, aggregateRecord, getSdkStatus, SdkAvailabilityStatus, ExerciseType } from 'react-native-health-connect';
import type { HealthStats } from './health';
export type { HealthStats } from './health';

export const healthProvider: 'apple' | 'android' | null = 'android';

export async function connectHealth(): Promise<boolean> {
  try {
    if ((await getSdkStatus()) !== SdkAvailabilityStatus.SDK_AVAILABLE) return false;
    if (!(await initialize())) return false;
    const granted = await requestPermission([
      { accessType: 'write', recordType: 'ExerciseSession' },
      { accessType: 'read', recordType: 'HeartRate' },
      { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
    ]);
    return granted.some((g) => 'recordType' in g && g.recordType === 'ExerciseSession' && g.accessType === 'write');
  } catch {
    return false;
  }
}

export async function saveStrengthWorkout(start: Date, end: Date, title: string): Promise<boolean> {
  try {
    await initialize();
    await insertRecords([
      { recordType: 'ExerciseSession', exerciseType: ExerciseType.STRENGTH_TRAINING, title, startTime: start.toISOString(), endTime: end.toISOString() },
    ]);
    return true;
  } catch {
    return false;
  }
}

export async function readWorkoutStats(start: Date, end: Date): Promise<HealthStats | null> {
  try {
    await initialize();
    const timeRangeFilter = { operator: 'between' as const, startTime: start.toISOString(), endTime: end.toISOString() };
    const out: HealthStats = {};
    try {
      const hr = await aggregateRecord({ recordType: 'HeartRate', timeRangeFilter });
      if (hr.BPM_AVG) out.avg_hr = Math.round(hr.BPM_AVG);
      if (hr.BPM_MAX) out.max_hr = Math.round(hr.BPM_MAX);
    } catch {
      /* sin permiso de pulso */
    }
    try {
      const kc = await aggregateRecord({ recordType: 'ActiveCaloriesBurned', timeRangeFilter });
      const k = kc.ACTIVE_CALORIES_TOTAL?.inKilocalories;
      if (k) out.kcal = Math.round(k);
    } catch {
      /* sin permiso de calorías */
    }
    return Object.keys(out).length ? out : null;
  } catch {
    return null;
  }
}
