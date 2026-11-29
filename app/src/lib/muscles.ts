/**
 * Progreso por músculo (R-211, usuario 2026-11-28: "un dashboard con el
 * progreso de cada músculo… siguiendo a Steve Jobs, sin que la app pierda el foco").
 *
 * Una fila por músculo, tres datos reales y nada más:
 *  - fuerza: tu 1RM estimado (mejor serie, Epley) de las últimas 4 semanas
 *    frente a las 4 anteriores, por ejercicio, y la mediana de esos cambios
 *    (un ejercicio raro no tuerce el músculo). Sin ejercicios en las dos
 *    ventanas: null ("aún no hay datos"), nunca un número inventado;
 *  - series esta semana (7 días), junto a la referencia de 10 por semana
 *    (Schoenfeld et al. 2017, J Sports Sci: ≥ 10 series semanales por músculo
 *    dan más hipertrofia que < 5);
 *  - días desde la última vez (aviso sereno a partir de 10).
 * Sin cardio ni estiramientos.
 */
import type { Session } from '../store';
import { oneRm } from './gym';

export const MUSCLES = ['chest', 'back', 'legs', 'shoulders', 'arms', 'core'] as const;
export type Muscle = (typeof MUSCLES)[number];
export const WEEKLY_SETS_REF = 10;
export const NEGLECT_DAYS = 10;
const WINDOW = 28;

export interface ExerciseTrend {
  id: string;
  now: number;
  before: number | null;
  change: number | null;
}

export interface MuscleRow {
  muscle: Muscle;
  change: number | null;
  /** Ejercicios con datos en las dos ventanas (base del cambio). */
  compared: number;
  weekSets: number;
  lastDays: number | null;
  exercises: ExerciseTrend[];
}

const days = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00') - Date.parse(a + 'T00:00:00')) / 86400000);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function muscleProgress(sessions: Session[], groupOf: (id: string) => string | undefined, today: string): MuscleRow[] {
  const best = new Map<string, { now: number; before: number }>();
  const week = new Map<string, number>();
  const last = new Map<string, number>();
  for (const s of sessions) {
    if (s.type === 'stretch') continue;
    const d = days(s.date, today);
    if (d < 0) continue;
    for (const ex of s.exercises) {
      const g = groupOf(ex.exercise_id);
      if (!g || !(MUSCLES as readonly string[]).includes(g)) continue;
      const sets = ex.sets.filter((x) => x.reps > 0 && !x.duration_min);
      if (!sets.length) continue;
      last.set(g, Math.min(last.get(g) ?? Infinity, d));
      if (d < 7) week.set(g, (week.get(g) || 0) + sets.length);
      const e1 = Math.max(0, ...sets.map((x) => (x.weight_kg > 0 ? oneRm(x.weight_kg, x.reps) : 0)));
      if (e1 <= 0 || d >= 2 * WINDOW) continue;
      const b = best.get(ex.exercise_id) || { now: 0, before: 0 };
      if (d < WINDOW) b.now = Math.max(b.now, e1);
      else b.before = Math.max(b.before, e1);
      best.set(ex.exercise_id, b);
    }
  }
  return MUSCLES.map((m) => {
    const exercises: ExerciseTrend[] = [...best.entries()]
      .filter(([id, b]) => groupOf(id) === m && b.now > 0)
      .map(([id, b]) => ({ id, now: Math.round(b.now * 10) / 10, before: b.before > 0 ? Math.round(b.before * 10) / 10 : null, change: b.before > 0 ? b.now / b.before - 1 : null }))
      .sort((a, b) => b.now - a.now);
    const changes = exercises.filter((x) => x.change !== null).map((x) => x.change as number);
    return {
      muscle: m,
      change: changes.length ? median(changes) : null,
      compared: changes.length,
      weekSets: week.get(m) || 0,
      lastDays: last.has(m) ? (last.get(m) as number) : null,
      exercises,
    };
  });
}

/** "+6 %", "−3 %", "=" (menos de 1 %). */
export function fmtChange(c: number, lang: string): string {
  const n = Math.round(Math.abs(c) * 100);
  if (n < 1) return '=';
  return `${c > 0 ? '+' : '−'}${n}${lang === 'en' ? '' : ' '}%`;
}
