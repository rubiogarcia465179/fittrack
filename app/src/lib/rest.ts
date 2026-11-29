/**
 * Descanso que se adapta (R-208, usuario 2026-11-28: "adapta el descanso al
 * peso, al tiempo de la sesión, al objetivo…").
 *
 * Al crear el entreno (`planRest`), cada ejercicio parte del descanso del
 * objetivo (`GOAL_REST`, con sus fuentes) y se ajusta por:
 *  - la carga: series pesadas (≤ 5 reps o ≥ 85 % de tu 1RM) +45 s; ≥ 75 % +15 s;
 *  - el movimiento: multiarticular (press, sentadilla, remo…) +15 s; aislado −15 s;
 *  - la energía: "Cansadísimo" +15 s.
 * En la sesión (`liveRest`), tras cada serie:
 *  - si hiciste menos reps de las previstas, +15 s para recuperar;
 *  - si vas tarde para el tiempo elegido, el descanso baja hasta un 30 %
 *    (nunca por debajo del suelo seguro: 45 s en series pesadas, 30 s el resto).
 * Siempre en pasos de 15 s, entre 30 y 240 s. Cada descanso lleva su motivo
 * (`why`), que la sesión muestra en una línea ("Serie pesada").
 */
import type { Goal } from './types';
import { COMPOUND_RE, VARIANT_RE } from './workout';

/**
 * Descanso de partida por objetivo, según la evidencia (usuario 2026-11-28:
 * "que el descanso sea científicamente el mejor para el objetivo"):
 *  - Fuerza: 3–5 min en multiarticulares pesados (NSCA, Essentials of Strength
 *    Training and Conditioning, 4.ª ed.: 2–5 min; Schoenfeld et al. 2016, JSCR
 *    30(7): 3 min > 1 min en fuerza e hipertrofia) → 180 s, +45 pesada, +15 multi = 4 min.
 *  - Músculo: > 60 s, mejor 90–120 s (Grgic et al. 2017, Eur J Sport Sci;
 *    Singer et al. 2024, Front Sports Act Living) → 105 s: multi 2 min, aislado 1:30.
 *  - Definición / perder grasa o peso: conservar el músculo manda (no hay
 *    evidencia de que descansar menos queme más grasa) → 60–75 s, más denso.
 *  - Resistencia muscular: ≤ 30–60 s (NSCA) → 30 s.
 *  - Abdominales: 45 s.
 */
export const GOAL_REST: Record<Goal, number> = {
  strength: 180,
  build_muscle: 105,
  definition: 75,
  lose_fat: 60,
  lose_weight: 60,
  endurance: 30,
  abs: 45,
};

export type RestWhy = 'goal' | 'heavy' | 'compound' | 'light' | 'tired' | 'missed' | 'late';

export const REST_MIN = 30;
export const REST_MAX = 240;
const step = (s: number) => Math.round(s / 15) * 15;
const clamp = (s: number) => Math.min(REST_MAX, Math.max(REST_MIN, step(s)));

export interface RestExercise {
  name_en: string;
  muscle_group: string;
  equipment: string;
}

/** Fracción del 1RM que supone `kg` (null si no hay 1RM o va sin carga). */
export function loadShare(kg: number, oneRm: number | null | undefined): number | null {
  return kg > 0 && oneRm && oneRm > 0 ? kg / oneRm : null;
}

/** Descanso de partida de un ejercicio y su motivo principal. */
export function planRest(
  e: RestExercise,
  opts: { goals: Goal[]; reps: number; kg: number; oneRm?: number | null; tired?: boolean },
): { sec: number; why: RestWhy } {
  const goals: Goal[] = opts.goals.length ? opts.goals : ['build_muscle'];
  // Varios objetivos: manda el que pide más descanso para el ejercicio pesado
  // (fuerza) y, si no, la media (p. ej. músculo + abdominales).
  const base = goals.includes('strength') ? GOAL_REST.strength : goals.reduce((a, g) => a + GOAL_REST[g], 0) / goals.length;
  let sec = base;
  let why: RestWhy = 'goal';
  const share = loadShare(opts.kg, opts.oneRm);
  const compound = COMPOUND_RE.test(e.name_en) && !VARIANT_RE.test(e.name_en) && e.muscle_group !== 'core';
  if (opts.kg > 0 && (opts.reps <= 5 || (share !== null && share >= 0.85))) {
    sec += 45;
    why = 'heavy';
  } else if (share !== null && share >= 0.75) {
    sec += 15;
    why = 'heavy';
  }
  if (compound) {
    sec += 15;
    if (why === 'goal') why = 'compound';
  } else if (e.muscle_group === 'arms' || e.muscle_group === 'core' || e.equipment === 'bodyweight') {
    sec -= 15;
    if (why === 'goal') why = 'light';
  }
  if (opts.tired) {
    sec += 15;
    if (why === 'goal') why = 'tired';
  }
  return { sec: clamp(sec), why };
}

/**
 * Descanso tras una serie hecha. `base`: el del plan. `planned`/`done`: reps.
 * `minutesLeft`: lo que queda del tiempo elegido (null = sin límite);
 * `workLeftMin`: lo que queda por hacer contando descansos de plan.
 */
export function liveRest(
  base: number,
  baseWhy: RestWhy,
  opts: { planned: number; done: number; heavy?: boolean; minutesLeft?: number | null; workLeftMin?: number },
): { sec: number; why: RestWhy } {
  let sec = base;
  let why = baseWhy;
  if (opts.done > 0 && opts.done < opts.planned) {
    sec += 15;
    why = 'missed';
  }
  if (opts.minutesLeft != null && opts.workLeftMin != null && opts.workLeftMin > opts.minutesLeft + 1) {
    // Vas tarde: hasta un 30 % menos, proporcional a lo que falta.
    const over = Math.min(1, (opts.workLeftMin - opts.minutesLeft) / Math.max(5, opts.minutesLeft));
    const floor = opts.heavy || baseWhy === 'heavy' ? 45 : REST_MIN;
    const shorter = Math.max(floor, sec * (1 - 0.3 * over));
    if (step(shorter) < sec) {
      sec = shorter;
      why = 'late';
    }
  }
  return { sec: clamp(sec), why };
}

/** Segundos de trabajo de una serie: ~3 s por repetición, entre 30 y 75 s (plan y sesión, la misma cuenta). */
export const workSec = (reps: number) => Math.min(75, Math.max(30, reps * 3));
/** Descanso tras una serie ligera del principio (s). */
export const LIGHT_REST = 60;

/**
 * Último recurso al crear el entreno (R-233): si ni quitando series cabe en el
 * tiempo, TODOS los descansos bajan en la misma proporción (con su suelo). Así
 * los ejercicios grandes siguen descansando más (antes se recortaba siempre el
 * más largo y todo acababa en ~1:30).
 */
export function fitRests<T extends { rest_sec: number; rest_why?: RestWhy }>(rows: T[], targetMin: number, estimate: (rows: T[]) => number): T[] {
  let out = rows.map((r) => ({ ...r }));
  for (let pct = 95; estimate(out) > targetMin && pct >= 10; pct -= 5) {
    out = rows.map((r) => {
      const floor = r.rest_why === 'heavy' ? 45 : REST_MIN;
      const sec = Math.min(r.rest_sec, Math.max(floor, step((r.rest_sec * pct) / 100)));
      return sec < r.rest_sec ? { ...r, rest_sec: sec, rest_why: r.rest_why === 'heavy' ? ('heavy' as const) : ('late' as const) } : { ...r };
    });
  }
  return out;
}
