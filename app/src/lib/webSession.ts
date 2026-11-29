/**
 * Web pública (R-152): seguir la sesión creada en la web, sin guardar nada.
 * Estado puro y funciones sin efectos (se prueban en tests/run.js):
 * una serie cada vez → "Serie hecha" → descanso con cuenta atrás → siguiente.
 * Los tiempos son marcas de Date.now() (ms); la pantalla solo los pinta.
 */
import { liveRest, type RestWhy } from './rest';
export interface WsSet {
  reps: number;
  /** Reps previstas al crear la sesión (R-208: si haces menos, descansas más). */
  plan?: number;
  /** Serie de calentamiento (R-214): más ligera, descanso corto, no se guarda en el historial. */
  warm?: boolean;
  kg: number;
  /** Cardio: minutos (reps y kg = 0). */
  min?: number;
  done_at?: number;
}
export interface WsExercise {
  id: string;
  rest: number; // s
  cardio: boolean;
  /** Sin carga: no se muestra el peso. */
  bodyweight: boolean;
  /** Aguante: `reps` son segundos (cuenta atrás en la sesión). */
  hold?: boolean;
  sets: WsSet[];
  /** Añadido con "Extra mile" (R-172). */
  extra?: boolean;
  /** Motivo del descanso de este ejercicio (R-208). */
  restWhy?: RestWhy;
}
export interface WsState {
  started: number;
  ex: WsExercise[];
  /** Fin del descanso en curso (ms) o null. */
  restUntil: number | null;
  finished: number | null;
  /** Minutos elegidos para la sesión (R-208: si vas tarde, descansos algo más cortos). */
  target?: number;
  /** Motivo del descanso en curso (R-208), para la línea bajo la cuenta atrás. */
  restWhy?: RestWhy;
  /** R-220: entreno libre, decidido sobre la marcha (sin plan): al acabar una serie no termina; eliges. */
  free?: boolean;
}

export interface WsPlanRow {
  exercise_id: string;
  sets: number;
  reps: number;
  rest_sec: number;
  recommended_weight_kg: number;
  rest_why?: RestWhy;
}

export type WsInfo = (id: string) => { cardio: boolean; bodyweight: boolean; hold?: boolean };

/** Una fila del plan → ejercicio de la sesión. */
export function exerciseFromRow(r: WsPlanRow, info: WsInfo, cardioMin: number): WsExercise {
  const { cardio, bodyweight, hold } = info(r.exercise_id);
  return {
    id: r.exercise_id,
    ...(hold && !cardio ? { hold: true } : {}),
    rest: r.rest_sec,
    ...(r.rest_why ? { restWhy: r.rest_why } : {}),
    cardio,
    bodyweight: bodyweight || cardio,
    sets: cardio
      ? [{ reps: 0, kg: 0, min: cardioMin }]
      : Array.from({ length: Math.max(1, r.sets) }, () => ({ reps: r.reps, plan: r.reps, kg: bodyweight ? 0 : r.recommended_weight_kg })),
  };
}

export function startSession(rows: WsPlanRow[], info: WsInfo, cardioMin: number, now: number, target?: number): WsState {
  return { started: now, restUntil: null, finished: null, ex: rows.map((r) => exerciseFromRow(r, info, cardioMin)), ...(target ? { target } : {}) };
}

/**
 * "Extra mile" (R-172): con la sesión terminada, un ejercicio más. La sesión
 * sigue (mismo reloj) y el ejercicio queda marcado como extra.
 */
export function addExtra(s: WsState, ex: WsExercise): WsState {
  return { ...s, finished: null, restUntil: null, ex: [...s.ex, { ...ex, extra: true }] };
}
/** ¿Se hizo al menos una serie del ejercicio extra? */
export const extraDone = (s: WsState) => s.ex.some((e) => e.extra && e.sets.some((x) => x.done_at));

/** Ejercicio de la última serie hecha (para saber si el descanso cambia de ejercicio). */
export function lastDoneEi(s: WsState): number | null {
  let best: { ei: number; at: number } | null = null;
  s.ex.forEach((e, ei) => e.sets.forEach((x) => {
    if (x.done_at && (!best || x.done_at >= best.at)) best = { ei, at: x.done_at };
  }));
  return best ? (best as { ei: number }).ei : null;
}

/** Pone un valor en la serie actual y en las que quedan de ese ejercicio. */
export function setField(s: WsState, field: 'reps' | 'kg' | 'min', value: number): WsState {
  const c = current(s);
  if (!c) return s;
  const v = Math.max(field === 'kg' ? 0 : 1, Math.round(value * 100) / 100);
  // R-214: cambiar una serie de calentamiento solo cambia esa (no el peso de trabajo).
  const warm = !!s.ex[c.ei].sets[c.si].warm;
  return { ...s, ex: s.ex.map((e, ei) => (ei !== c.ei ? e : { ...e, sets: e.sets.map((x, si) => ((warm ? si === c.si : si >= c.si) ? { ...x, [field]: v } : x)) })) };
}

