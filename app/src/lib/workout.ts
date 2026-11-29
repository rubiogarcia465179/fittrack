/**
 * FitTrack — generación inteligente de entrenamientos (lógica pura, sin
 * plataforma). Cubre:
 *   - Benchmark: 1RM estimado (Epley) y pesos recomendados por reps/intensidad.
 *   - Generación personalizada: grupo, duración, experiencia, intensidad,
 *     modo de equipamiento e historial reciente.
 *   - Reemplazo de ejercicios con equipamiento ocupado: mismas fibras,
 *     patrón similar, respetando el modo y sin reutilizar peso ciegamente.
 *
 * Sin `seed`, la selección es determinista (relevancia → nivel → nombre):
 * tests estables. Con `seed` (R-184, la app y la web lo pasan) entra la
 * VARIEDAD: un pequeño azar reproducible entre candidatos con sentido y una
 * penalización a lo que hiciste en las últimas sesiones, para que no salgan
 * siempre los mismos ejercicios.
 */
import type { ExerciseRow, Experience, Intensity, Goal } from './types';
import { oneRm, type SessionLike } from './gym';
import { snapPlan, snapWeight } from './plates';

export type { Experience, Intensity, Goal } from './types';

export type EquipmentMode = 'full_gym' | 'dumbbells' | 'bodyweight';
/** Estado del material durante la sesión (tarea 3B). */
export type EquipmentStatus = 'available' | 'busy' | 'unavailable';

export interface BenchmarkRef {
  exercise_id: string;
  estimated_1rm: number;
}

/** Última referencia de peso/reps de un ejercicio (para escalar pesos). */
export interface RecentRow {
  exercise_id: string;
  last_weight: number;
  last_reps: number;
}

/**
 * Convierte sesiones (recientes primero) en filas de "último peso":
 * el set más pesado de la sesión más reciente de cada ejercicio.
 */
export function recentRows(sessions: SessionLike[] | null | undefined): RecentRow[] {
  const out = new Map<string, RecentRow>();
  for (const s of sessions || []) {
    for (const ex of s.exercises || []) {
      if (out.has(ex.exercise_id)) continue;
      let bestW = 0;
      let bestR = 0;
      for (const st of ex.sets || []) {
        if (st.weight_kg > 0 && st.weight_kg > bestW) {
          bestW = st.weight_kg;
          bestR = st.reps;
        }
      }
      if (bestW > 0) out.set(ex.exercise_id, { exercise_id: ex.exercise_id, last_weight: bestW, last_reps: bestR || 1 });
    }
  }
  return [...out.values()];
}

export interface WorkoutPlanExercise {
  exercise_id: string;
  sets: number;
  reps: number;
  rest_sec: number;
  recommended_weight_kg: number; // 0 = peso corporal / sin carga
  weight_source: 'benchmark' | 'history' | 'conservative' | 'bodyweight';
  /** R-208: motivo del descanso ('heavy', 'compound'…; ver lib/rest). */
  rest_why?: import('./rest').RestWhy;
  /** R-209: de dónde sale el peso del historial ('up', 'same', 'down', 'back', 'reps') y de cuántas sesiones. */
  weight_why?: import('./progression').HistoryWhy;
  weight_n?: number;
}

export interface WorkoutPlan {
  id: string;
  muscle_groups: string[];
  equipment_mode: EquipmentMode;
  exercises: WorkoutPlanExercise[];
  estimated_duration_min: number;
  experience: Experience;
  intensity: Intensity;
  goal: Goal;
  /** Todos los objetivos elegidos (R-166); `goal` es el primero. */
  goals?: Goal[];
  /** Modo "Cansadísimo" (R-168). */
  tired?: boolean;
}

