/** Apple Salud (HealthKit) — ver `health.ts`. */
import {
  isHealthDataAvailable,
  requestAuthorization,
  saveWorkoutSample,
  queryStatisticsForQuantity,
  WorkoutActivityType,
} from '@kingstinct/react-native-healthkit';
import type { HealthStats } from './health';
export type { HealthStats } from './health';

export const healthProvider: 'apple' | 'android' | null = 'apple';

const SHARE = ['HKWorkoutTypeIdentifier', 'HKQuantityTypeIdentifierActiveEnergyBurned'] as const;
const READ = ['HKQuantityTypeIdentifierHeartRate', 'HKQuantityTypeIdentifierActiveEnergyBurned', 'HKWorkoutTypeIdentifier'] as const;

export async function connectHealth(): Promise<boolean> {
  try {
    if (!isHealthDataAvailable()) return false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return await requestAuthorization({ toShare: SHARE as any, toRead: READ as any });
  } catch {
    return false;
  }
}

export async function saveStrengthWorkout(start: Date, end: Date, title: string, kcal?: number): Promise<boolean> {
  try {
    await saveWorkoutSample(
      WorkoutActivityType.traditionalStrengthTraining,
      [],
      start,
      end,
      kcal && kcal > 0 ? { energyBurned: kcal } : undefined,
      { HKWorkoutBrandName: 'FitTrack', title },
    );
    return true;
  } catch {
    return false;
  }
}

export async function readWorkoutStats(start: Date, end: Date): Promise<HealthStats | null> {
  try {
    const filter = { date: { startDate: start, endDate: end } };
    const hr = await queryStatisticsForQuantity('HKQuantityTypeIdentifierHeartRate', ['discreteAverage', 'discreteMax'], { filter, unit: 'count/min' });
    const en = await queryStatisticsForQuantity('HKQuantityTypeIdentifierActiveEnergyBurned', ['cumulativeSum'], { filter, unit: 'kcal' });
    const out: HealthStats = {};
    if (hr.averageQuantity?.quantity) out.avg_hr = Math.round(hr.averageQuantity.quantity);
    if (hr.maximumQuantity?.quantity) out.max_hr = Math.round(hr.maximumQuantity.quantity);
    if (en.sumQuantity?.quantity) out.kcal = Math.round(en.sumQuantity.quantity);
    return Object.keys(out).length ? out : null;
  } catch {
    return null;
  }
}
