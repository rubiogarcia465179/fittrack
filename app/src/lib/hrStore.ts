/**
 * R-201: estado del pulso en vivo durante la sesión. La conexión Bluetooth la
 * mantiene `heartRate`; aquí se guardan el último BPM (para pintarlo) y las
 * muestras del entreno (para la media y el máximo al terminar). Sin servidor.
 */
import { useEffect, useState } from 'react';
import { connectHeartRate, disconnectHeartRate, hrAvailable, type HrListener } from './heartRate';

let current: number | null = null;
let samples: number[] = [];
let connected = false;
let name: string | null = null;
const listeners = new Set<HrListener>();

function emit(bpm: number) {
  current = bpm;
  samples.push(bpm);
  for (const l of listeners) l(bpm);
}

/** Conecta un pulsómetro (desde Perfil o al empezar a entrenar). */
export async function startHr(): Promise<string | null> {
  if (!hrAvailable) return null;
  if (connected) return name;
  name = await connectHeartRate(emit);
  connected = name != null;
  return name;
}

export async function stopHr(): Promise<void> {
  connected = false;
  current = null;
  await disconnectHeartRate();
}

export const hrConnected = () => connected;

/** Empieza a contar un entreno nuevo (olvida las muestras anteriores). */
export function resetHrSamples() {
  samples = [];
}

/** Media y máximo del entreno (redondeados); null si no hubo pulso. */
export function collectHr(): { avg_hr: number; max_hr: number } | null {
  if (!samples.length) return null;
  const avg = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
  const max = Math.max(...samples);
  return { avg_hr: avg, max_hr: max };
}

/** Pulso en vivo para pintarlo (null = sin pulsómetro). */
export function useLiveBpm(): number | null {
  const [bpm, setBpm] = useState<number | null>(current);
  useEffect(() => {
    const l: HrListener = (v) => setBpm(v);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return bpm;
}
