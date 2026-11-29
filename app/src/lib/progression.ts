/**
 * Progresión automática (sobrecarga progresiva), solo desde datos reales.
 *
 * Regla: si en la última sesión de ese ejercicio TODAS las series hechas con
 * el peso más alto (W) llegaron a las reps planeadas hoy, se propone
 * W + 2,5 kg (el paso de la rueda de peso). Si falló alguna serie, si pasaron
 * más de 21 días o si el ejercicio va sin carga, no hay propuesta.
 */
import type { Session } from '../store';

export const PROGRESS_STEP = 2.5;
const MAX_DAYS = 21;

export interface Progression {
  from: number; // W de la última vez
  to: number; // W + paso
  sets: number; // series hechas con W
  reps: number; // reps mínimas con W
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T00:00:00') - Date.parse(a + 'T00:00:00')) / 86400000);
}

/** `sessions`: cualquier orden. `today`: yyyy-mm-dd. */
export function progressionFor(
  exerciseId: string,
  sessions: Session[],
  plannedReps: number,
  today: string,
  /** Siguiente peso estándar (R-171: mancuerna de 12 → 14, no 14,5). Por defecto +2,5. */
  next: (w: number) => number = (w) => w + PROGRESS_STEP,
): Progression | null {
  const last = sessions
    .filter((s) => s.type !== 'benchmark' && s.exercises.some((e) => e.exercise_id === exerciseId))
    .sort((a, b) => (a.date === b.date ? String(b.created_at || '').localeCompare(String(a.created_at || '')) : a.date < b.date ? 1 : -1))[0];
  if (!last || daysBetween(last.date, today) > MAX_DAYS) return null;
  const sets = (last.exercises.find((e) => e.exercise_id === exerciseId)?.sets || []).filter(
    (s) => s.weight_kg > 0 && s.reps > 0 && !s.duration_min,
  );
  if (sets.length === 0) return null;
  const w = Math.max(...sets.map((s) => s.weight_kg));
  const top = sets.filter((s) => s.weight_kg === w);
  const minReps = Math.min(...top.map((s) => s.reps));
  if (minReps < plannedReps) return null;
  return { from: w, to: Math.round(next(w) * 100) / 100, sets: top.length, reps: minReps };
}

// ---------------------------------------------------------------------------
// R-209 (usuario 2026-11-28): "adapta los pesos a usar según el histórico".
// Antes solo se miraba la última sesión. Ahora, las últimas (hasta 6, en 8
// semanas) de ese ejercicio, con más peso las recientes:
//  - última sesión con todas las reps → siguiente peso estándar ('up');
//  - reps falladas → mismo peso ('same'); falladas dos veces seguidas con ese
//    peso o más → −5 % ('down');
//  - más de 3 semanas sin hacerlo → −10 % ('back'); más de 8, sin propuesta;
//  - si hoy tocan otras reps (cambias de objetivo: 5 → 12), el peso sale de tu
//    1RM estimado (media de las 3 últimas, la reciente cuenta el doble).
// Solo datos reales: sin sesiones de ese ejercicio no hay propuesta.

import { oneRm } from './gym';

export type HistoryWhy = 'up' | 'same' | 'down' | 'back' | 'reps';

export interface HistoryWeight {
  kg: number;
  why: HistoryWhy;
  /** Sesiones de ese ejercicio en las que se basa. */
  sessions: number;
  /** Peso más alto de la última vez. */
  last: number;
}

const BACK_DAYS = 21;
const MAX_HISTORY_DAYS = 56;

interface Seen {
  date: string;
  top: number;
  minReps: number;
  repsAtTop: number;
  e1rm: number;
  sets: { kg: number; reps: number }[];
}