/** Aguante terminado antes: guarda los segundos aguantados SOLO en esta serie (las siguientes siguen con su plan). */
export function holdHeld(s: WsState, sec: number): WsState {
  const c = current(s);
  if (!c) return s;
  const v = Math.max(1, Math.round(sec));
  return { ...s, ex: s.ex.map((e, ei) => (ei !== c.ei ? e : { ...e, sets: e.sets.map((x, si) => (si === c.si ? { ...x, reps: v } : x)) })) };
}

/** La serie que toca: el primer ejercicio con una serie sin hacer. null = todo hecho. */
export function current(s: WsState): { ei: number; si: number } | null {
  for (let ei = 0; ei < s.ex.length; ei++) {
    const si = s.ex[ei].sets.findIndex((x) => !x.done_at);
    if (si >= 0) return { ei, si };
  }
  return null;
}

export const totalSets = (s: WsState) => s.ex.reduce((a, e) => a + e.sets.length, 0);
export const doneSets = (s: WsState) => s.ex.reduce((a, e) => a + e.sets.filter((x) => x.done_at).length, 0);

/** Marca la serie actual como hecha. Si quedan más, empieza el descanso; si no, termina. */
export function completeSet(s: WsState, now: number): WsState {
  const c = current(s);
  if (!c) return s;
  const ex = s.ex.map((e, ei) =>
    ei !== c.ei ? e : { ...e, sets: e.sets.map((x, si) => (si === c.si ? { ...x, done_at: now } : x)) },
  );
  const next: WsState = { ...s, ex };
  if (!current(next)) {
    // R-220: entreno libre: descanso del ejercicio y a elegir (otra serie, otro ejercicio o terminar).
    if (s.free) {
      const e0 = s.ex[c.ei];
      return { ...next, restUntil: e0.cardio ? null : now + (e0.sets[c.si].warm ? 60 : e0.rest) * 1000, restWhy: e0.restWhy || 'goal' };
    }
    return { ...next, restUntil: null, finished: now };
  }
  // R-208: el descanso se adapta a lo que pasó (reps falladas) y al tiempo que queda.
  const e = s.ex[c.ei];
  const done = e.sets[c.si];
  // R-214: tras un calentamiento, 1 minuto (ni objetivo ni carga: aún no es la serie de verdad).
  if (done.warm) return { ...next, restUntil: now + 60 * 1000, restWhy: 'warm' };
  const left = s.target ? s.target - (now - s.started) / 60000 : null;
  const r = liveRest(e.rest, e.restWhy || 'goal', {
    planned: done.plan ?? done.reps,
    done: done.reps,
    minutesLeft: left,
    workLeftMin: workLeftMin(next),
  });
  return { ...next, restUntil: now + r.sec * 1000, restWhy: r.why };
}

/** Minutos que faltan por hacer (≈ 40 s por serie + su descanso; cardio, sus minutos). */
export function workLeftMin(s: WsState): number {
  let sec = 0;
  for (const e of s.ex) for (const x of e.sets) if (!x.done_at) sec += e.cardio ? (x.min || 0) * 60 : 40 + e.rest;
  return sec / 60;
}

/** Segundos de descanso que quedan (0 = no hay descanso). */
export function restLeft(s: WsState, now: number): number {
  return s.restUntil ? Math.max(0, Math.ceil((s.restUntil - now) / 1000)) : 0;
}
export const addRest = (s: WsState, sec: number, now: number): WsState =>
  s.restUntil ? { ...s, restUntil: Math.max(s.restUntil, now) + sec * 1000 } : s;
export const skipRest = (s: WsState): WsState => ({ ...s, restUntil: null });

/**
 * Ajusta reps / kg / min de la serie actual; el cambio pasa también a las
 * series que quedan de ese ejercicio (si el peso era mucho, lo es en todas).
 */
export function adjust(s: WsState, field: 'reps' | 'kg' | 'min', delta: number): WsState {
  const c = current(s);
  if (!c) return s;
  const step = (v: number) => {
    const n = Math.round((v + delta) * 10) / 10;
    return Math.max(field === 'kg' ? 0 : 1, n);
  };
  const ex = s.ex.map((e, ei) =>
    ei !== c.ei ? e : { ...e, sets: e.sets.map((x, si) => (si >= c.si ? { ...x, [field]: step((x[field] as number) || 0) } : x)) },
  );
  return { ...s, ex };
}

/** Terminar antes de tiempo: lo hecho queda en el resumen. */
export const endNow = (s: WsState, now: number): WsState => ({ ...s, restUntil: null, finished: now });

/** "1:05", "12:34", "1:02:03". */
export function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/**
 * Cambiar un ejercicio por otro parecido (R-177). Si ya había series hechas,
 * esas se quedan con el original (cuentan) y el nuevo hereda las que faltan.
 */
