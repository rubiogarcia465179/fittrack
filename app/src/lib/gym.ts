/**
 * FitTrack — lógica pura de gym (sin dependencias de plataforma).
 * Puerto 1:1 de `web/src/lib/gym.js` (misma semántica, misma salida);
 * aquí tipado en TS para la app. Sin efectos de lado.
 */

export const GROUPS = [
  'chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'cardio', 'full_body',
];

export const EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'other'];

/** 1RM estimado (fórmula de Epley). reps<=0 → 0. */
export function oneRm(weightKg: number, reps: number): number {
  if (!weightKg || !reps || reps <= 0) return 0;
  return weightKg * (1 + reps / 30);
}

/** Volumen de un set = peso × reps. */
export function setVolume(set: { weight_kg?: number; reps?: number }): number {
  return (Number(set?.weight_kg) || 0) * (Number(set?.reps) || 0);
}

export type CardioIntensity = 'easy' | 'moderate' | 'hard';
export interface SetLike {
  reps: number;
  weight_kg: number;
  rpe?: number | null;
  /** Cardio (Fase 12): minutos, km opcionales e intensidad. */
  duration_min?: number;
  distance_km?: number;
  intensity?: CardioIntensity;
}
export interface ExerciseLike {
  exercise_id: string;
  sets: SetLike[];
}
export interface SessionLike {
  id?: string;
  date: string;
  type?: 'training' | 'benchmark' | 'stretch';
  exercises: ExerciseLike[];
  notes?: string;
  duration_min?: number | null;
  body_weight_kg?: number | null;
  height_cm?: number | null;
  /** Valoración opcional al terminar (1–5). */
  energy?: number | null;
  feeling?: number | null;
  created_at?: string;
  /** R-172: Extra mile hecha. */
  extra_mile?: boolean;
}

/** Volumen total de una sesión (suma de sus sets). */
export function sessionVolume(session: SessionLike | null | undefined): number {
  let v = 0;
  for (const ex of session?.exercises || []) {
    for (const s of ex.sets || []) v += setVolume(s);
  }
  return v;
}

/** Nº total de sets de una sesión. */
export function sessionSets(session: SessionLike | null | undefined): number {
  let n = 0;
  for (const ex of session?.exercises || []) n += (ex.sets || []).length;
  return n;
}

/** Lunes (ISO yyyy-mm-dd) de la semana de una fecha ISO. */
export function weekStart(isoDate: string): string {
  const d = new Date(isoDate + (isoDate.length === 10 ? 'T00:00:00Z' : ''));
  const day = d.getUTCDay(); // 0=domingo
  const diff = (day + 6) % 7; // días desde el lunes
  d.setUTCDate(d.getUTCDate() - diff);
  return d.toISOString().slice(0, 10);
}

export interface WeekBucket {
  week_start: string;
  volume: number;
  sessions: number;
}

/** Volumen semanal para las últimas `n` semanas (incluida la actual). */
export function weeklyVolume(sessions: SessionLike[] | null | undefined, n = 4): WeekBucket[] {
  const weeks = new Map<string, WeekBucket>();
  const today = new Date();
  const monday = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  for (let i = n - 1; i >= 0; i--) {
    const w = new Date(monday);
    w.setUTCDate(w.getUTCDate() - i * 7);
    const key = w.toISOString().slice(0, 10);
    weeks.set(key, { week_start: key, volume: 0, sessions: 0 });
  }
  for (const s of sessions || []) {
    if (!s?.date) continue;
    const key = weekStart(s.date);
    const w = weeks.get(key);
    if (w) {
      w.volume += sessionVolume(s);
      w.sessions += 1;
    }
  }
  return [...weeks.values()];
}