/** Lo hecho en cada sesión con ese ejercicio (más reciente primero). */
export function exerciseHistory(exerciseId: string, sessions: Session[], today: string, days = MAX_HISTORY_DAYS, max = 6): Seen[] {
  const out: Seen[] = [];
  const sorted = sessions
    .filter((s) => s.type !== 'benchmark' && s.exercises.some((e) => e.exercise_id === exerciseId))
    .sort((a, b) => (a.date === b.date ? String(b.created_at || '').localeCompare(String(a.created_at || '')) : a.date < b.date ? 1 : -1));
  for (const s of sorted) {
    if (daysBetween(s.date, today) > days) break;
    const sets = (s.exercises.find((e) => e.exercise_id === exerciseId)?.sets || []).filter((x) => x.weight_kg > 0 && x.reps > 0 && !x.duration_min);
    if (!sets.length) continue;
    const top = Math.max(...sets.map((x) => x.weight_kg));
    const atTop = sets.filter((x) => x.weight_kg === top);
    out.push({
      date: s.date,
      top,
      minReps: Math.min(...atTop.map((x) => x.reps)),
      repsAtTop: Math.max(...atTop.map((x) => x.reps)),
      e1rm: Math.max(...sets.map((x) => oneRm(x.weight_kg, x.reps))),
      sets: sets.map((x) => ({ kg: x.weight_kg, reps: x.reps })),
    });
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Peso para hoy desde tu historial. `fromOneRm(e1rm, reps)`: el peso para esas
 * reps (workout.weightFromOneRm con la intensidad del día); `next(w)`: el
 * siguiente peso estándar; `snap(w)`: el peso real más cercano (discos, mancuernas).
 */
export function historyWeight(
  exerciseId: string,
  sessions: Session[],
  plannedReps: number,
  today: string,
  fns: { next: (w: number) => number; prev: (w: number) => number; snap: (w: number) => number; fromOneRm: (e1rm: number, reps: number) => number },
): HistoryWeight | null {
  const h = exerciseHistory(exerciseId, sessions, today);
  if (!h.length) return null;
  const last = h[0];
  const gap = daysBetween(last.date, today);
  const round = (w: number) => Math.round(fns.snap(w) * 100) / 100;
  // Bajar de verdad: si el redondeo a discos deja el mismo peso, un escalón menos.
  const lower = (w: number) => {
    const r = round(w);
    return r < last.top ? r : Math.max(0, fns.prev(last.top)) || last.top;
  };
  // R-232: si la última vez hubo varios pesos (la sesión los adapta), hoy se
  // empieza con el más alto en el que cumpliste; durante la sesión ya se sube.
  if (gap <= BACK_DAYS && last.sets.some((x) => x.kg !== last.top)) {
    const met = last.sets.filter((x) => x.reps >= plannedReps && x.reps < plannedReps + 3).map((x) => x.kg);
    if (met.length) return { kg: round(Math.max(...met)), why: 'same', sessions: h.length, last: last.top };
  }
  // Otras reps que la última vez: desde el 1RM estimado (reciente ×2).
  if (Math.abs(plannedReps - last.repsAtTop) >= 3) {
    const recent = h.slice(0, 3);
    const wsum = recent.reduce((a, _x, i) => a + (i === 0 ? 2 : 1), 0);
    const e1 = recent.reduce((a, x, i) => a + x.e1rm * (i === 0 ? 2 : 1), 0) / wsum;
    const kg = fns.fromOneRm(e1 * (gap > BACK_DAYS ? 0.9 : 1), plannedReps);
    return kg > 0 ? { kg: round(kg), why: gap > BACK_DAYS ? 'back' : 'reps', sessions: h.length, last: last.top } : null;
  }
  if (gap > BACK_DAYS) return { kg: lower(last.top * 0.9), why: 'back', sessions: h.length, last: last.top };
  if (last.minReps >= plannedReps) return { kg: round(fns.next(last.top)), why: 'up', sessions: h.length, last: last.top };
  const prev = h[1];
  if (prev && prev.top >= last.top && prev.minReps < plannedReps) return { kg: lower(last.top * 0.95), why: 'down', sessions: h.length, last: last.top };
  return { kg: last.top, why: 'same', sessions: h.length, last: last.top };
}
