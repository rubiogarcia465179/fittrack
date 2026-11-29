/**
 * Peso que se adapta entre series (R-232, usuario 2026-11-29): "si cumplo las
 * reps, aumentar peso en la siguiente; si no, no […] lo más cerca posible del
 * fallo, pero sin alcanzarlo". Sin preguntar nada: el margen (reps que te
 * quedarían) se ESTIMA con las series ya hechas hoy de ese ejercicio. Es una
 * estimación, no una medida: el peso siempre se puede cambiar a mano.
 *
 * Margen, recalculado desde cero con las series hechas (sin las ligeras):
 *  - empieza en 3 (2 si hoy ya subiste respecto a la última sesión);
 *  - reps cumplidas: +1, y +1 por cada rep de más;
 *  - reps falladas: 0 (has llegado a tu límite de hoy);
 *  - subir de peso gasta las reps que cuesta ese salto (Epley); bajar, las devuelve.
 * Tras cada serie:
 *  - cumplida y el margen paga el siguiente peso que existe → sube UN escalón
 *    (nunca hasta un peso con el que ya fallaste hoy);
 *  - cumplida sin margen, o falta 1 rep → mismo peso;
 *  - faltan 2 o más → baja un escalón.
 */
import type { WsState } from './webSession';

export type LoadWhy = 'up' | 'same' | 'down';
export interface LoadSet {
  kg: number;
  reps: number;
  plan: number;
}
export interface LoadSteps {
  next: (kg: number) => number;
  prev: (kg: number) => number;
}

export const START_MARGIN = 3;

/** Reps que cuesta pasar de `from` a `to` kg haciendo `reps` (Epley: 1RM = kg × (1 + reps / 30)). */
export const repsCost = (from: number, to: number, reps: number) => (from > 0 && to > 0 ? (30 + reps) * (1 - from / to) : 0);

/** Margen estimado (en reps) tras las series hechas. */
export function marginAfter(done: LoadSet[], start = START_MARGIN): number {
  let m = start;
  done.forEach((x, i) => {
    if (i > 0) m -= repsCost(done[i - 1].kg, x.kg, x.plan);
    m = x.reps >= x.plan ? Math.max(0, m) + 1 + (x.reps - x.plan) : 0;
  });
  return m;
}

/** Peso de la siguiente serie. `raise: false` (cansado o semana ligera): nunca sube. */
export function nextLoad(done: LoadSet[], steps: LoadSteps, opts: { raise: boolean; start?: number }): { kg: number; why: LoadWhy } | null {
  const last = done[done.length - 1];
  if (!last || !(last.kg > 0) || !(last.plan > 0)) return null;
  const same = { kg: last.kg, why: 'same' as const };
  if (last.reps < last.plan) {
    const down = steps.prev(last.kg);
    return last.plan - last.reps >= 2 && down > 0 && down < last.kg ? { kg: down, why: 'down' } : same;
  }
  const up = steps.next(last.kg);
  if (!opts.raise || !(up > last.kg)) return same;
  if (done.some((x) => x.reps < x.plan && x.kg <= up)) return same;
  return marginAfter(done, opts.start) >= repsCost(last.kg, up, last.plan) ? { kg: up, why: 'up' } : same;
}

/**
 * Aplica el peso a las series que quedan del ejercicio `ei` y les devuelve su
 * objetivo de reps (lo que apuntaste en la última era el resultado, no el plan).
 * Solo si la sesión lo pide (`adapt`): el test de marcas no se toca.
 */
export function adaptLoad(s: WsState, ei: number, steps: LoadSteps): WsState {
  const { loadWhy: _old, ...base } = s;
  const e = s.ex[ei];
  if (!s.adapt || !e || e.cardio || e.bodyweight || e.hold) return base;
  const done = e.sets.filter((x) => x.done_at && !x.warm).map((x) => ({ kg: x.kg, reps: x.reps, plan: x.plan ?? x.reps }));
  if (!done.length || !e.sets.some((x) => !x.done_at)) return base;
  const r = nextLoad(done, steps, { raise: s.adapt === 'full', start: e.raised ? START_MARGIN - 1 : START_MARGIN });
  // Sin peso (0 kg) no hay nada que subir, pero la siguiente serie vuelve igual a su objetivo.
  return {
    ...base,
    // Solo se dice cuando el peso cambia (R-237): "mismo peso" no aporta nada.
    ...(!r || r.why === 'same' ? {} : { loadWhy: r.why }),
    ex: s.ex.map((x, i) => (i !== ei ? x : { ...x, sets: x.sets.map((y) => (y.done_at || y.warm ? y : { ...y, kg: r ? r.kg : y.kg, reps: y.plan ?? y.reps })) })),
  };
}
