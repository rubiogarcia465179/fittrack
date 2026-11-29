/** Persistencia local (AsyncStorage), sin red.
 *  Modelo:
 *    { sessions: [ { id, date, type?, exercises: [{ exercise_id,
 *      sets: [{ reps, weight_kg, rpe? }] }], notes, duration_min,
 *      body_weight_kg, created_at } ],
 *      profile: { benchmarks: [...], experience, intensity } }
 *  `type: 'benchmark'` marca sesiones de referencia (benchmark). Los datos
 *  viejos (sin profile / sin type) se normalizan al leer.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CardioIntensity } from './lib/gym';
import type { Goal } from './lib/types';
import { currentExerciseId } from './lib/merged-ids';
import { deletePhotos, deleteAllPhotos, exportPhotos, importPhotos } from './lib/sessionPhotos';
import { loadHomePhoto, saveHomePhoto } from './lib/homePhoto';
import { newImports } from './lib/appSession';

/** Ejercicios fusionados (R-119): el historial y las marcas apuntan al que queda. */
function remapSessions(list: Session[]): Session[] {
  return list.map((s) => {
    if (!Array.isArray(s.exercises)) return s;
    const byId = new Map<string, ExerciseLog>();
    for (const ex of s.exercises) {
      const id = currentExerciseId(ex.exercise_id);
      const prev = byId.get(id);
      if (prev) prev.sets = [...prev.sets, ...(ex.sets || [])];
      else byId.set(id, { ...ex, exercise_id: id, sets: [...(ex.sets || [])] });
    }
    return { ...s, exercises: [...byId.values()] };
  });
}
function remapBenchmarks<T extends BenchmarkRef>(list: T[]): T[] {
  const best = new Map<string, T>();
  for (const b of list) {
    const id = currentExerciseId(b.exercise_id);
    const prev = best.get(id);
    if (!prev || b.estimated_1rm > prev.estimated_1rm) best.set(id, { ...b, exercise_id: id });
  }
  return [...best.values()];
}

const KEY = 'fittrack.data.v1';

export interface SetLog {
  reps: number;
  weight_kg: number;
  rpe?: number | null;
  /** Serie COMPLETADA (el usuario la marcó). Sin esto, el progreso
   *  confundiría los valores sugeridos con series ya hechas. */
  done?: boolean;
  /** Cardio (Fase 12): minutos, km opcionales e intensidad. */
  duration_min?: number;
  distance_km?: number;
  intensity?: CardioIntensity;
}

export interface ExerciseLog {
  exercise_id: string;
  sets: SetLog[];
}

/** R-210: 'stretch' = sesión de estiramientos (ejercicios "stretch:<id>" en minutos). */
export type SessionType = 'training' | 'benchmark' | 'stretch';

export interface Session {
  id: string;
  date: string; // ISO yyyy-mm-dd
  type?: SessionType;
  exercises: ExerciseLog[];
  notes?: string;
  duration_min?: number | null;
  body_weight_kg?: number | null;
  /** Altura personal en cm (opcional; se registra si el usuario la lleva). */
  height_cm?: number | null;
  /** Valoración opcional al terminar (1–5): energía del día y sensación. */
  energy?: number | null;
  feeling?: number | null;
  created_at?: string;
  /** Fase 15: ids de fotos (cada una en su clave; ver lib/sessionPhotos). */
  photos?: string[];
  /** Fase 15: comentarios propios en el diario. */
  comments?: SessionComment[];
  /** R-172: se hizo la "Extra mile" (un ejercicio más tras acabar el plan). */
  extra_mile?: boolean;
  /** R-196: lo que querías ese día (varios: crear músculo, abdominales…). */
  goals?: Goal[];
  /** R-196: guardado en Salud y lo que midió el reloj/pulsera (si lo hubo). */
  health?: { saved?: boolean; avg_hr?: number; max_hr?: number; kcal?: number; start?: string; end?: string };
}

export interface SessionComment {
  id: string;
  text: string;
  at: string; // ISO
}

export interface Benchmark {
  exercise_id: string;
  estimated_1rm: number;
  weight_kg: number | null; // set origen (null = 1RM manual)
  reps: number | null;
  date: string;
}

export type BenchmarkRef = { exercise_id: string; estimated_1rm: number };

export type Experience = 'beginner' | 'intermediate' | 'advanced';
export type Intensity = 'low' | 'moderate' | 'high';

/** Entrada del perfil para datos que evolucionan en el tiempo (altura). */
export interface ProfileEntry {
  date: string; // ISO yyyy-mm-dd
  value: number; // cm
}

export type Sex = 'male' | 'female' | 'other';