/** Palabras que delatan peso corporal aunque la base lo marque "other". */
const BODY_WEIGHT_HINTS = [
  'push up', 'push-up', 'pushup', 'sit up', 'sit-up', 'situp', 'crunch',
  'plank', 'hollow', 'deadbug', 'flutter', 'leg raise', 'leg-raise',
  'mountain climber', 'jack', 'jumping jack', 'body', 'pull up', 'pull-up',
  'pullup', 'chin up', 'chin-up', 'dip', 'l hold', 'l-hold', 'full sit',
  'superman', 'bridge', 'sissy', 'pike push', 'wall pushup', 'wall push',
  'wall sit', 'crawling', 'inchworm', 'high knee', 'burpee', 'scissor', 'hindu squat', 'air squat', 'pistol', 'squat jump', 'deadhang', 'skipping', 'scapular',
];

const MACHINE_HINTS = ['machine', 'cable', 'pulley', 'lat pulldown', 'pulldown', 'rope', 'bar attachment'];
// Peso libre explícito: carga aunque el texto diga "dip under the bar" (back_squat).
const FREE_WEIGHT_HINTS = ['barbell', 'dumbbell', 'kettlebell'];

export function isBodyweightExercise(e: ExerciseRow): boolean {
  if (e.equipment === 'bodyweight') return true;
  if (e.equipment === 'barbell' || e.equipment === 'dumbbell') return false;
  const hay = [e.name_en, e.name_nl, ...((e.instructions || []).slice(0, 2))].join(' ').toLowerCase();
  if (MACHINE_HINTS.some((m) => hay.includes(m))) return false;
  // El NOMBRE manda ("Crunches" sigue siendo peso corporal aunque el texto
  // mencione una mancuerna opcional); si no, peso libre en el texto = carga.
  const name = [e.name_en, e.name_nl].join(' ').toLowerCase();
  if (BODY_WEIGHT_HINTS.some((h) => name.includes(h))) return true;
  if (FREE_WEIGHT_HINTS.some((m) => hay.includes(m))) return false;
  return BODY_WEIGHT_HINTS.some((h) => hay.includes(h));
}

/** Sin gimnasio: nada de máquinas, poleas ni barras fijas. */
const NEEDS_GYM = /machine|smith|cable|pulley|pulldown|pull down|leg curl|leg press|leg extension|hack|scott|butterfly|lever|hyperextension|roman chair/i;
/** "Sin material": tampoco barra, paralelas ni anillas (los fondos en silla sí). */
const NEEDS_BAR = /chin|pull-up|pull up|hanging|muscle.?up|deadhang|l hold|ring|braced|weighted|plate/i;
// Fondos: en paralelas o banco no; en silla sí (sin lookbehind: no todos los motores lo tienen).
const needsBar = (n: string) => NEEDS_BAR.test(n) || (/dip/i.test(n) && !/chair dip/i.test(n));
/** Demasiado técnico para un plan automático. */
const TOO_HARD = /handstand|pistol|muscle.?up|snatch|snach|clean|turkish/i;

/** Lo que el planificador puede proponer (plan y entreno libre): nada avanzado y solo lo que permite el material. */
export function plannerAllows(e: ExerciseRow, mode: EquipmentMode): boolean {
  return !(
    e.level === 'advanced' ||
    TOO_HARD.test(e.name_en) ||
    (mode !== 'full_gym' && (NEEDS_GYM.test(e.name_en) || e.equipment === 'machine' || e.equipment === 'cable')) ||
    (mode === 'bodyweight' && needsBar(e.name_en))
  );
}

/** ¿Es compatible el ejercicio con el modo de equipamiento elegido? */
export function fitsMode(e: ExerciseRow, mode: EquipmentMode): boolean {
  if (mode === 'full_gym') return true;
  const bw = isBodyweightExercise(e);
  if (mode === 'bodyweight') return bw;
  // dumbbells: mancuernas o peso corporal simple (nada de cables ni máquinas).
  return e.equipment === 'dumbbell' || bw;
}

/**
 * Peso recomendado a partir de un 1RM (benchmark o histórico).
 * Fracción del 1RM según reps objetivo e intensidad:
 *   más reps → % más bajo (volumen); intensidad alta → % más alto.
 * Devuelve 0 cuando no hay referencia (el UI permite entrada manual).
 */
