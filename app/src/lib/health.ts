/**
 * Salud (R-196): guardar cada entreno como "Entrenamiento de fuerza" en la app
 * de salud del teléfono y leer pulso y calorías del reloj/pulsera si los hay.
 * iPhone → Apple Salud (`health.ios.ts`); Android → Health Connect
 * (`health.android.ts`, donde también escriben Fitbit y Pixel Watch).
 * Web y capturas: este archivo (no hace nada).
 */
export interface HealthStats {
  avg_hr?: number;
  max_hr?: number;
  kcal?: number;
}
/** Nombre que ve el usuario ("Apple Salud" / "Health Connect"); null = no disponible. */
export const healthProvider: 'apple' | 'android' | null = null;
export async function connectHealth(): Promise<boolean> {
  return false;
}
/** Guarda el entreno (inicio y fin reales). Devuelve true si quedó guardado. */
export async function saveStrengthWorkout(_start: Date, _end: Date, _title: string, _kcal?: number): Promise<boolean> {
  return false;
}
/** Pulso medio/máximo y calorías activas en ese intervalo (si un reloj los registró). */
export async function readWorkoutStats(_start: Date, _end: Date): Promise<HealthStats | null> {
  return null;
}