export interface Profile {
  benchmarks: Benchmark[];
  experience: Experience;
  intensity: Intensity;
  /** Alturas registradas (la última = la actual). Opcional. */
  height_entries?: ProfileEntry[];
  /** Pesos registrados desde Perfil (además del peso anotado en sesiones). */
  weight_entries?: ProfileEntry[];
  /** Datos fijos (Fase 12), todos opcionales. */
  sex?: Sex;
  birth_year?: number;
  goal?: Goal;
}

export interface Data {
  sessions: Session[];
  profile: Profile;
}

export function emptyData(): Data {
  return { sessions: [], profile: { benchmarks: [], experience: 'beginner', intensity: 'moderate' } };
}

function migrate(d: Partial<Data> | null): Data {
  const base = emptyData();
  if (!d) return base;
  const out: Data = {
    sessions: Array.isArray(d.sessions) ? remapSessions(d.sessions) : [],
    profile: { ...base.profile },
  };
  if (d.profile) {
    // Conserva TODOS los campos del perfil (antes se perdían height_entries
    // en cada lectura y solo sobrevivía la última altura).
    out.profile = {
      ...base.profile,
      ...d.profile,
      benchmarks: Array.isArray(d.profile.benchmarks) ? remapBenchmarks(d.profile.benchmarks) : [],
      experience: d.profile.experience || base.profile.experience,
      intensity: d.profile.intensity || base.profile.intensity,
    };
  }
  return out;
}

async function read(): Promise<Data> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return emptyData();
    return migrate(JSON.parse(raw));
  } catch {
    return emptyData();
  }
}

async function write(data: Data): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // storage no disponible: la app sigue en memoria.
  }
}