export function weightFromOneRm(
  one_rm: number,
  reps: number,
  intensity: Intensity = 'moderate',
): number {
  if (!one_rm || one_rm <= 0 || !reps) return 0;
  const pct = 0.9 - Math.min(reps, 20) / 20 * 0.5; // 1 rep → 90%, 20 reps → 40%
  const adj = intensity === 'high' ? 1.05 : intensity === 'low' ? 0.92 : 1;
  return Math.max(2.5, Math.round(one_rm * pct * adj * 10) / 10);
}

/** Fracción conservadora del 1RM cuando no hay benchmark (inicio seguro).
 *  Nada de máximas: pesos bajos que se pueden ajustar con un clic. */
export function conservativeOneRm(equipment: string): number {
  switch (equipment) {
    case 'barbell': return 20;
    case 'machine': return 20;
    case 'cable': return 15;
    case 'dumbbell': return 10;
    // "Otro" que NO es peso corporal (ya se filtró antes): kettlebell, barra
    // en clasificación rara de wger… → base prudente, nunca 0 kg.
    default: return 15;
  }
}

/**
 * Esquema por OBJETIVO (series, rango de reps, descanso base).
 * El objetivo manda sobre el volumen; la intensidad ajusta el rango de reps
 * y el % de peso (vía weightFromOneRm). Cada objetivo busca una cosa distinta:
 *   fuerza -> pocas reps pesadas, descanso largo.
 *   músculo -> rango medio, descanso medio.
 *   definición -> rangos medios-alto, descanso corto.
 *   perder grasa/peso -> muchas reps, descanso muy corto, volumen global.
 *   resistencia -> reps muy altas, descanso mínimo.
 */
export const GOAL_SCHEME: Record<
  Goal,
  { sets: number; reps: [number, number]; rest: number }
> = {
  strength: { sets: 4, reps: [4, 6], rest: 150 },
  build_muscle: { sets: 3, reps: [8, 12], rest: 90 },
  definition: { sets: 3, reps: [10, 12], rest: 60 },
  lose_fat: { sets: 3, reps: [15, 20], rest: 45 },
  lose_weight: { sets: 3, reps: [12, 20], rest: 45 },
  endurance: { sets: 3, reps: [20, 25], rest: 30 },
  abs: { sets: 3, reps: [12, 20], rest: 45 },
};

/**
 * Varios objetivos a la vez (R-166): series, reps y descanso son la media de
 * los elegidos (descanso redondeado a 15 s). Con uno solo, su esquema tal cual.
 */
export function schemeFor(goals: Goal[]): { sets: number; reps: [number, number]; rest: number } {
  const gs = goals.length ? goals : (['build_muscle'] as Goal[]);
  const avg = (f: (g: Goal) => number) => gs.reduce((a, g) => a + f(g), 0) / gs.length;
  return {
    sets: Math.round(avg((g) => GOAL_SCHEME[g].sets)),
    reps: [Math.round(avg((g) => GOAL_SCHEME[g].reps[0])), Math.round(avg((g) => GOAL_SCHEME[g].reps[1]))],
    rest: Math.round(avg((g) => GOAL_SCHEME[g].rest) / 15) * 15,
  };
}

/**
 * Modo "Cansadísimo" (R-168): la sesión empieza muy ligera y el peso sube poco
 * a poco, porque el cuerpo se despierta al entrenar. Ejercicio i de n: del 60 %
 * al 85 % del peso normal; una serie menos (mínimo 2). Se aplica sobre la
 * sesión YA ordenada (el orden decide la rampa).
 */
export const TIRED_FROM = 0.6;
export const TIRED_TO = 0.85;
export function applyTired<T extends { sets: number; recommended_weight_kg: number }>(rows: T[]): T[] {
  const n = rows.length;
  return rows.map((r, i) => {
    const f = n > 1 ? TIRED_FROM + ((TIRED_TO - TIRED_FROM) * i) / (n - 1) : TIRED_FROM;
    const w = r.recommended_weight_kg > 0 ? Math.max(2.5, roundW(r.recommended_weight_kg * f)) : 0;
    return { ...r, sets: Math.max(2, r.sets - 1), recommended_weight_kg: w };
  });
}