export function swapExercise(s: WsState, ei: number, repl: WsExercise): WsState {
  const old = s.ex[ei];
  if (!old) return s;
  const done = old.sets.filter((x) => x.done_at);
  const left = old.sets.length - done.length;
  if (left <= 0) return s;
  const fresh: WsExercise = { ...repl, extra: old.extra, sets: Array.from({ length: left }, (_, i) => ({ ...repl.sets[Math.min(i, repl.sets.length - 1)], done_at: undefined })) };
  const ex = done.length
    ? [...s.ex.slice(0, ei), { ...old, sets: done }, fresh, ...s.ex.slice(ei + 1)]
    : [...s.ex.slice(0, ei), fresh, ...s.ex.slice(ei + 1)];
  return { ...s, ex };
}

/** Mover un ejercicio de `from` a `to` (R-176). Lo ya terminado no se mueve. */
export function moveExercise(s: WsState, from: number, to: number): WsState {
  if (from === to || !s.ex[from] || to < 0 || to >= s.ex.length) return s;
  if (s.ex[from].sets.every((x) => x.done_at)) return s;
  const ex = s.ex.slice();
  const [it] = ex.splice(from, 1);
  ex.splice(to, 0, it);
  return { ...s, ex };
}

/** "Hacerlo más tarde": el ejercicio pasa al final (máquina ocupada). */
export const laterExercise = (s: WsState, ei: number): WsState => moveExercise(s, ei, s.ex.length - 1);

/**
 * Calentamiento automático (R-214, idea aceptada 2026-11-28): el primer
 * ejercicio con carga de la sesión (≥ 10 kg) empieza con 2 series ligeras,
 * 8 reps al 50 % y 4 al 75 % del peso de trabajo (pesos estándar con `snap`).
 * Pocas reps: calentar sin cansar. Se omite una serie si el redondeo la deja
 * igual que la anterior o que la de trabajo.
 */
/**
 * Calentamiento (R-214) junto con el primer ejercicio (usuario 2026-11-28): las
 * series ligeras van al principio del primer ejercicio con peso (sin cardio ni
 * peso corporal), nunca a uno posterior. Si ese es ligero (< 20 kg), no hace falta.
 */
/** Por debajo de esto (una barra olímpica vacía) no hace falta calentar con series ligeras. */
export const WARMUP_MIN_KG = 20;

export function warmupFor(work: number, snap: (kg: number) => number): WsSet[] {
  const warm: WsSet[] = [];
  if (work < WARMUP_MIN_KG) return warm;
  for (const [pct, reps] of [[0.5, 8], [0.75, 4]] as const) {
    const kg = snap(work * pct);
    if (kg > 0 && kg < work && !warm.some((w) => w.kg === kg)) warm.push({ reps, plan: reps, kg, warm: true });
  }
  return warm;
}

export function addWarmup(s: WsState, snap: (id: string, kg: number) => number): WsState {
  const ei = s.ex.findIndex((e) => !e.cardio && !e.bodyweight && !e.hold);
  if (ei < 0) return s;
  const e = s.ex[ei];
  if (e.sets.some((x) => x.warm || x.done_at)) return s;
  const warm = warmupFor(e.sets[0]?.kg ?? 0, (kg) => snap(e.id, kg));
  if (!warm.length) return s;
  return { ...s, ex: s.ex.map((x, i) => (i === ei ? { ...x, sets: [...warm, ...x.sets] } : x)) };
}

/** Series de trabajo (sin calentamiento): total y hechas, para el contador de arriba. */
export const workTotal = (s: WsState) => s.ex.reduce((a, e) => a + e.sets.filter((x) => !x.warm).length, 0);
export const workDone = (s: WsState) => s.ex.reduce((a, e) => a + e.sets.filter((x) => !x.warm && x.done_at).length, 0);

/** Posición de una serie sin contar el calentamiento: { warm, n, total }. */
export function setPos(e: WsExercise, si: number): { warm: boolean; n: number; total: number } {
  const w = e.sets.filter((x) => x.warm).length;
  const isWarm = !!e.sets[si]?.warm;
  return isWarm ? { warm: true, n: si + 1, total: w } : { warm: false, n: si + 1 - w, total: e.sets.length - w };
}

// ---------- R-220: entreno libre ----------

/** Empieza un entreno libre (vacío). */
export function startFree(now: number, target?: number): WsState {
  return { started: now, restUntil: null, finished: null, ex: [], free: true, ...(target ? { target } : {}) };
}

/** Otra serie del último ejercicio (mismas reps y peso que la última). */
export function addSet(s: WsState): WsState {
  if (!s.ex.length) return s;
  const ei = s.ex.length - 1;
  const e = s.ex[ei];
  const last = e.sets[e.sets.length - 1];
  const set: WsSet = { reps: last.reps, plan: last.plan ?? last.reps, kg: last.kg, ...(last.min ? { min: last.min } : {}) };
  return { ...s, ex: s.ex.map((x, i) => (i === ei ? { ...x, sets: [...x.sets, set] } : x)) };
}

/** El siguiente ejercicio elegido (con una serie; luego "Otra serie"). */
export function addFree(s: WsState, ex: WsExercise): WsState {
  return { ...s, ex: [...s.ex, { ...ex, sets: ex.sets.slice(0, 1) }] };
}