export const store = {
  async all(): Promise<Data> {
    return read();
  },
  async sessions(): Promise<Session[]> {
    return (await read()).sessions;
  },
  async profile(): Promise<Profile> {
    return (await read()).profile;
  },
  /** Benchmarks (1RM por ejercicio) como lista compacta para la UI. */
  async benchmarks(): Promise<BenchmarkRef[]> {
    return (await read()).profile.benchmarks.map((b) => ({
      exercise_id: b.exercise_id,
      estimated_1rm: b.estimated_1rm,
    }));
  },
  /** Guarda/actualiza los 1RM de varios ejercicios de golpe (al terminar
   *  un benchmark: toma el mejor de cada ejercicio y lo sobreescribe). */
  async setBenchmarks(entries: BenchmarkRef[]): Promise<Profile> {
    const d = await read();
    const now = new Date().toISOString();
    const byId = new Map(d.profile.benchmarks.map((b) => [b.exercise_id, b]));
    for (const e of entries) {
      const prev = byId.get(e.exercise_id);
      byId.set(e.exercise_id, {
        exercise_id: e.exercise_id,
        estimated_1rm: e.estimated_1rm,
        weight_kg: prev?.weight_kg ?? null,
        reps: prev?.reps ?? null,
        date: now.slice(0, 10),
      });
    }
    d.profile.benchmarks = [...byId.values()];
    await write(d);
    return d.profile;
  },
  /** Borra un benchmark por ejercicio. */
  async removeBenchmark(exerciseId: string): Promise<Profile> {
    const d = await read();
    d.profile.benchmarks = d.profile.benchmarks.filter((b) => b.exercise_id !== exerciseId);
    await write(d);
    return d.profile;
  },
  /** Alturas registradas, de la más reciente a la más antigua. */
  async heightHistory(): Promise<ProfileEntry[]> {
    const p = (await read()).profile;
    return (p.height_entries || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  },
  /** Registra una altura (reemplaza la del mismo día; la actual = la última). */
  async logHeight(value: number, date: string): Promise<Profile> {
    const d = await read();
    const entries = (d.profile.height_entries || []).filter((e) => e.date !== date);
    entries.push({ date, value });
    entries.sort((a, b) => (a.date < b.date ? 1 : -1));
    d.profile.height_entries = entries;
    await write(d);
    return d.profile;
  },
  /** Pesos registrados desde Perfil, del más reciente al más antiguo. */
  async weightHistory(): Promise<ProfileEntry[]> {
    const p = (await read()).profile;
    return (p.weight_entries || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  },
  /** Registra un peso corporal (reemplaza el del mismo día). */
  async logWeight(value: number, date: string): Promise<Profile> {
    const d = await read();
    const entries = (d.profile.weight_entries || []).filter((e) => e.date !== date);
    entries.push({ date, value });
    entries.sort((a, b) => (a.date < b.date ? 1 : -1));
    d.profile.weight_entries = entries;
    await write(d);
    return d.profile;
  },
  async addSession(s: Session): Promise<void> {
    const d = await read();
    d.sessions.push(s);
    await write(d);
  },
  /** Guarda o sustituye (mismo id) una sesión: la "Extra mile" vuelve a terminarla. */
  async putSession(s: Session): Promise<void> {
    const d = await read();
    const i = d.sessions.findIndex((x) => x.id === s.id);
    if (i >= 0) d.sessions[i] = s;
    else d.sessions.push(s);
    await write(d);
  },
  /** R-190: añade entrenos importados de la web SIN borrar nada; los que ya
   *  estaban (misma fecha y lo mismo hecho) se saltan. Devuelve los añadidos. */
  async importSessions(list: Session[]): Promise<Session[]> {
    const d = await read();
    const add = newImports(d.sessions, list);
    if (add.length) {
      d.sessions.push(...add);
      await write(d);
    }
    return add;
  },
  async deleteSession(id: string): Promise<void> {
    const d = await read();
    const gone = d.sessions.find((x) => x.id === id);
    d.sessions = d.sessions.filter((x) => x.id !== id);
    await write(d);
    if (gone?.photos?.length) await deletePhotos(gone.photos);
  },
  /** Cambia campos de una sesión (fotos, comentarios). */
  async updateSession(id: string, patch: Partial<Pick<Session, 'photos' | 'comments' | 'health'>>): Promise<Session | null> {
    const d = await read();
    const i = d.sessions.findIndex((x) => x.id === id);
    if (i < 0) return null;
    d.sessions[i] = { ...d.sessions[i], ...patch };
    await write(d);
    return d.sessions[i];
  },
  /** Actualiza el perfil (experiencia, intensidad). */
  async setProfile(p: Partial<Profile>): Promise<Profile> {
    const d = await read();
    d.profile = { ...d.profile, ...p, benchmarks: d.profile.benchmarks };
    await write(d);
    return d.profile;
  },
  /** Copia de seguridad COMPLETA (Fase 16, R-124): sesiones, perfil, fotos
   *  del diario y foto de Inicio, en un solo JSON que se puede restaurar. */
  async backupJson(): Promise<string> {
    const d = await read();
    const ids = d.sessions.flatMap((s) => s.photos || []);
    const photos = await exportPhotos(ids);
    const home = await loadHomePhoto();
    const b: Backup = {
      app: 'fittrack',
      version: BACKUP_VERSION,
      exported_at: new Date().toISOString(),
      sessions: d.sessions,
      profile: d.profile,
      photos,
      ...(home && home.startsWith('data:image/') ? { home_photo: home } : {}),
    };
    return JSON.stringify(b);
  },
  /** Sustituye TODOS los datos por los de una copia ya validada
   *  (`parseBackup`). Devuelve el nº de sesiones restauradas. */
  async restore(b: Backup): Promise<number> {
    const data = migrate({ sessions: b.sessions, profile: b.profile });
    await deleteAllPhotos();
    await write(data);
    if (b.photos) await importPhotos(b.photos);
    await saveHomePhoto(b.home_photo && b.home_photo.startsWith('data:image/') ? b.home_photo : null);
    return data.sessions.length;
  },
  /** Borra TODOS los datos (sesiones y perfil incluidos). */
  async clearAll(): Promise<void> {
    await write(emptyData());
    await deleteAllPhotos();
  },
};

/* ---------------- copia de seguridad (Fase 16) ---------------- */

export const BACKUP_VERSION = 2;

export interface Backup {
  app: 'fittrack';
  version: number;
  exported_at: string;
  sessions: Session[];
  profile: Profile;
  /** id de foto → data URL JPEG. */
  photos?: Record<string, string>;
  home_photo?: string;
}

/** Lee el texto de un archivo de copia. null = no es una copia de FitTrack
 *  (o es de una versión más nueva que esta app). Acepta también la
 *  exportación vieja (versión 1, sin fotos). */
export function parseBackup(text: string): Backup | null {
  try {
    const o = JSON.parse(text);
    if (!o || typeof o !== 'object' || o.app !== 'fittrack') return null;
    if (typeof o.version !== 'number' || o.version > BACKUP_VERSION) return null;
    if (!Array.isArray(o.sessions) || !o.profile || typeof o.profile !== 'object') return null;
    const photos: Record<string, string> = {};
    if (o.photos && typeof o.photos === 'object') {
      for (const [k, v] of Object.entries(o.photos)) if (typeof v === 'string') photos[k] = v;
    }
    return {
      app: 'fittrack',
      version: o.version,
      exported_at: typeof o.exported_at === 'string' ? o.exported_at : '',
      sessions: o.sessions.filter((s: unknown) => s && typeof s === 'object' && typeof (s as Session).id === 'string'),
      profile: o.profile,
      photos,
      home_photo: typeof o.home_photo === 'string' ? o.home_photo : undefined,
    };
  } catch {
    return null;
  }
}

/** Nombre del archivo: fittrack-backup-AAAA-MM-DD.json */
export const backupFileName = (d = new Date()) =>
  `fittrack-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