/**
 * Ejercicios de AGUANTAR (Steve Jobs 2026-11-28): se hacen en segundos, no en
 * repeticiones ("3 × 30 s" y cuenta atrás en la sesión). Lista explícita: un
 * nombre con "plank" puede moverse (toques de hombro, up-downs).
 */
export const HOLD_IDS: ReadonlySet<string> = new Set(['plank', 'side_plank', 'reverse_plank', 'hollow_hold', 'l_hold', 'wall_squat', 'wall_handstand', 'deadhang', 'axe_hold', 'hercules_pillars']);
export const isHold = (id: string) => HOLD_IDS.has(id);
/** Segundos por serie de un aguante: 30 s; 45 s si el objetivo es resistencia. */
export function holdSeconds(goals: Goal | Goal[]): number {
  const g = typeof goals === 'string' ? [goals] : goals;
  return g.includes('endurance') ? 45 : 30;
}

/** Reps objetivo a partir del objetivo + intensidad (ajuste fino). */
export function repsForGoal(goal: Goal | Goal[], intensity: Intensity = 'moderate'): number {
  const [lo, hi] = (typeof goal === 'string' ? GOAL_SCHEME[goal] : schemeFor(goal)).reps;
  const base = Math.round((lo + hi) / 2);
  const shift = intensity === 'low' ? 2 : intensity === 'high' ? -2 : 0;
  return Math.min(30, Math.max(3, base + shift));
}

const REST_BY_EQUIP: Record<string, number> = {
  bodyweight: 45,
  dumbbell: 60,
  barbell: 90,
  machine: 75,
  cable: 75,
  other: 60,
};

function roundW(v: number): number {
  if (v <= 0) return 0;
  const step = v >= 50 ? 5 : 2.5;
  return Math.round(v / step) * step;
}

/**
 * Genera el entrenamiento. Determinista.
 * - Elige por grupo (prioridad: benchmark → histórico reciente → nivel).
 * - Peso: benchmark 1RM > último peso de la sesión previa > conservador.
 * - Duración estimada: sets×(60 s trabajo + descanso) por ejercicio.
 */
/**
 * Clave de movimiento: dos ejercicios con la misma clave son casi el mismo
 * (p. ej. "Bent Over Barbell Row" y "Bent Over Rowing" → "bent over"). Se
 * quitan el material y la postura; quedan las dos primeras palabras.
 */
const MOVE_STOP = new Set(['barbell', 'dumbbell', 'dumbbells', 'cable', 'machine', 'with', 'on', 'the', 'a', 'ez', 'bar', 'smith', 'seated', 'standing', 'one', 'arm', 'single', 'two', 'hands', 'hand']);
export function movementKey(e: { name_en: string }): string {
  const words = e.name_en
    .toLowerCase()
    .replace(/bentover/g, 'bent over')
    .replace(/[^a-z ]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !MOVE_STOP.has(w))
    .map((w) => w.replace(/(ing|s)$/, ''));
  return words.slice(0, 2).join(' ');
}

/** Multiarticulares: el primero de cada grupo, para que la sesión tenga sentido. */
/** Familias de movimiento para "Cambiar" (la primera que aparece en el nombre). */
const MOVE_FAMILIES: RegExp[] = [/curl/, /pulldown|pull down/, /pullover/, /press/, /\brow/, /raise/, /fly|flye|crossover|pec deck/, /extension/, /squat/, /lunge/, /deadlift/, /pull/, /crunch/, /plank/, /\bdip/, /kickback/, /shrug/];
/** Tríceps (frente a bíceps) dentro de "brazos". */
export const TRICEPS_RE = /tricep|dip|skull|french|kickback|pushdown|extension|close-grip|close grip/i;
/** Variantes de especialista (agarre invertido, pausa, déclive, déficit, Smith…):
 *  válidas, pero no para abrir un grupo (Jobs, Fase 27). */
export const VARIANT_RE = /reverse|deficit|decline|pause|smith|zercher|jefferson|guillotine|spoto/i;
export const COMPOUND_RE = /press|squat|deadlift|\brow|pull(?!over)|chin|\bdip|lunge|step|thrust|bridge|hack/i;

