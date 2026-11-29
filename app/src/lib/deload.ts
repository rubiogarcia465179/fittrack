/**
 * Semana de descarga sugerida desde tus datos (R-216, idea aceptada
 * 2026-11-28). Una semana más ligera (menos series, un poco menos de peso)
 * deja que el cuerpo se recupere y vuelva más fuerte. Se sugiere, nunca se
 * impone, solo con una de estas señales reales:
 *  - 'drop': en las 2 últimas semanas tu 1RM estimado bajó ≥ 5 % en al menos
 *    2 ejercicios (y en la mitad o más de los que se pueden comparar con las
 *    4 semanas anteriores);
 *  - 'streak': 6 semanas seguidas con 3 o más entrenos, sin ninguna ligera.
 * Nada si la semana pasada ya fue ligera (≤ 1 entreno) o si se aplazó.
 * Descarga = una serie menos por ejercicio (mínimo 2) y −10 % de peso.
 */
import type { Session } from '../store';
import { oneRm } from './gym';

export interface DeloadAdvice {
  why: 'drop' | 'streak';
  /** 'drop': ejercicios que bajaron; 'streak': semanas seguidas. */
  n: number;
}

const DAY = 86400000;
// En UTC: los cambios de hora (marzo/octubre) no descuadran las semanas.
const toDay = (iso: string) => Date.parse(iso + 'T00:00:00Z');

/** Lunes (yyyy-mm-dd) de la semana de `iso`. */
function weekKey(iso: string): number {
  const d = new Date(toDay(iso));
  const dow = (d.getUTCDay() + 6) % 7;
  return toDay(iso) - dow * DAY;
}

export function deloadAdvice(sessions: Session[], today: string): DeloadAdvice | null {
  const train = sessions.filter((s) => s.type !== 'stretch' && s.type !== 'benchmark' && s.date <= today);
  if (train.length < 6) return null;
  const t0 = toDay(today);
  // Sesiones por semana (lunes → nº).
  const perWeek = new Map<number, number>();
  for (const s of train) perWeek.set(weekKey(s.date), (perWeek.get(weekKey(s.date)) || 0) + 1);
  const thisWeek = weekKey(today);
  const lastWeek = thisWeek - 7 * DAY;
  if ((perWeek.get(lastWeek) || 0) <= 1) return null;

  // Señal 1: caída de rendimiento.
  const best = new Map<string, { recent: number; before: number }>();
  for (const s of train) {
    const d = (t0 - toDay(s.date)) / DAY;
    if (d > 42) continue;
    for (const ex of s.exercises) {
      const e1 = Math.max(0, ...ex.sets.filter((x) => x.weight_kg > 0 && x.reps > 0).map((x) => oneRm(x.weight_kg, x.reps)));
      if (!e1) continue;
      const b = best.get(ex.exercise_id) || { recent: 0, before: 0 };
      if (d <= 14) b.recent = Math.max(b.recent, e1);
      else b.before = Math.max(b.before, e1);
      best.set(ex.exercise_id, b);
    }
  }
  const compared = [...best.values()].filter((b) => b.recent > 0 && b.before > 0);
  const drops = compared.filter((b) => b.recent <= b.before * 0.95).length;
  if (drops >= 2 && drops * 2 >= compared.length) return { why: 'drop', n: drops };

  // Señal 2: 6 semanas duras seguidas (contando la pasada hacia atrás).
  let streak = 0;
  for (let w = lastWeek; (perWeek.get(w) || 0) >= 3; w -= 7 * DAY) streak++;
  if (streak >= 6) return { why: 'streak', n: streak };
  return null;
}

/** Aplica la descarga a un plan: −1 serie (mín. 2) y −10 % de peso (luego se redondea a discos). */
export function applyDeload<T extends { sets: number; recommended_weight_kg: number }>(rows: T[]): T[] {
  return rows.map((r) => ({ ...r, sets: Math.max(2, r.sets - 1), recommended_weight_kg: Math.round(r.recommended_weight_kg * 0.9 * 10) / 10 }));
}