/** Racha de días consecutivos con sesión (hacia atrás desde hoy/ayes). */
export function streakDays(sessions: SessionLike[] | null | undefined): number {
  const days = new Set((sessions || []).map((s) => s.date).filter(Boolean));
  if (!days.size) return 0;
  const d = new Date();
  if (!days.has(d.toISOString().slice(0, 10))) d.setUTCDate(d.getUTCDate() - 1);
  let streak = 0;
  while (days.has(d.toISOString().slice(0, 10))) {
    streak += 1;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return streak;
}

export interface Pr {
  exercise_id: string;
  one_rm: number;
  reps: number;
  weight_kg: number;
}

/**
 * PRs de una sesión contra el resto del historial:
 * el mejor oneRm por ejercicio de esta sesión que supere el máximo
 * anterior registrado.
 */
export function newPrs(session: SessionLike, sessions: SessionLike[] | null | undefined): Pr[] {
  const others = (sessions || []).filter((s) => s.id !== session.id);
  const best = new Map<string, number>();
  for (const s of others) {
    for (const ex of s.exercises || []) {
      for (const set of ex.sets || []) {
        const or = oneRm(set.weight_kg, set.reps);
        if (or > (best.get(ex.exercise_id) || 0)) best.set(ex.exercise_id, or);
      }
    }
  }
  const prs: Pr[] = [];
  for (const ex of session.exercises || []) {
    let top = 0;
    let topSet: SetLike | null = null;
    for (const set of ex.sets || []) {
      const or = oneRm(set.weight_kg, set.reps);
      if (or > top) { top = or; topSet = set; }
    }
    if (topSet && top > (best.get(ex.exercise_id) || 0)) {
      prs.push({
        exercise_id: ex.exercise_id,
        one_rm: Math.round(top * 10) / 10,
        reps: topSet.reps,
        weight_kg: topSet.weight_kg,
      });
    }
  }
  return prs;
}

/** Volumen por grupo muscular en los últimos `days` días. */
export function groupTotals(
  sessions: SessionLike[] | null | undefined,
  exercises: { id: string; muscle_group: string }[] | null | undefined,
  days = 7,
): Record<string, number> {
  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - days);
  const cutoffIso = cutoff.toISOString().slice(0, 10);
  const byId = new Map((exercises || []).map((e) => [e.id, e]));
  const totals: Record<string, number> = {};
  for (const s of sessions || []) {
    if (!s.date || s.date < cutoffIso) continue;
    for (const ex of s.exercises || []) {
      const group = byId.get(ex.exercise_id)?.muscle_group || 'other';
      totals[group] =
        (totals[group] || 0) + ex.sets.reduce((a, st) => a + setVolume(st), 0);
    }
  }
  return Object.fromEntries(Object.entries(totals).sort((a, b) => b[1] - a[1]));
}

/** Último peso corporal registrado (o null). */
export function latestWeight(sessions: SessionLike[] | null | undefined): number | null {
  let w: number | null = null;
  for (const s of sessions || []) {
    if (s.body_weight_kg != null && s.body_weight_kg > 0) w = s.body_weight_kg;
  }
  return w;
}