/** Azar reproducible (mulberry32 sobre un hash de la semilla): mismo seed → mismo entreno. */
export function seededRandom(seed: string | number): () => number {
  let h = 1779033703 ^ String(seed).length;
  for (const ch of String(seed)) {
    h = Math.imul(h ^ ch.charCodeAt(0), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ids hechos en las `n` sesiones más recientes (recientes primero). */
export function recentlyDoneIds(sessions: SessionLike[] | null | undefined, n = 2): string[] {
  const out = new Set<string>();
  for (const s of (sessions || []).slice(0, n)) for (const ex of s.exercises || []) out.add(ex.exercise_id);
  return [...out];
}

export function generateWorkout(opts: {
  groups: string[];
  equipment_mode: EquipmentMode;
  duration_min?: number; // objetivo aprox.
  experience: Experience;
  intensity: Intensity;
  goal?: Goal; // objetivo (por defecto: build_muscle)
  /** Varios objetivos (R-166): manda sobre `goal`. Con "abs", el core entra siempre. */
  goals?: Goal[];
  /** Modo "Cansadísimo" (R-168): ligero al principio, el peso sube poco a poco. */
  tired?: boolean;
  benchmarks?: BenchmarkRef[];
  exercises: ExerciseRow[];
  recent?: RecentRow[];
  exclude_ids?: string[];
  /** Prioridad extra por ejercicio (p. ej. la web: los clásicos con dibujo
   *  real, y entre ellos los multiarticulares primero). */
  prefer?: Record<string, number>;
  /** R-184: semilla de variedad. Sin ella, determinista. */
  seed?: string | number;
  /** Cuánto pesa el azar (por defecto 2,5 puntos de relevancia). */
  variety?: number;
  /** Ejercicios de las últimas sesiones: bajan en la lista (rotación). */
  avoid_ids?: string[];
}): WorkoutPlan {
  const goals: Goal[] = opts.goals && opts.goals.length ? opts.goals : [opts.goal || 'build_muscle'];
  const goal: Goal = goals[0];
  const scheme = schemeFor(goals);
  const abs = goals.includes('abs');
  const groups = abs && !opts.groups.includes('core') ? [...opts.groups, 'core'] : opts.groups;
  const bench = new Map((opts.benchmarks || []).map((b) => [b.exercise_id, b.estimated_1rm]));
  const recent = new Map((opts.recent || []).map((r) => [r.exercise_id, r]));
  const excluded = new Set(opts.exclude_ids || []);
  const prefer = opts.prefer || {};
  const rnd = opts.seed != null ? seededRandom(opts.seed) : null;
  const jitter = new Map<string, number>();
  const avoid = new Set(opts.avoid_ids || []);
  const amp = opts.variety ?? 2.5;

  const pool = opts.exercises.filter(
    (e) => groups.includes(e.muscle_group) && fitsMode(e, opts.equipment_mode) && !excluded.has(e.id),
  );

  // Prioridad por grupo (máx. 2 por grupo para no duplicar volumen).
  const byGroup = new Map<string, ExerciseRow[]>();
  for (const e of pool) {
    const arr = byGroup.get(e.muscle_group) || [];
    arr.push(e);
    byGroup.set(e.muscle_group, arr);
  }
  if (rnd) for (const e of pool) jitter.set(e.id, rnd() * amp);
  const rank = (e: ExerciseRow) =>
    (prefer[e.id] || 0) +
    (bench.has(e.id) ? 2 : 0) +
    // Con variedad, lo de las últimas sesiones cede el sitio (rotación);
    // sin ella, la continuidad del historial suma como siempre.
    (rnd ? (avoid.has(e.id) ? -2.5 : 0) + (jitter.get(e.id) || 0) : recent.has(e.id) ? 1 : 0) +
    // El modo elegido manda: en "mancuernas" prioriza mancuernas por encima
    // del matiz de nivel (el usuario pidió ese material).
    (opts.equipment_mode === 'dumbbells' && e.equipment === 'dumbbell' ? 1 : 0) +
    (e.level === opts.experience ? 0.5 : 0);
  const picked: ExerciseRow[] = [];
  const seen = new Set<string>(); // un mismo movimiento no se repite en la sesión
  for (const g of groups) {
    let arr = (byGroup.get(g) || []).sort((a, b) => rank(b) - rank(a) || a.name_en.localeCompare(b.name_en));
    // Con variedad, el primero del grupo es un multiarticular (press, remo,
    // sentadilla…): variado, pero con sentido.
    if (rnd && g !== 'core' && g !== 'cardio') {
      const ci = arr.findIndex((e) => COMPOUND_RE.test(e.name_en) && !VARIANT_RE.test(e.name_en));
      if (ci > 0) arr = [arr[ci], ...arr.slice(0, ci), ...arr.slice(ci + 1)];
    }
    let n = 0;
    // Con "abs", tres de core (no dos).
    const cap = abs && g === 'core' ? 3 : 2;
    for (const e of arr) {
      if (n >= cap) break;
      const k = movementKey(e);
      if (seen.has(k)) continue;
      seen.add(k);
      picked.push(e);
      n++;
    }
  }

  const reps = repsForGoal(goals, opts.intensity);
  const weightPer = (e: ExerciseRow): { w: number; src: WorkoutPlanExercise['weight_source'] } => {
    if (isBodyweightExercise(e)) return { w: 0, src: 'bodyweight' };
    if (bench.has(e.id)) {
      // Redondeo a discos reales (2,5 / 5 kg), como el histórico: nunca "37,1 kg".
      return { w: Math.max(2.5, roundW(weightFromOneRm(bench.get(e.id)!, reps, opts.intensity))), src: 'benchmark' };
    }
    const r = recent.get(e.id);
    if (r && r.last_weight > 0) {
      const scaled = weightFromOneRm(r.last_weight * (1 + r.last_reps / 30), reps, opts.intensity);
      return { w: roundW(scaled) || r.last_weight, src: 'history' };
    }
    // Sin datos (ni marca ni histórico): sin peso → la sesión muestra "—" y
    // el usuario lo indica (decisión del usuario 2026-11-15).
    return { w: 0, src: 'conservative' };
  };

  let out: WorkoutPlanExercise[] = picked.map((e) => {
    const { w, src } = weightPer(e);
    return {
      exercise_id: e.id,
      sets: scheme.sets,
      reps,
      // El descanso lo manda el objetivo (p. ej. fuerza = 150 s), pero no
      // por debajo del descanso físico del material (p. ej. cuerpo = 45 s).
      rest_sec: Math.max(scheme.rest, REST_BY_EQUIP[e.equipment] ?? 60),
      recommended_weight_kg: w,
      weight_source: src,
    };
  });

  // Ajusta nº de ejercicios a la duración objetivo (si se indica).
  const estMin = (ws: WorkoutPlanExercise[]) =>
    Math.ceil(ws.reduce((a, x) => a + (x.sets * (60 + x.rest_sec)) / 60, 0));
  if (opts.duration_min && out.length > 1) {
    let minutes = estMin(out);
    if (minutes > opts.duration_min + 5) {
      out = out.slice(0, Math.max(1, out.length - 1));
      minutes = estMin(out);
    }
    if (minutes < opts.duration_min - 10) {
      out = out.map((x) => ({ ...x, sets: x.sets + 1 }));
      minutes = estMin(out);
    }
  }

  if (opts.tired) out = applyTired(out);
  // R-171: discos y mancuernas reales (nada de "13,7 kg por mano").
  const exById = new Map(picked.map((e) => [e.id, e]));
  out = snapPlan(out, (id) => exById.get(id));

  return {
    id: 'w-' + Date.now().toString(36),
    muscle_groups: groups,
    equipment_mode: opts.equipment_mode,
    exercises: out,
    estimated_duration_min: estMin(out),
    experience: opts.experience,
    intensity: opts.intensity,
    goal,
    ...(goals.length > 1 ? { goals } : {}),
    ...(opts.tired ? { tired: true } : {}),
  };
}

/**
 * Alternativas a un ejercicio con la misma finalidad (mismo grupo) y, de ser
 * posible, patrón similar (mismo tipo de equipamiento o similar).
 * Excluye: el original, los ya en la sesión/aplazados y los que no encajan
 * en el modo. Determinista por relevancia.
 */
export function suggestAlternatives(
  original: ExerciseRow | null,
  exercises: ExerciseRow[],
  opts: {
    mode: EquipmentMode;
    benchmarks?: BenchmarkRef[];
    recent?: RecentRow[];
    intensity?: Intensity;
    reps?: number;
    exclude?: string[];
    limit?: number;
    /** R-184: ejercicios de las últimas sesiones bajan (variedad). */
    avoid?: string[];
  },
): ExerciseRow[] {
  if (!original) return [];
  const avoid = new Set(opts.avoid || []);
  const excluded = new Set([...(opts.exclude || []), original.id]);
  const bench = new Set((opts.benchmarks || []).map((b) => b.exercise_id));
  const recent = new Set((opts.recent || []).map((r) => r.exercise_id));
  const scored = exercises
    .filter(
      (e) =>
        !excluded.has(e.id) &&
        e.muscle_group === original.muscle_group &&
        fitsMode(e, opts.mode),
    )
    .map((e) => {
      let score = 0;
      if (e.equipment === original.equipment) score += 3;
      else if (isBodyweightExercise(e) === isBodyweightExercise(original)) score += 2;
      const shared = (e.secondary_muscles || []).filter((m) => (original.secondary_muscles || []).includes(m)).length;
      score += shared;
      if (e.level === original.level) score += 1;
      if (bench.has(e.id)) score += 1; // prefiere lo que el usuario ya domina
      if (recent.has(e.id)) score += 0.5;
      if (avoid.has(e.id)) score -= 1.5;
      // Mismo tipo: un press por otro multiarticular, una apertura por un aislamiento.
      score += COMPOUND_RE.test(e.name_en) === COMPOUND_RE.test(original.name_en) ? 2 : -2;
      // Las variantes de especialista, detrás de las de siempre.
      if (VARIANT_RE.test(e.name_en) && !VARIANT_RE.test(original.name_en)) score -= 1;
      // Brazos: tríceps por tríceps y bíceps por bíceps (no un curl por un press cerrado).
      if (original.muscle_group === 'arms') score += TRICEPS_RE.test(e.name_en) === TRICEPS_RE.test(original.name_en) ? 4 : -4;
      // Palabras en común sin plural ("Hammer Curls" ~ "Biceps Curl"): un curl por otro curl.
      const stem = (x: string) => x.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3).map((w) => w.replace(/s$/, ''));
      const b = new Set(stem(e.name_en));
      score += stem(original.name_en).filter((w) => !MOVE_STOP.has(w) && b.has(w)).length * 1.5;
      // Misma familia de movimiento aunque el nombre vaya junto ("Hammercurls" ~ "Biceps Curl").
      const fam = (x: string) => MOVE_FAMILIES.find((f) => f.test(x.toLowerCase()));
      const fo = fam(original.name_en);
      if (fo && fam(e.name_en) === fo) score += 2.5;
      return { e, score };
    })
    .sort((x, y) => y.score - x.score || x.e.name_en.localeCompare(y.e.name_en));
  return scored.slice(0, opts.limit ?? 3).map((s) => s.e);
}

/**
 * ¿Sirve `e` en lugar de `original`? (R-185, búsqueda manual al cambiar)
 *   same  → mismo grupo muscular y encaja con tu material: sirve.
 *   other → encaja con tu material pero trabaja otro grupo.
 *   gear  → necesita material que no tienes en este modo.
 */
export type ExerciseFit = 'same' | 'other' | 'gear';
export function exerciseFit(original: ExerciseRow | null | undefined, e: ExerciseRow, mode: EquipmentMode): ExerciseFit {
  if (!fitsMode(e, mode)) return 'gear';
  if (original && e.muscle_group !== original.muscle_group) return 'other';
  return 'same';
}

/**
 * "Sugerir ejercicio" dentro de una sesión (tarea R-15): recomienda el
 * ejercicio que SIGHO a hacer según benchmarks (prioridad), historial
 * reciente y el modo de material. Excluye lo que ya está en la sesión.
 * Determinista: benchmark > reciente > relevancia > nombre.
 */
export function suggestNextExercise(
  exercises: ExerciseRow[],
  opts: {
    mode: EquipmentMode;
    groups?: string[]; // si está vacía: todos los grupos
    benchmarks?: BenchmarkRef[];
    recent?: RecentRow[];
    exclude?: string[];
  },
): ExerciseRow | null {
  const excluded = new Set(opts.exclude || []);
  const bench = new Set((opts.benchmarks || []).map((b) => b.exercise_id));
  const recent = new Set((opts.recent || []).map((r) => r.exercise_id));
  const pool = exercises.filter(
    (e) =>
      !excluded.has(e.id) &&
      fitsMode(e, opts.mode) &&
      (!opts.groups || opts.groups.length === 0 || opts.groups.includes(e.muscle_group)),
  );
  if (pool.length === 0) return null;
  const ranked = pool
    .map((e) => {
      let score = 0;
      if (bench.has(e.id)) score += 3; // lo que el usuario ya mide
      if (recent.has(e.id)) score += 1.5; // continuidad del historial
      score += e.level === 'intermediate' ? 0.2 : 0;
      return { e, score };
    })
    .sort((x, y) => y.score - x.score || x.e.name_en.localeCompare(y.e.name_en));
  return ranked[0].e;
}

/**
 * Peso recomendado para un ejercicio (usado al añadir/alternar).
 * NO reutiliza el peso de otro ejercicio a ciegas: se calcula desde el 1RM
 * propio (benchmark o histórico) o se devuelve null para entrada manual.
 */
export function weightForExercise(
  ex: ExerciseRow,
  opts: {
    benchmarks?: BenchmarkRef[];
    recent?: RecentRow[];
    mode?: EquipmentMode;
    intensity?: Intensity;
    reps?: number;
  },
): { weight_kg: number; source: WorkoutPlanExercise['weight_source'] } | null {
  const reps = opts.reps ?? 10;
  const intensity = opts.intensity ?? 'moderate';
  if (isBodyweightExercise(ex)) return { weight_kg: 0, source: 'bodyweight' };
  const b = (opts.benchmarks || []).find((x) => x.exercise_id === ex.id);
  if (b && b.estimated_1rm > 0) return { weight_kg: snapWeight(ex.equipment, Math.max(2.5, roundW(weightFromOneRm(b.estimated_1rm, reps, intensity))), ex.name_en), source: 'benchmark' };
  const r = (opts.recent || []).find((x) => x.exercise_id === ex.id);
  if (r && r.last_weight > 0) {
    return {
      weight_kg: snapWeight(ex.equipment, roundW(weightFromOneRm(oneRm(r.last_weight, r.last_reps), reps, intensity)) || r.last_weight, ex.name_en),
      source: 'history',
    };
  }
  // Sin marca ni histórico: no se inventa un peso ("—" en la sesión).
  return null;
}

/**
 * Ejercicios sugeridos para un benchmark (tarea 2): compuestos priorizando
 * máquinas/barra (más fáciles de dosificar), uno por patrón de grupo.
 */
export function suggestedBenchmarks(
  groups: string[],
  exercises: ExerciseRow[],
  perGroup = 3,
): string[] {
  const order: Record<string, number> = { machine: 0, barbell: 1, dumbbell: 2, cable: 3, other: 4, bodyweight: 5 };
  const out: string[] = [];
  for (const g of groups) {
    const arr = exercises
      .filter((e) => e.muscle_group === g)
      .sort((a, b) => (order[a.equipment] ?? 9) - (order[b.equipment] ?? 9) || a.name_en.localeCompare(b.name_en))
      .slice(0, perGroup);
    out.push(...arr.map((e) => e.id));
  }
  return out;
}
