/**
 * App (R-190): la sesión de la app ES la de la web (`WebSession` + `webSession`).
 * Aquí, lo puro que la une al historial de la app:
 *  - `wsExercises`: series HECHAS de una sesión web → `ExerciseLog[]`.
 *  - `sessionFromEntry`: entreno importado de la web (WhatsApp / JSON) → `Session`.
 *  - `newImports`: qué entrenos importados aún no están (sin borrar nada, sin duplicados).
 * Sin efectos (se prueba en tests/run.js).
 */
import type { ExerciseLog, Session, SetLog } from '../store';
import type { WsState } from './webSession';
import type { LogEntry } from './webLog';

/** Solo lo hecho; el mismo ejercicio dos veces (p. ej. tras "Cambiar") se une. */
export function wsExercises(s: WsState): ExerciseLog[] {
  const byId = new Map<string, ExerciseLog>();
  for (const e of s.ex) {
    // R-214: el calentamiento no cuenta en el historial (ni en récords ni en series de la semana).
    const done = e.sets.filter((x) => x.done_at && !x.warm);
    if (!done.length) continue;
    const sets: SetLog[] = done.map((x) =>
      e.cardio
        ? { reps: 0, weight_kg: 0, duration_min: x.min || 0, done: true }
        : { reps: Math.max(0, x.reps), weight_kg: e.bodyweight ? 0 : Math.max(0, x.kg), done: true },
    );
    const prev = byId.get(e.id);
    if (prev) prev.sets.push(...sets);
    else byId.set(e.id, { exercise_id: e.id, sets });
  }
  return [...byId.values()];
}

/** Minutos de la sesión (al menos 1). */
export const wsMinutes = (s: WsState, now: number) => Math.max(1, Math.round(((s.finished ?? now) - s.started) / 60000));

/** Entreno de la web → sesión de la app (todas sus series cuentan como hechas). */
export function sessionFromEntry(e: LogEntry, id: string): Session {
  // Varias líneas del mismo ejercicio (una por peso, R-232) = un solo ejercicio.
  const byId = new Map<string, SetLog[]>();
  for (const x of e.ex) {
    const sets: SetLog[] = x.min
      ? [{ reps: 0, weight_kg: 0, duration_min: x.min, done: true }]
      : Array.from({ length: Math.max(1, x.sets) }, () => ({ reps: x.reps, weight_kg: x.kg, done: true }));
    byId.set(x.id, [...(byId.get(x.id) || []), ...sets]);
  }
  return {
    id,
    date: e.date,
    type: 'training',
    duration_min: e.min || null,
    exercises: [...byId].map(([exercise_id, sets]) => ({ exercise_id, sets })),
    ...(e.extra ? { extra_mile: true } : {}),
    created_at: `${e.date}T12:00:00.000Z`,
  };
}

/** Huella de un entreno: fecha + lo hecho (nº de series, reps y kg de la última, o minutos). */
export function sessionKey(s: Pick<Session, 'date' | 'exercises'>): string {
  const ex = s.exercises
    .map((e) => {
      const last = e.sets[e.sets.length - 1];
      if (!last) return e.exercise_id;
      return last.duration_min ? `${e.exercise_id}:${last.duration_min}min` : `${e.exercise_id}:${e.sets.length}x${last.reps}@${last.weight_kg}`;
    })
    .sort()
    .join(',');
  return `${s.date}|${ex}`;
}

/** Importados que todavía no están (ni en el historial ni repetidos entre sí). */
export function newImports(existing: Session[], incoming: Session[]): Session[] {
  const seen = new Set(existing.map(sessionKey));
  const out: Session[] = [];
  for (const s of incoming) {
    const k = sessionKey(s);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(s);
  }
  return out;
}