/** Series de peso corporal (para la mini-gráfica). */
export function weightTrend(
  sessions: SessionLike[] | null | undefined,
): { date: string; kg: number }[] {
  return (sessions || [])
    .filter((s) => s.body_weight_kg != null && s.body_weight_kg > 0)
    .map((s) => ({ date: s.date, kg: s.body_weight_kg as number }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-10);
}

export interface ExerciseRow {
  id: string;
  name_en: string;
  name_nl: string;
  name_es?: string;
  name_fr?: string;
  display_en?: string;
  display_nl?: string;
  aliases?: string[];
  muscle_group: string;
  secondary_muscles?: string[];
  equipment: string;
  level: string;
  instructions?: string[];
  image: string;
  source: string;
  license?: string;
  credit?: string;
  source_id?: string;
  source_url?: string;
}

/**
 * Búsqueda + filtros sobre la base de ejercicios.
 * q: texto (nombre EN/NL, alias, grupo); group/equipment: 'all' o valor.
 */
/** Minúsculas sin tildes ("Elevación" → "elevacion") para buscar en cualquier idioma. */
export function foldText(s: string): string {
  return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * Busca por nombre en los 4 idiomas (NL/ES/EN/FR) + alias, sin tildes y por
 * palabras ("press banca" encuentra "Press de banca"). Primero los que
 * EMPIEZAN por lo buscado en algún idioma.
 */
export function searchExercises<T extends ExerciseRow>(
  exercises: T[] | null | undefined,
  q: string,
  group = 'all',
  equipment = 'all',
): T[] {
  const words = foldText(q).split(' ').filter(Boolean);
  const head = words.join(' ');
  const hits: { e: T; starts: boolean }[] = [];
  for (const e of exercises || []) {
    if (group !== 'all' && e.muscle_group !== group) continue;
    if (equipment !== 'all' && e.equipment !== equipment) continue;
    if (!words.length) {
      hits.push({ e, starts: false });
      continue;
    }
    const names = [e.name_en, e.name_nl, e.name_es, e.name_fr, e.display_en, e.display_nl, ...(e.aliases || [])].filter(Boolean).map((x) => foldText(String(x)));
    const hay = [...names, e.muscle_group, e.equipment].join(' ');
    if (!words.every((w) => hay.includes(w))) continue;
    hits.push({ e, starts: names.some((n) => n.startsWith(head)) });
  }
  // Orden estable: los que empiezan por lo buscado, luego el resto (orden original).
  return [...hits.filter((h) => h.starts), ...hits.filter((h) => !h.starts)].map((h) => h.e);
}

/** Normaliza/valida una sesión antes de guardarla. */
export function normalizeSession(s: SessionLike): SessionLike {
  if (!s || !s.date) throw new Error('sesión sin fecha');
  const exercises: ExerciseLike[] = (s.exercises || [])
    .map((ex) => ({
      exercise_id: String(ex.exercise_id),
      sets: (ex.sets || [])
        .map((st) => {
          const o: SetLike = {
            reps: Math.max(0, Math.round(Number(st.reps) || 0)),
            weight_kg: Math.max(0, Math.round((Number(st.weight_kg) || 0) * 100) / 100),
            rpe: st.rpe ? Math.round(Number(st.rpe) * 10) / 10 : null,
          };
          // Cardio: solo se guardan los campos con valor (sesiones de fuerza intactas).
          const dm = Number(st.duration_min) || 0;
          if (dm > 0) o.duration_min = Math.round(dm * 10) / 10;
          const km = Number(st.distance_km) || 0;
          if (km > 0) o.distance_km = Math.round(km * 100) / 100;
          if (st.intensity === 'easy' || st.intensity === 'moderate' || st.intensity === 'hard') o.intensity = st.intensity;
          return o;
        })
        .filter((st) => st.reps > 0 || st.weight_kg > 0 || (st.duration_min || 0) > 0),
    }))
    .filter((ex) => ex.sets.length > 0);
  if (!exercises.length) throw new Error('sesión sin ejercicios con sets');
  const out: SessionLike = {
    id: s.id || uid(),
    date: s.date,
    type: s.type || 'training',
    exercises,
    notes: s.notes ? String(s.notes).slice(0, 500) : '',
    duration_min: s.duration_min ? Math.max(1, Math.round(Number(s.duration_min))) : null,
    body_weight_kg: s.body_weight_kg ? Math.round(Number(s.body_weight_kg) * 100) / 100 : null,
    height_cm: s.height_cm ? Math.round(Number(s.height_cm) * 10) / 10 : null,
    created_at: s.created_at || new Date().toISOString(),
  };
  const energy = level5(s.energy);
  if (energy) out.energy = energy;
  const feeling = level5(s.feeling);
  if (feeling) out.feeling = feeling;
  if (s.extra_mile === true) out.extra_mile = true;
  return out;
}

/** Valor 1–5 entero, o null si no es válido. */
function level5(v: unknown): number | null {
  const n = Math.round(Number(v));
  return n >= 1 && n <= 5 ? n : null;
}

/** Minutos de cardio de una sesión (suma de `duration_min` de sus sets). */
export function sessionCardioMinutes(session: SessionLike | null | undefined): number {
  let m = 0;
  for (const ex of session?.exercises || []) for (const st of ex.sets || []) m += Number(st.duration_min) || 0;
  return m;
}

export function uid(): string {
  return 's-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

/** Ordena sesiones de más reciente a más antigua. */
export function sortByDate<T extends SessionLike>(sessions: T[] | null | undefined): T[] {
  return [...(sessions || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

/** Fechas de ejemplo para tests/demo. */
export function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}
