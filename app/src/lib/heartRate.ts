/**
 * Pulsómetro Bluetooth (R-201): lee el pulso EN VIVO de cualquier banda,
 * reloj o cinta que emita el servicio Bluetooth estándar de ritmo cardíaco
 * (0x180D / característica 0x2A37). No es el protocolo privado de Fitbit: es
 * el estándar abierto que usan las cintas de pecho y el equipo de gimnasio.
 * `heartRate.native.ts` lo implementa con react-native-ble-plx; este archivo
 * (web y capturas) no hace nada.
 */
export type HrListener = (bpm: number) => void;

/** ¿Se puede usar Bluetooth en esta plataforma? (web: no). */
export const hrAvailable = false;

/** Pide permiso, busca un pulsómetro y se conecta. Devuelve el nombre o null. */
export async function connectHeartRate(_onBpm: HrListener): Promise<string | null> {
  return null;
}

/** Corta la conexión (al cerrar la app o terminar). */
export async function disconnectHeartRate(): Promise<void> {
  /* no-op */
}

/** ¿Hay un pulsómetro recordado de antes? (se reconecta solo al entrenar). */
export async function hasSavedHeartRate(): Promise<boolean> {
  return false;
}
