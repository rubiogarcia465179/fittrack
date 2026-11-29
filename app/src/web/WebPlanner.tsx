/**
 * WEB PÚBLICA (R-136, solo web): una sola pantalla que crea un entreno.
 * Sin perfil, sin guardar nada. Pide lo justo (qué entrenas, objetivo,
 * tiempo, nivel, material), un botón, y la sesión aparece en la misma
 * pantalla; cada ejercicio abre "¿Cómo se hace?" (dibujo + vídeo).
 * Idioma arriba a la derecha (ES · EN · NL · FR). Se adapta al ancho:
 * una columna en móvil, dos (preguntas | sesión) en pantallas anchas.
 *
 * Se activa con EXPO_PUBLIC_WEB_MODE=planner (web/build.js y netlify.toml).
 * La app de iOS/Android y el build de capturas siguen siendo la app completa.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { CC_BY_SA_3, DRAWINGS_CREDITS } from '../lib/attribution';
import { useTranslation } from 'react-i18next';
import { ThemeProvider, useTheme } from '../theme-context';
import { LANGS, setLanguage, type Lang } from '../i18n';
import { loadFonts } from '../lib/fonts';
import { loadExercises, type Exercise } from '../data';
import { COMPOUND_RE, TIRED_FROM, TIRED_TO, VARIANT_RE, applyTired, exerciseFit, fitsMode, generateWorkout, holdSeconds, isBodyweightExercise, isHold, plannerAllows, movementKey, recentlyDoneIds, recentRows, repsForGoal, schemeFor, suggestAlternatives, weightForExercise, weightFromOneRm, type EquipmentMode, type WorkoutPlan } from '../lib/workout';
import { searchExercises } from '../lib/gym';
import type { ChangeHit } from '../components/ChangeSheet';
import { perHand, fmtKg, snapPlan, snapWeight, stepWeight } from '../lib/plates';
import { asSessions, loadLog, type LogEntry } from '../lib/webLog';
import { WebHistory } from './WebHistory';
import { SPLITS, splitLabel } from '../lib/nextSplit';
import { exName } from '../lib/names';
import type { ExerciseRow, Experience, Goal } from '../lib/types';
import type { BenchmarkRef, Session } from '../store';
import { exerciseHistory, historyWeight } from '../lib/progression';
import { LIGHT_REST, fitRests, planRest, workSec } from '../lib/rest';
import { STRETCH_BY_ID, STRETCH_DURATIONS, planSeconds, planStretches, stretchLog, type Lang4, type StretchPlanRow, type StretchState } from '../lib/stretch';
import { StretchSession } from './StretchSession';
import { GroupGlyph } from '../components/GroupGlyph';
import { orderByStation, stationOf } from '../lib/station';
import { applyDeload, deloadAdvice } from '../lib/deload';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NAV_SPACE, useNavScroll, useScrollTopRef } from '../lib/navScroll';
import { Fade } from '../components/Fade';
import { ExerciseHowTo } from '../components/ExerciseHowTo';
import type { WorkoutExtras } from '../components/SaveWorkout';
import { ExerciseThumb } from '../components/ExerciseThumb';
import { Chevron } from '../components/Chevron';
import { WebSession } from './WebSession';
import { balanceSets, fitToDuration, planMinutes, trimSets } from '../lib/webFit';
import { addWarmup, exerciseFromRow, pendingWork, startFree, startSession, warmupFor, type WsExercise, type WsState } from '../lib/webSession';
import { BENCH_CHOICES, benchmarksFromBench, benchmarksFromHistory, benchOneRm, intensityForLevel, levelFromBench, levelFromHistory, setsForLevel } from '../lib/benchEstimate';

const BRAND_ICON = require('../../assets/logo-mark.png');

export type Focus = 'push' | 'pull' | 'legs' | 'full';

/**
 * App de iPhone (R-190): la misma pantalla que la web, pero los pesos salen
 * del HISTORIAL (y de las marcas del test), no de la pregunta de la banca; la
 * sesión se guarda en el historial de la app. Lo demás, idéntico a la web.
 */
export interface PlannerHost {
  /** Historial de la app (recientes primero). */
  sessions: Session[];
  /** Marcas efectivas (test de marcas + mejores series). */
  benchmarks: BenchmarkRef[];
  /** Nivel del Perfil (series y carga); null = como la web sin nivel. */
  level: Experience | null;
  /** Lo que toca hoy (el bloque que hace más tiempo que no entrenas). */
  initialFocus?: Focus;
  /** Sesión en curso (se guarda fuera para sobrevivir a cerrar la app). */
  active: { ws: WsState; kind: 'training' | 'benchmark' } | null;
  onActive: (ws: WsState | null, kind?: 'training' | 'benchmark') => void;
  /** Guarda la sesión terminada; devuelve la racha "Extra mile". */
  onFinished: (ws: WsState, kind: 'training' | 'benchmark', meta: { goals: Goal[]; tired: boolean }) => Promise<number>;
  /** Arriba del todo (antes de la pantalla de la web): el calendario. */
  top?: React.ReactNode;
  /** Debajo de la pantalla de la web: calendario y filas de la app. */
  below?: React.ReactNode;
  /** Idioma (arriba a la derecha, como en la web): la app lo recuerda. */
  onPickLang?: (l: Lang) => void;
  /** R-206: "Guardar entreno" (foto y comentario) al terminar. */
  onSaveExtras?: (x: WorkoutExtras) => Promise<void>;
  /** R-210: estiramientos terminados → historial. */
  onStretched?: (s: StretchState) => Promise<void>;
  /** La sesión de estiramientos empieza / acaba (la app oculta la barra). */
  onStretching?: (on: boolean) => void;
}
const PREFS_KEY = 'fittrack.planner.v1';
/** "Hoy toca" (grupos de nextSplit) → la opción de la web. */
export function focusFromGroups(groups: string[]): Focus {
  const i = SPLITS.findIndex((g) => g.join() === groups.join());
  return i === 0 ? 'push' : i === 1 ? 'pull' : i === 2 ? 'legs' : 'full';
}
const FOCUS_GROUPS: Record<Focus, string[]> = {
  push: SPLITS[0],
  pull: SPLITS[1],
  legs: SPLITS[2],
  full: ['legs', 'chest', 'back', 'shoulders', 'core'],
};
const FOCI: Focus[] = ['push', 'pull', 'legs', 'full'];
// Varios a la vez (R-166); "Abdominales" (R-165) añade core a cualquier sesión.
const GOALS: Goal[] = ['build_muscle', 'strength', 'lose_fat', 'endurance', 'abs'];
const DURATIONS = [30, 45, 60, 90, 120];
/** "45 min", "1 h 30", "2 h". */
const durLabel = (d: number) => (d < 90 ? `${d} min` : d % 60 ? `${Math.floor(d / 60)} h ${d % 60}` : `${d / 60} h`);
// Modos: gimnasio (por defecto) o "Sin material" (un tick); 'dumbbells' queda en la lógica, sin UI.

/** Idioma inicial: el del navegador si es uno de los 4; si no, inglés. */
function browserLang(): Lang {
  const n = (typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || 'en';
  const two = n.slice(0, 2).toLowerCase() as Lang;
  return (LANGS as readonly string[]).includes(two) ? two : 'en';
}

/** Prioridad en la web: los clásicos con dibujo real (+3) y, entre ellos, los
 *  multiarticulares (+2 más): una sesión de empuje empieza por un press, no
 *  por dos aperturas. */
const COMPOUND = COMPOUND_RE; // un solo criterio (app y web); "narrow" ya no cuenta como remo
const TRICEPS = /tricep|dip|skull|french|kickback|pushdown|extension|close-grip|close grip/i;
let PREFER: Record<string, number> = {};
/** Un básico de aislamiento por grupo (+2,5): cada grupo = un multiarticular +
 *  un aislamiento, no dos variantes del mismo press. */
const ISOLATION = new Set(['lateral_raises', 'hammercurls', 'leg_curls_laying', 'crunches', 'fly_with_dumbbells', 'tricep_dumbbell_kickback']);
/** Los más conocidos de cada grupo (+1): lo que un principiante reconoce. */
const STAPLES = new Set([
  'incline_bench_press', 'incline_dumbbell_press', 'shoulder_press_dumbbells', 'lateral_raises', 'push_ups',
  'pull_ups', 'chin_ups', 'rowing_seated', 'rowing_t_bar', 'biceps_curls_with_barbell', 'hammercurls',
  'back_squat', 'romanian_deadlift', 'leg_press', 'leg_curls_laying', 'crunches', 'side_plank',
]);

export default function WebPlanner() {
  return (
    <ThemeProvider themeId="night">
      <Planner />
    </ThemeProvider>
  );
}

/** Inicio de la app (R-190): la pantalla de la web dentro del tema de la app. */
export function AppPlanner(host: PlannerHost) {
  return <Planner host={host} />;
}

function Planner({ host }: { host?: PlannerHost }) {
  const { t, i18n } = useTranslation();
  const { p } = useTheme();
  const navScroll = useNavScroll();
  const { width } = useWindowDimensions();
  const wide = width >= 960;
  const lang = i18n.language as Lang;
  const [exercises] = useState(() => loadExercises());
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  if (!Object.keys(PREFER).length) {
    // Misma prioridad con o sin dibujo (usuario 2026-11-28): solo cuentan el movimiento y los básicos.
    for (const e of exercises) {
        // Las variantes de especialista (agarre invertido, declive…) no abren la web.
        PREFER[e.id] = 3 + (COMPOUND.test(e.name_en) ? 2 : 0) + (STAPLES.has(e.id) ? 1 : 0) + (ISOLATION.has(e.id) ? 2.5 : 0) - (VARIANT_RE.test(e.name_en) ? 3 : 0);
    }
  }

  const [focus, setFocus] = useState<Focus>(host?.initialFocus ?? 'push');
  // App: el historial llega después de montar; "hoy toca" se aplica mientras no haya entreno creado.
  useEffect(() => {
    if (host?.initialFocus && !plan) setFocus(host.initialFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host?.initialFocus]);
  const [goals, setGoals] = useState<Goal[]>(['build_muscle']);
  const toggleGoal = (g: Goal) => setGoals((gs) => (gs.includes(g) ? (gs.length > 1 ? gs.filter((x) => x !== g) : gs) : [...gs, g]));
  // R-168: "Cansadísimo" — ligero al principio, el peso sube poco a poco.
  const [tired, setTired] = useState(false);
  // R-169: historial pegado de WhatsApp (solo en este navegador).
  const [log, setLog] = useState<LogEntry[]>(() => loadLog());
  const [historyOpen, setHistoryOpen] = useState(false);
  // Logo durante la sesión: avisa a la sesión para que pida terminar.
  const [exitSignal, setExitSignal] = useState(0);
  const [duration, setDuration] = useState(45);
  const [mode, setMode] = useState<EquipmentMode>('full_gym');
  // R-150: la web no tiene historial; el press de banca (peso para 8 reps)
  // da el nivel y los pesos de toda la sesión. null = "No lo sé" (sin pesos).
  const [bench, setBench] = useState<number | null>(null);
  // App: sin pregunta de la banca; los pesos salen del historial y las marcas.
  const loads = mode !== 'bodyweight' && (host ? true : bench != null);
  // App: como la web con la banca, pero la banca sale de tus marcas reales.
  const hostBench = useMemo(() => (host ? benchmarksFromHistory(host.benchmarks, exercises, isBodyweightExercise) : []), [host?.benchmarks, exercises]); // eslint-disable-line react-hooks/exhaustive-deps
  const hostLevel = useMemo(() => (host ? levelFromHistory(host.benchmarks, exercises) : null), [host?.benchmarks, exercises]); // eslint-disable-line react-hooks/exhaustive-deps
  const level = host ? hostLevel ?? host.level : loads ? levelFromBench(benchOneRm(bench!)) : null;
  /** Lo hecho antes (app: su historial; web: lo importado en este navegador). */
  const past = host ? host.sessions : log.length ? asSessions(log) : null;
  const benchmarksNow = () => (host ? hostBench : loads ? benchmarksFromBench(bench!, exercises, isBodyweightExercise) : undefined);
  // App: se recuerdan las respuestas (y sirven al volver a una sesión en curso).
  const prefsLoaded = useRef(!host);
  const [prefsReady, setPrefsReady] = useState(!host);
  useEffect(() => {
    if (!host) return;
    void AsyncStorage.getItem(PREFS_KEY).then((raw) => {
      try {
        const v = raw ? (JSON.parse(raw) as { goals?: Goal[]; duration?: number; mode?: EquipmentMode; tired?: boolean; day?: string }) : {};
        if (v.goals?.length) setGoals(v.goals);
        if (v.duration && DURATIONS.includes(v.duration)) setDuration(v.duration);
        // Material: siempre gimnasio al abrir (usuario 2026-11-28); "Sin material" se marca el día que toca.
        // "Cansadísimo" es de hoy: mañana no sigue puesto (R-237).
        if (typeof v.tired === 'boolean' && v.day === todayIso) setTired(v.tired);
      } catch {
        /* datos corruptos: se ignoran */
      }
      prefsLoaded.current = true;
      setPrefsReady(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  // R-210: estiramientos (en casa, sin material): otra opción de "¿Qué entrenas?".
  // Tres puertas arriba (Steve Jobs, 2026-11-28): con plan · libre · estirar.
  const [door, setDoor] = useState<'plan' | 'free' | 'stretch'>('plan');
  const stretch = door === 'stretch';
  const [stretchMin, setStretchMin] = useState<number>(10);
  const [stretchPlan, setStretchPlan] = useState<StretchPlanRow[] | null>(null);
  const [stretchRun, setStretchRun] = useState(false);
  // R-216: semana de descarga (sugerida desde tus datos; aceptada = hasta el domingo).
  const DELOAD_KEY = 'fittrack.deload.v1';
  const [deload, setDeload] = useState<{ until?: string; snooze?: string }>({});
  useEffect(() => {
    if (!host) return;
    void AsyncStorage.getItem(DELOAD_KEY).then((raw) => {
      try {
        setDeload(raw ? JSON.parse(raw) : {});
      } catch {
        /* datos corruptos: se ignoran */
      }
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const saveDeload = (d: { until?: string; snooze?: string }) => {
    setDeload(d);
    void AsyncStorage.setItem(DELOAD_KEY, JSON.stringify(d));
  };
  const todayIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const sundayIso = (() => {
    const d = new Date();
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  })();
  // R-217: tu mejor 1RM estimado por ejercicio antes de hoy (para los récords del resumen).
  const pastBests = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of past || []) {
      for (const e of x.exercises) for (const st of e.sets) if (st.weight_kg > 0 && st.reps > 0) m.set(e.exercise_id, Math.max(m.get(e.exercise_id) || 0, st.weight_kg * (1 + st.reps / 30)));
    }
    return m;
  }, [past]);
  const deloadOn = !!deload.until && deload.until >= todayIso;
  const deloadTip = useMemo(() => (host && !deloadOn && !(deload.snooze && deload.snooze >= todayIso) ? deloadAdvice(host.sessions, todayIso) : null), [host?.sessions, deloadOn, deload.snooze, todayIso]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => host?.onStretching?.(stretchRun), [stretchRun]); // eslint-disable-line react-hooks/exhaustive-deps
  // R-152: la sesión en marcha (solo web, en memoria: no se guarda nada).
  const [localRunning, setLocalRunning] = useState<WsState | null>(null);
  const running = host ? host.active?.ws ?? null : localRunning;
  const runningKind = host?.active?.kind ?? 'training';
  const setRunning = (ws: WsState | null) => (host ? host.onActive(ws, 'training') : setLocalRunning(ws));
  const cardioMin = Math.max(10, Math.round(duration / 3));
  const start = () => {
    if (stretchPlan) {
      setStretchRun(true);
      setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), 0);
      return;
    }
    if (!plan) return;
    setRunning({
      // R-232: el peso se adapta entre series (cansado o semana ligera: nunca sube).
      adapt: plan.tired || deloadOn ? 'noRaise' : 'full',
      // R-214: el primer ejercicio con carga empieza con 2 series ligeras.
      ...addWarmup(startSession(
        plan.exercises,
        (id) => {
          const e = byId.get(id);
          return { cardio: e?.muscle_group === 'cardio', bodyweight: !e || isBodyweightExercise(e), hold: isHold(id) };
        },
        cardioMin,
        Date.now(),
        // R-208: el tiempo elegido; si vas tarde, los descansos se acortan un poco.
        duration,
      ), (id, kg) => snapWeight(byId.get(id)?.equipment, kg, byId.get(id)?.name_en)),
    });
    setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), 0);
  };
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useScrollTopRef(scrollRef);

  useEffect(() => {
    void loadFonts();
    if (!host) setLanguage(browserLang());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (host || typeof document === 'undefined') return;
    document.documentElement.lang = lang;
    document.title = `FitTrack · ${t('qs_title')}`;
  }, [lang, t]);

  // Tras crear la primera sesión, en pantalla ancha cada respuesta la
  // actualiza al momento (se ve al lado). En móvil la sesión queda debajo:
  // se quita y el botón la vuelve a crear (y baja hasta ella).
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    setPlan((prev) => (prev && wide ? build([]) : null));
    if (host && prefsLoaded.current) void AsyncStorage.setItem(PREFS_KEY, JSON.stringify({ goals, duration, mode, tired, day: todayIso }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, goals, tired, duration, mode, bench]);

  // Lo que la web puede proponer: nada avanzado y solo lo que permite el material.
  const allowed = (e: Exercise) => plannerAllows(e, mode);
  const infoOf = (id: string) => {
    const e = byId.get(id);
    return { cardio: e?.muscle_group === 'cardio', bodyweight: !e || isBodyweightExercise(e), hold: isHold(id) };
  };
  // R-184: variedad. Cada "Crear entreno" mezcla distinto (semilla nueva);
  // cambiar una respuesta en pantalla ancha mantiene la mezcla.
  const seedRef = useRef(Date.now());
  const avoidIds = () => (past ? recentlyDoneIds(past, 4) : []);
  /** Un ejercicio de la base listo para la sesión, con SU peso (no el del original). */
  const altFor = (cur: WsExercise, e: ExerciseRow): WsExercise => {
    // R-237: las series y reps de TRABAJO que faltan (nunca las 8 o 4 reps de una serie ligera).
    const { set: pend, left: todo } = pendingWork(cur);
    const left = Math.max(1, todo);
    const goalReps = pend.plan ?? pend.reps;
    const benchmarks = benchmarksNow();
    const recent = past ? recentRows(past) : undefined;
    const intensity = level ? intensityForLevel(level) : ('moderate' as const);
    // Aguante ↔ repeticiones: no se heredan los segundos como reps (ni al revés).
    const reps = isHold(e.id) ? (cur.hold ? goalReps : holdSeconds(goals)) : cur.hold ? repsForGoal(goals, intensity) : goalReps || 10;
    const w = weightForExercise(e, { benchmarks, recent, mode, intensity, reps });
    // Cansado o semana ligera: el nuevo también va más ligero, como el que sustituye (R-237).
    const i = plan ? plan.exercises.findIndex((x) => x.exercise_id === cur.id) : -1;
    const n = plan ? plan.exercises.length : 0;
    const light = running?.free
      ? 1
      : (tired ? (i >= 0 && n > 1 ? TIRED_FROM + ((TIRED_TO - TIRED_FROM) * i) / (n - 1) : TIRED_FROM) : 1) * (deloadOn ? 0.9 : 1);
    const kg = w ? snapWeight(e.equipment, w.weight_kg * light, e.name_en) : 0;
    // Y descansa lo suyo, no lo del anterior.
    const r = e.muscle_group === 'cardio' ? null : planRest(e, { goals, reps, kg, tired: tired && !running?.free });
    return exerciseFromRow(
      { exercise_id: e.id, sets: left, reps, rest_sec: r ? r.sec : cur.rest, ...(r ? { rest_why: r.why } : {}), recommended_weight_kg: kg },
      infoOf,
      pend.min || cardioMin,
    );
  };
  // R-177/R-184: la recomendada + opciones (mismo grupo, material parecido), con SU peso.
  const alternatives = (cur: WsExercise, taken: string[]): WsExercise[] => {
    const orig = byId.get(cur.id);
    if (!orig) return [];
    const pend = pendingWork(cur).set;
    const benchmarks = benchmarksNow();
    const recent = past ? recentRows(past) : undefined;
    const intensity = level ? intensityForLevel(level) : ('moderate' as const);
    return suggestAlternatives(orig, exercises.filter(allowed), { mode, benchmarks, recent, intensity, reps: (pend.plan ?? pend.reps) || 10, exclude: taken, avoid: avoidIds(), limit: 12 }).map((e) => altFor(cur, e));
  };
  // R-185: "O elígelo tú" — cualquier ejercicio, en cualquier idioma, y si sirve.
  const searchAlt = (cur: WsExercise, taken: string[], query: string): ChangeHit[] => {
    const orig = byId.get(cur.id);
    const order = { same: 0, other: 1, gear: 2 } as const;
    return searchExercises(exercises, query)
      .filter((e) => !taken.includes(e.id))
      .map((e, i) => ({ e, i, fit: allowed(e) && fitsMode(e, mode) ? exerciseFit(orig, e, mode) : ('gear' as const) }))
      .sort((a, b) => order[a.fit] - order[b.fit] || a.i - b.i)
      .map(({ e, fit }) => ({ id: e.id, group: e.muscle_group, name: exName(e, lang), sub: '', fit }));
  };
  const buildAlt = (cur: WsExercise, id: string): WsExercise | null => {
    const e = byId.get(id);
    return e ? altFor(cur, e) : null;
  };

  // Brazos según el día: en empuje, tríceps; en tirón, bíceps (como en un
  // gimnasio de verdad). Dentro de cada grupo, el multiarticular primero.
  const build = (exclude: string[]) => {
    const prefer = { ...PREFER };
    for (const e of exercises) {
      if (e.muscle_group !== 'arms') continue;
      const tri = TRICEPS.test(e.name_en);
      if ((focus === 'push' && !tri) || (focus === 'pull' && tri)) prefer[e.id] = (prefer[e.id] || 0) - 6;
    }
    // Mismas reglas para la sesión base y para cada ejercicio extra.
    const genOpts = (extraExclude: string[]) => ({
      groups: FOCUS_GROUPS[focus],
      equipment_mode: mode,
      experience: level ?? 'intermediate',
      // Marcas estimadas desde la banca → peso recomendado en cada ejercicio con carga.
      benchmarks: benchmarksNow(),
      // Los clásicos con dibujo real primero: reconocibles y con imagen en cada fila.
      prefer,
      // R-184: los clásicos siguen delante, pero no siempre los mismos.
      seed: seedRef.current,
      variety: 3,
      avoid_ids: avoidIds(),
      intensity: level ? intensityForLevel(level) : ('moderate' as const),
      goals,
      // Historial importado de WhatsApp → pesos de lo que ya hiciste.
      recent: past ? recentRows(past) : undefined,
      exercises,
      // La web no pregunta el nivel: nada avanzado (pinos, muscle-ups…), y sin
      // gimnasio nada que necesite máquina; sin material, tampoco barra fija.
      exclude_ids: [
        ...exclude,
        ...extraExclude,
        ...exercises.filter((e) => !allowed(e)).map((e) => e.id),
      ],
    });
    const plan = generateWorkout(genOpts([]));
    const order = plan.muscle_groups;
    const groupOf = (id: string) => byId.get(id)?.muscle_group || '';
    const isCompound = (id: string) => COMPOUND.test(byId.get(id)?.name_en || '');
    const isCardio = (id: string) => groupOf(id) === 'cardio';
    // Series según el nivel (principiante una menos, avanzado una más).
    const scheme = schemeFor(goals);
    const baseSets = level ? setsForLevel(scheme.sets, level) : scheme.sets;
    plan.exercises = plan.exercises.map((x) => ({ ...x, sets: baseSets }));
    // R-153: ejercicios, series y descansos caben en el tiempo elegido (máximo).
    // R-233: ya con los descansos buenos (antes se llenaba con los viejos, más cortos,
    // y luego había que recortarlos) y dejando sitio a las 2 series ligeras.
    const bm = new Map((benchmarksNow() || []).map((b) => [b.exercise_id, b.estimated_1rm]));
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const withRest = <T extends (typeof plan.exercises)[number]>(x: T): T => {
      const e = byId.get(x.exercise_id);
      if (!e || e.muscle_group === 'cardio') return x;
      const e1 = bm.get(x.exercise_id) ?? (host ? exerciseHistory(x.exercise_id, host.sessions, iso)[0]?.e1rm : undefined) ?? null;
      const r = planRest(e, { goals, reps: x.reps, kg: x.recommended_weight_kg, oneRm: e1, tired });
      return { ...x, rest_sec: r.sec, rest_why: r.why };
    };
    /** Minutos de las series ligeras (van con el primer ejercicio con peso que se mueve). */
    const lightMin = (rows: { exercise_id: string; recommended_weight_kg: number }[]) => {
      const x = rows.find((r) => { const i = infoOf(r.exercise_id); return !i.cardio && !i.bodyweight && !i.hold; });
      const e = x && byId.get(x.exercise_id);
      return x && e ? warmupFor(x.recommended_weight_kg, (v) => snapWeight(e.equipment, v, e.name_en)).reduce((a, w) => a + workSec(w.reps) + LIGHT_REST, 0) / 60 : 0;
    };
    plan.exercises = plan.exercises.map(withRest);
    plan.exercises = fitToDuration(plan.exercises, duration - lightMin(plan.exercises), {
      isCardio,
      cardioMin,
      baseSets,
      groupOf,
      // Otro ejercicio: del grupo con menos ejercicios y que no repita movimiento.
      more: (taken) => {
        const keys = new Set(taken.map((id) => movementKey(byId.get(id)!)));
        const cands = generateWorkout(genOpts(taken)).exercises.filter((x) => !keys.has(movementKey(byId.get(x.exercise_id)!)));
        const n = (g: string) => taken.filter((id) => groupOf(id) === g).length;
        const best = cands.sort((a, b) => n(groupOf(a.exercise_id)) - n(groupOf(b.exercise_id)))[0];
        return best ? withRest(best) : null;
      },
    }) as typeof plan.exercises;
    plan.exercises = plan.exercises
      .map((x, i) => ({ x, i }))
      .sort((a, b) =>
        order.indexOf(groupOf(a.x.exercise_id)) - order.indexOf(groupOf(b.x.exercise_id)) ||
        Number(isCompound(b.x.exercise_id)) - Number(isCompound(a.x.exercise_id)) ||
        a.i - b.i,
      )
      .map(({ x }) => x);
    // R-213: lo que se hace en el mismo puesto (banco, mancuernas, rack, polea) va seguido,
    // si trabaja otro músculo; los multiarticulares siguen primero.
    plan.exercises = orderByStation(plan.exercises, (id) => {
      const e = byId.get(id)!;
      return { station: stationOf(e), group: e.muscle_group, compound: isCompound(id) };
    });
    // Cansadísimo: rampa sobre el orden final; luego, pesos que existen (R-171).
    // App (R-209): con historial manda lo que levantaste de verdad en tus últimas
    // sesiones de ese ejercicio (subir, mantener, bajar o volver tras una pausa).
    const intensity = level ? intensityForLevel(level) : ('moderate' as const);
    if (host && !tired) {
      plan.exercises = plan.exercises.map((x) => {
        const e = byId.get(x.exercise_id);
        if (!e || e.muscle_group === 'cardio' || isBodyweightExercise(e)) return x;
        const hw = historyWeight(x.exercise_id, host.sessions, x.reps, iso, {
          next: (kg) => stepWeight(e.equipment, kg, 1, e.name_en),
          prev: (kg) => stepWeight(e.equipment, kg, -1, e.name_en),
          snap: (kg) => snapWeight(e.equipment, kg, e.name_en),
          fromOneRm: (e1, reps) => weightFromOneRm(e1, reps, intensity),
        });
        return hw ? { ...x, recommended_weight_kg: hw.kg, weight_source: 'history' as const, weight_why: hw.why, weight_n: hw.sessions } : x;
      });
    }
    if (tired) plan.exercises = applyTired(plan.exercises);
    // R-216: semana ligera aceptada → una serie menos y −10 % de peso.
    if (deloadOn) plan.exercises = applyDeload(plan.exercises);
    plan.exercises = snapPlan(plan.exercises, (id) => byId.get(id));
    // Aguantes (plancha, sentadilla en pared…): segundos, no repeticiones.
    plan.exercises = plan.exercises.map((x) => (isHold(x.exercise_id) ? { ...x, reps: holdSeconds(goals) } : x));
    // R-208: el descanso de cada ejercicio según objetivo, carga, movimiento y energía;
    // otra vez con los pesos finales. Si ya no cabe: menos series y, solo si no
    // basta, todos los descansos un poco más cortos (R-233).
    const minutes = (rows: typeof plan.exercises) => planMinutes(rows, isCardio, cardioMin) + lightMin(rows);
    plan.exercises = trimSets(plan.exercises.map(withRest), duration, isCardio, minutes);
    plan.exercises = balanceSets(plan.exercises, duration, isCardio, minutes);
    plan.exercises = fitRests(plan.exercises, duration, minutes);
    plan.tired = tired || undefined;
    plan.estimated_duration_min = Math.round(minutes(plan.exercises));
    return plan;
  };
  /** Grupos entrenados en los últimos 3 días (el más reciente primero): se estiran antes. */
  const recentGroups = () => {
    const out: string[] = [];
    const since = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
    for (const x of past || []) {
      if (x.date < since) continue;
      for (const e of x.exercises) {
        const g = byId.get(e.exercise_id)?.muscle_group;
        if (g && g !== 'cardio' && !out.includes(g)) out.push(g);
      }
    }
    return out;
  };
  const create = (exclude: string[] = []) => {
    seedRef.current = Date.now();
    if (door === 'free') {
      startScratch();
      return;
    }
    if (stretch) {
      setPlan(null);
      setStretchPlan(planStretches(stretchMin, recentGroups()));
      if (!wide) setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), 30);
      return;
    }
    setStretchPlan(null);
    setPlan(build(exclude));
    // En móvil las preguntas se pliegan en un resumen: se vuelve arriba.
    if (!wide) setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), 30);
  };

  const createKey = door === 'free' ? 'web_start' : stretch ? 'str_create' : 'web_create';
  const stickyCreate = !wide && !plan && !stretchPlan && !running && !stretchRun;
  // App (R-200): con el entreno creado, "Empezar entreno" queda fijo encima de la
  // barra (si no, la barra lo tapaba). Una sola acción principal, siempre visible.
  const stickyStart = !!host && !wide && (!!plan || !!stretchPlan) && !running && !stretchRun;
  const goHome = () => {
    if (running) {
      setExitSignal((n) => n + 1);
      return;
    }
    setPlan(null);
    setStretchPlan(null);
    setStretchRun(false);
    setDetail(null);
    setHistoryOpen(false);
    setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), 0);
  };

  const focusLabel = (f: Focus) => (f === 'full' ? t('group_full_body') : splitLabel(FOCUS_GROUPS[f], t));
  const detailEx = detail ? byId.get(detail) ?? null : null;

  const form = (
    <View style={[styles.form, wide && { width: 440 }]}>
      <Text style={[styles.h1, { color: p.text }, wide && styles.h1Wide]} accessibilityRole="header">
        {t('qs_title')}
      </Text>
      {/* Tres puertas, una decisión: planificar, ir sobre la marcha o estirar. */}
      <View style={[styles.doors, { borderColor: p.border }]} accessibilityRole="tablist">
        {(['plan', 'free', 'stretch'] as const).map((d) => {
          const on = door === d;
          return (
            <Pressable
              key={d}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => { setDoor(d); setPlan(null); setStretchPlan(null); }}
              style={({ pressed }) => [styles.door, on && { backgroundColor: p.text }, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[styles.doorText, { color: on ? p.bg : p.secondary }]} numberOfLines={1}>{t(`door_${d}`)}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.tagline, styles.doorHint, { color: p.secondary }]}>{t(door === 'free' ? 'door_free_hint' : stretch ? 'str_hint' : 'web_tagline')}</Text>
      {/* Un tick: gimnasio por defecto; "Sin material" = solo peso corporal, sin barra ni paralelas (en casa). */}
      {stretch ? null : (
        <Question label={t('web_q_equipment')}>
          <Chip label={t('web_eq_bodyweight')} on={mode === 'bodyweight'} onPress={() => setMode((m) => (m === 'bodyweight' ? 'full_gym' : 'bodyweight'))} multi />
        </Question>
      )}
      {/* R-216: una semana más ligera, solo si tus datos lo piden (se sugiere, no se impone). */}
      {door !== 'plan' ? null : deloadTip ? (
        <View style={[styles.deload, { borderColor: p.border, backgroundColor: p.card }]}>
          <Text style={[styles.deloadTitle, { color: p.text }]}>{t('dl_title')}</Text>
          <Text style={[styles.deloadText, { color: p.secondary }]}>
            {deloadTip.why === 'drop' ? t('dl_drop', { count: deloadTip.n }) : t('dl_streak', { n: deloadTip.n })}
          </Text>
          <View style={styles.deloadRow}>
            <Pressable accessibilityRole="button" onPress={() => saveDeload({ until: sundayIso })} style={({ pressed }) => [styles.change, { borderColor: p.text, opacity: pressed ? 0.6 : 1 }]}>
              <Text style={[styles.changeText, { color: p.text }]}>{t('dl_accept')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => saveDeload({ ...deload, snooze: sundayIso })} style={({ pressed }) => [styles.deloadLater, { opacity: pressed ? 0.6 : 1 }]}>
              <Text style={[styles.changeText, { color: p.secondary }]}>{t('dl_later')}</Text>
            </Pressable>
          </View>
        </View>
      ) : deloadOn ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${t('dl_on')}. ${t('dl_undo')}`} onPress={() => saveDeload({ snooze: sundayIso })} style={({ pressed }) => [styles.deloadOn, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={[styles.deloadText, { color: p.text }]}>{t('dl_on')} <Text style={{ textDecorationLine: 'underline', color: p.secondary }}>{t('dl_undo')}</Text></Text>
        </Pressable>
      ) : null}

      {/* App: lo que toca hoy según tu historial viene ya marcado (sin más texto: igual que la web). */}
      {stretch ? (
        <Question label={t('gen_duration')}>
          {STRETCH_DURATIONS.map((d) => (
            <Chip key={d} label={`${d} min`} on={stretchMin === d} onPress={() => setStretchMin(d)} />
          ))}
        </Question>
      ) : door === 'free' ? (
        // Libre: solo el objetivo (decide repeticiones y descanso); lo demás, sobre la marcha.
        <Question label={t('web_q_goal')} hint={t('web_q_goal_hint')} multi>
          {GOALS.map((g) => (
            <Chip key={g} label={t(`goal_${g}`)} on={goals.includes(g)} onPress={() => toggleGoal(g)} multi />
          ))}
        </Question>
      ) : (
      <>
      <Question label={t('web_q_focus')}>
        {FOCI.map((f) => (
          <Chip key={f} label={focusLabel(f)} on={focus === f} onPress={() => setFocus(f)} />
        ))}
      </Question>
      <Question label={t('web_q_goal')} hint={t('web_q_goal_hint')} multi>
        {GOALS.map((g) => (
          <Chip key={g} label={t(`goal_${g}`)} on={goals.includes(g)} onPress={() => toggleGoal(g)} multi />
        ))}
      </Question>
      <Question label={t('gen_duration')}>
        {DURATIONS.map((d) => (
          <Chip key={d} label={durLabel(d)} on={duration === d} onPress={() => setDuration(d)} />
        ))}
      </Question>
      {/* Sin historial: una pregunta da el nivel y los pesos (solo si hay carga). */}
      {mode !== 'bodyweight' && !host ? (
        <Question label={t('web_q_bench')} hint={t('web_q_bench_hint')}>
          <Chip label={t('web_bench_unknown')} on={bench == null} onPress={() => setBench(null)} />
          {BENCH_CHOICES.map((kg) => (
            <Chip key={kg} label={`${kg} kg`} on={bench === kg} onPress={() => setBench(kg)} />
          ))}
        </Question>
      ) : null}

      {/* Un solo interruptor: casi siempre es "normal"; se marca solo el día que hace falta. */}
      <Question label={t('web_q_today')} hint={tired ? t('web_tired_hint') : undefined} multi>
        <Chip label={t('web_today_tired')} on={tired} onPress={() => setTired((v) => !v)} multi />
      </Question>
      </>
      )}

      {/* Móvil: el botón vive fijo abajo (siempre a la vista); aquí solo en ancho. */}
      {(wide && plan) || !wide ? null : (
      <Pressable
        accessibilityRole="button"
        onPress={() => create()}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
          styles.primary,
          { backgroundColor: p.accent, opacity: pressed ? 0.85 : hovered ? 0.92 : 1 },
        ]}
      >
        <Text style={[styles.primaryText, { color: p.onAccent }]}>{t(createKey)}</Text>
      </Pressable>
      )}
      {/* R-169: historial con WhatsApp (pegar la conversación). En la app, el Historial va debajo. */}
      {host ? null : (
      <Pressable
        accessibilityRole="button"
        onPress={() => setHistoryOpen(true)}
        style={({ pressed }) => [styles.histLink, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Text style={[styles.histText, { color: p.secondary }]}>
          {log.length ? t('wa_history_n', { count: log.length }) : t('wa_history_link')}
        </Text>
      </Pressable>
      )}
    </View>
  );

  // Pantalla ancha sin sesión todavía: la columna derecha ya existe (sin
  // saltos de diseño) con un estado vacío sereno: tres dibujos y una frase.
  const empty = wide && !plan ? (
    <View style={[styles.result, styles.empty, { flex: 1, marginLeft: 48, marginTop: 0, borderColor: p.border }]}>
      <View style={styles.emptyArt} accessibilityElementsHidden>
        {['back_squat', 'incline_bench_press', 'pull_ups'].map((id) => (
          <ExerciseThumb key={id} id={id} group="legs" size={120} color={p.dim} />
        ))}
      </View>
      <Text style={[styles.emptyText, { color: p.secondary }]}>{t('web_empty')}</Text>
    </View>
  ) : null;

  /** El peso más alto de la última vez (para "sube desde 60 kg"). */
  const lastKg = (x: { exercise_id: string }) => (host ? exerciseHistory(x.exercise_id, host.sessions, new Date().toISOString().slice(0, 10))[0]?.top ?? 0 : 0);
  // Si todas las series son iguales, se dice una vez arriba.
  // El descanso ya no se lista: es automático y se explica en la pantalla de descanso.
  const schemeOf = (x: { exercise_id: string; sets: number; reps: number }) => `${x.sets}\u00a0×\u00a0${x.reps}${isHold(x.exercise_id) ? '\u00a0s' : ''}`;
  const schemes = plan ? [...new Set(plan.exercises.map(schemeOf))] : [];
  const sameScheme = schemes.length === 1 ? schemes[0] : null;
  // Índice del primer ejercicio con peso (sin cardio ni peso corporal): ahí van las 2 series ligeras (addWarmup).
  const warmAt = plan ? plan.exercises.findIndex((x) => { const e = byId.get(x.exercise_id); return !!e && e.muscle_group !== 'cardio' && !isBodyweightExercise(e) && !isHold(e.id); }) : -1;

  // R-210: los estiramientos elegidos (nombre, tiempo, lados) y empezar.
  const stretchResult = stretchPlan ? (
    <View style={[styles.result, wide ? { flex: 1, marginLeft: 48, marginTop: 0 } : null, { borderColor: p.border, backgroundColor: p.card }]} accessibilityLiveRegion="polite">
      <View style={styles.resultHead}>
        <Text style={[styles.resultTitle, { color: p.text, flex: 1 }]} accessibilityRole="header">{t('str_focus')}</Text>
        {!wide ? (
          <Pressable accessibilityRole="button" onPress={() => setStretchPlan(null)} style={({ pressed }) => [styles.change, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}>
            <Text style={[styles.changeText, { color: p.text }]}>{t('home_change_split')}</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={[styles.resultMeta, { color: p.secondary }]}>{t('str_meta', { n: stretchPlan.length, min: Math.round(planSeconds(stretchPlan) / 60) })}</Text>
      {stretchPlan.map((r) => {
        const st = STRETCH_BY_ID.get(r.id);
        if (!st) return null;
        return (
          <View key={r.id} style={[styles.row, { borderTopColor: p.border }]} accessible accessibilityLabel={`${st.name[lang as Lang4]}, ${r.sides === 2 ? t('str_hold_sides', { s: r.hold }) : t('str_hold', { s: r.hold })}`}>
            <View style={[styles.glyph, { borderColor: p.border }]} accessibilityElementsHidden>
              <GroupGlyph group={st.group} size={30} color={p.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowName, { color: p.text }]} numberOfLines={2}>{st.name[lang as Lang4]}</Text>
              <Text style={[styles.rowSets, { color: p.secondary }]}>{r.sides === 2 ? t('str_hold_sides', { s: r.hold }) : t('str_hold', { s: r.hold })}</Text>
            </View>
          </View>
        );
      })}
      <Text style={[styles.tip, { color: p.secondary, borderTopColor: p.border }]}>{t('str_safety')}</Text>
      {stickyStart ? null : (
        <Pressable accessibilityRole="button" onPress={start} style={({ pressed }) => [styles.primary, { marginTop: 12, backgroundColor: p.accent, opacity: pressed ? 0.85 : 1 }]}>
          <Text style={[styles.primaryText, { color: p.onAccent }]}>{t('str_start')}</Text>
        </Pressable>
      )}
    </View>
  ) : null;

  /** R-220: un ejercicio elegido sobre la marcha → fila (peso de tu historial, descanso adaptado). */
  const rowFor = (id: string) => {
    const e = byId.get(id);
    if (!e) return null;
    const intensity = level ? intensityForLevel(level) : ('moderate' as const);
    const cardio = e.muscle_group === 'cardio';
    const scheme = schemeFor(goals);
    const reps = isHold(id) ? holdSeconds(goals) : repsForGoal(goals, intensity);
    const iso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const hw = host && !cardio && !isBodyweightExercise(e)
      ? historyWeight(id, host.sessions, reps, iso, {
          next: (kg) => stepWeight(e.equipment, kg, 1, e.name_en),
          prev: (kg) => stepWeight(e.equipment, kg, -1, e.name_en),
          snap: (kg) => snapWeight(e.equipment, kg, e.name_en),
          fromOneRm: (e1, r) => weightFromOneRm(e1, r, intensity),
        })
      : null;
    const w = hw ? { weight_kg: hw.kg } : weightForExercise(e, { benchmarks: benchmarksNow(), recent: past ? recentRows(past) : undefined, mode, intensity, reps });
    const kg = cardio ? 0 : w?.weight_kg ?? 0;
    const r = planRest(e, { goals, reps, kg }); // en Libre no se pregunta si estás cansado (R-237)
    const row = snapPlan([{ exercise_id: id, sets: cardio ? 1 : level ? setsForLevel(scheme.sets, level) : scheme.sets, reps, rest_sec: r.sec, rest_why: r.why, recommended_weight_kg: kg, weight_source: (hw ? 'history' : w ? 'benchmark' : 'conservative') as 'history' | 'benchmark' | 'conservative', ...(hw ? { weight_why: hw.why, weight_n: hw.sessions } : {}) }], (x) => byId.get(x))[0];
    return row;
  };
  /** R-220: "Crear entrenamiento desde 0": la sesión empieza vacía y eliges cada ejercicio sobre la marcha. */
  const startScratch = () => {
    setRunning({ ...startFree(Date.now(), duration), adapt: deloadOn ? 'noRaise' : 'full' });
    setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), 0);
  };
  const freeOpts = {
    // Solo lo que permite el material (con "Sin material", nada de barras, discos ni máquinas).
    exercises: exercises.filter((e) => allowed(e) && fitsMode(e, mode)),
    build: (id: string) => {
      const row = rowFor(id);
      return row ? exerciseFromRow(row, infoOf, cardioMin) : null;
    },
    snap: (id: string, kg: number) => snapWeight(byId.get(id)?.equipment, kg, byId.get(id)?.name_en),
  };

  const result = plan ? (
    <View
      style={[styles.result, wide ? { flex: 1, marginLeft: 48, marginTop: 0 } : null, { borderColor: p.border, backgroundColor: p.card }]}
      accessibilityLiveRegion="polite"
    >
      {/* Móvil: las preguntas se pliegan y "Cambiar" vive junto al título.
          Ancho: lo elegido ya se ve a la izquierda; aquí solo series y descanso. */}
      <View style={styles.resultHead}>
        <Text style={[styles.resultTitle, { color: p.text, flex: 1 }]} accessibilityRole="header">
          {focusLabel(focus)}
        </Text>
        {!wide ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setPlan(null)}
            style={({ pressed }) => [styles.change, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={[styles.changeText, { color: p.text }]}>{t('home_change_split')}</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={[styles.resultMeta, { color: p.secondary }]}>
        {(wide
          ? [tired ? t('web_today_tired') : null, level ? t(`level_${level}`) : null, sameScheme]
          : [goals.map((g) => t(`goal_${g}`)).join(' + '), tired ? t('web_today_tired') : null, level ? t(`level_${level}`) : null, durLabel(plan.estimated_duration_min || duration), t(`web_eq_${mode}`), sameScheme]
        ).filter(Boolean).join(' · ')}
      </Text>
      {plan.exercises.map((x, i) => {
        const e = byId.get(x.exercise_id);
        if (!e) return null;
        const cardio = e.muscle_group === 'cardio';
        // Peso recomendado (desde la banca); en mancuernas, por mano.
        const kg = x.recommended_weight_kg > 0 ? (perHand(e) ? t('web_kg_hand', { kg: fmtKg(x.recommended_weight_kg, lang) }).replace(/(\d) kg/, '$1\u00a0kg') : `${fmtKg(x.recommended_weight_kg, lang)}\u00a0kg`) : null;
        // R-209: de dónde sale el peso (subir, mantener, bajar, volver tras una pausa).
        const why = kg && x.weight_why && x.weight_why !== 'same' ? t(`w_why_${x.weight_why}`, { kg: fmtKg(x.weight_why === 'up' ? lastKg(x) : x.recommended_weight_kg, lang) }) : null;
        // Las 2 series ligeras van con el primer ejercicio de fuerza (las mismas que en la sesión) y se
        // listan como series normales, en el mismo formato y sin nombre aparte (R-230).
        const warm = i === warmAt && kg ? warmupFor(x.recommended_weight_kg, (v) => snapWeight(e.equipment, v, e.name_en)) : [];
        const lightLines = warm.map((w) => `1\u00a0×\u00a0${w.reps} · ${perHand(e) ? t('web_kg_hand', { kg: fmtKg(w.kg, lang) }).replace(/(\d) kg/, '$1\u00a0kg') : `${fmtKg(w.kg, lang)}\u00a0kg`}`);
        const line = cardio ? `${cardioMin} min` : [sameScheme && !warm.length ? null : schemeOf(x), kg, why].filter(Boolean).join(' · ');
        return (
          <Pressable
            key={x.exercise_id}
            accessibilityRole="button"
            accessibilityLabel={`${i + 1}. ${exName(e, lang)}. ${t('web_tap_hint')}`}
            onPress={() => setDetail(x.exercise_id)}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.row,
              { borderTopColor: p.border, backgroundColor: hovered ? 'rgba(255,255,255,0.05)' : 'transparent', opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={[styles.glyph, { borderColor: p.border }]} accessibilityElementsHidden>
              <ExerciseThumb id={e.id} group={e.muscle_group} size={56} color={p.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowName, { color: p.text }]} numberOfLines={2}>
                {exName(e, lang)}
              </Text>
              {lightLines.map((l) => (
                <Text key={l} style={[styles.rowSets, { color: kg && sameScheme ? p.text : p.secondary }]}>{l}</Text>
              ))}
              {/* Series y descanso: si son iguales en todos, ya están arriba (una vez). */}
              {line ? (
                <Text style={[styles.rowSets, { color: kg && sameScheme ? p.text : p.secondary }]}>{line}</Text>
              ) : null}
            </View>
            <Chevron color={p.secondary} />
          </Pressable>
        );
      })}
      {/* El consejo del peso solo si hay algo que cargar. */}
      {mode !== 'bodyweight' ? (
        <Text style={[styles.tip, { color: p.secondary, borderTopColor: p.border }]}>{t(host ? (past?.length || host.benchmarks.length ? 'app_weight_tip_history' : 'app_weight_tip_new') : loads ? 'web_weight_tip_bench' : 'web_weight_tip')}</Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => create(plan.exercises.map((x) => x.exercise_id))}
        style={({ pressed }) => [styles.secondary, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}
      >
        <Text style={[styles.secondaryText, { color: p.text }]}>{t('web_again')}</Text>
      </Pressable>
      {/* R-220: sin plan: eliges cada ejercicio sobre la marcha (para quien no planea). */}
      <Pressable accessibilityRole="button" onPress={startScratch} style={({ pressed }) => [styles.histLink, { opacity: pressed ? 0.6 : 1 }]}>
        <Text style={[styles.histText, { color: p.secondary, textDecorationLine: 'underline' }]}>{t('free_link')}</Text>
      </Pressable>
      {/* Seguir la sesión de verdad: tiempo, series hechas y descansos (R-152). */}
      {stickyStart ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={start}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
            styles.primary,
            { marginTop: 12, backgroundColor: p.accent, opacity: pressed ? 0.85 : hovered ? 0.92 : 1 },
          ]}
        >
          <Text style={[styles.primaryText, { color: p.onAccent }]}>{t('web_start')}</Text>
        </Pressable>
      )}
    </View>
  ) : null;

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <ScrollView
        ref={scrollRef}
        onScroll={navScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.scroll, stickyCreate && { paddingBottom: 96 }, host && !running && { paddingBottom: NAV_SPACE + (stickyCreate || stickyStart ? 76 : 0) }]}
      >
        <View style={[styles.page, { maxWidth: wide ? 1120 : 560 }]}>
          {/* Cabecera: marca a la izquierda, idioma a la derecha */}
          {/* En la sesión, la pantalla entera es para entrenar (R-160): sin cabecera. */}
          {running || stretchRun ? null : (
          <View style={styles.header}>
            {/* Marca: el icono (círculo de "serie hecha") + el nombre, igual que en el móvil. */}
            {/* R-157: logo y nombre = volver al inicio (en la sesión, pide terminar). */}
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`FitTrack. ${t('web_home')}`}
              onPress={goHome}
              style={({ pressed }) => [styles.brandRow, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Image source={BRAND_ICON} style={styles.brandIcon} accessibilityIgnoresInvertColors />
              <Text style={[styles.brand, { color: p.text }]}>FitTrack</Text>
            </Pressable>
            <View style={styles.langs} accessibilityRole="radiogroup" accessibilityLabel={t('profile_language')}>
              {LANGS.slice()
                .sort((a, b) => ['es', 'en', 'nl', 'fr'].indexOf(a) - ['es', 'en', 'nl', 'fr'].indexOf(b))
                .map((l) => (
                  <Pressable
                    key={l}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: lang === l }}
                    accessibilityLabel={l.toUpperCase()}
                    onPress={() => (host?.onPickLang ? host.onPickLang(l) : setLanguage(l))}
                    style={({ pressed }) => [styles.lang, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Text style={[styles.langText, { color: lang === l ? p.text : p.dim, fontWeight: lang === l ? '800' : '600' }]}>
                      {l.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
            </View>
          </View>
          )}
          {/* App: el calendario arriba (tu progreso), antes de la pantalla de la web. */}
          {running || stretchRun ? null : host?.top}

          {stretchRun && stretchPlan ? (
            <StretchSession
              rows={stretchPlan}
              onExit={() => {
                setStretchRun(false);
                setStretchPlan(null);
              }}
              onFinished={host?.onStretched ? (st: StretchState) => void host.onStretched!(st) : undefined}
            />
          ) : running ? (
            <WebSession
              key={running.started}
              initial={running}
              bests={pastBests}
              free={running.free ? freeOpts : undefined}
              onState={host ? (ws) => host.onActive(ws, runningKind) : undefined}
              onFinished={host ? (ws) => host.onFinished(ws, runningKind, { goals, tired: tired && !ws.free }) : undefined}
              noExtra={runningKind === 'benchmark'}
              onSave={host?.onSaveExtras}
              byId={byId}
              onExit={() => setRunning(null)}
              onNew={() => {
                setRunning(null);
                setPlan(null);
              }}
              exitSignal={exitSignal}
              onAlternatives={runningKind === 'benchmark' ? undefined : alternatives}
              onSearch={searchAlt}
              onBuildAlt={buildAlt}
              onLog={setLog}
              onTop={() => setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), 0)}
              onExtra={(taken) => {
                if (runningKind === 'benchmark') return null;
                // Un ejercicio más, con las mismas reglas (grupo con menos, sin repetir movimiento).
                const keys = new Set(taken.map((id) => movementKey(byId.get(id)!)));
                const cand = build(taken).exercises.find((x) => !taken.includes(x.exercise_id) && !keys.has(movementKey(byId.get(x.exercise_id)!)));
                if (!cand) return null;
                const e = byId.get(cand.exercise_id);
                return exerciseFromRow(cand, () => ({ cardio: e?.muscle_group === 'cardio', bodyweight: !e || isBodyweightExercise(e), hold: !!e && isHold(e.id) }), cardioMin);
              }}
            />
          ) : (
          <View style={wide ? styles.columns : null}>
            {!wide && (plan || stretchPlan) ? null : form}
            {stretchResult ?? result ?? empty}
          </View>
          )}
          {running || stretchRun ? null : host?.below}

          {/* Créditos: dibujos de Everkinetic con licencia CC BY-SA 3.0, modificados
              (el enlace lleva a la lista de originales, fuentes y cambios). */}
          {/* App: los créditos viven en Perfil → "Licencias y créditos" (Inicio, solo lo importante). */}
          {running || host ? null : (
          <View style={styles.footerWrap}>
            <Text style={[styles.footer, { color: p.dim }]}>{t('web_footer')}</Text>
            <View style={styles.footerLinks}>
              {[
                [t('web_footer_drawings'), DRAWINGS_CREDITS],
                [t('credits_license_link'), CC_BY_SA_3],
              ].map(([label, url]) => (
                <Pressable key={url} accessibilityRole="link" onPress={() => void Linking.openURL(url).catch(() => undefined)} style={styles.footerLink}>
                  <Text style={[styles.footer, { color: p.secondary, textDecorationLine: 'underline', marginTop: 0 }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          )}
        </View>
      </ScrollView>
      {/* Móvil: "Crear entreno" (o, en la app con el entreno listo, "Empezar entreno")
          fijo abajo — la acción principal siempre visible (Fase 25, R-200). */}
      {stickyCreate || stickyStart ? (
        // App: el botón flota encima de la barra (sin franja negra), igual de visible.
        <View style={[styles.sticky, host ? { bottom: 0, backgroundColor: 'transparent', borderTopWidth: 0, paddingTop: 28, paddingBottom: NAV_SPACE - 18 } : { backgroundColor: p.bg, borderTopColor: p.border }]}>
          {/* App: fundido corto arriba y fondo sólido debajo (botón y barra sobre negro limpio). */}
          {host ? (
            <>
              <Fade color={p.bg} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 28 }} max={1} />
              <View style={{ position: 'absolute', left: 0, right: 0, top: 28, bottom: 0, backgroundColor: p.bg }} />
            </>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => (stickyStart ? start() : create())}
            style={({ pressed }) => [styles.primary, { marginTop: 0, width: '100%', maxWidth: 520, backgroundColor: p.accent, opacity: pressed ? 0.85 : 1 }]}
          >
            <Text style={[styles.primaryText, { color: p.onAccent }]}>{t(stickyStart ? (stretchPlan ? 'str_start' : 'web_start') : createKey)}</Text>
          </Pressable>
        </View>
      ) : null}
      {historyOpen ? <WebHistory log={log} exercises={exercises} onChange={setLog} onClose={() => setHistoryOpen(false)} /> : null}
      {detailEx ? <ExerciseHowTo exercise={detailEx} onClose={() => setDetail(null)} /> : null}
    </View>
  );
}

function Question({ label, hint, children, multi }: { label: string; hint?: string; children: React.ReactNode; multi?: boolean }) {
  const { p } = useTheme();
  return (
    <View style={styles.q} accessibilityRole={multi ? undefined : 'radiogroup'} accessibilityLabel={hint ? `${label}. ${hint}` : label}>
      <Text style={[styles.qLabel, { color: p.secondary }, hint ? { marginBottom: 4 } : null]}>{label}</Text>
      {/* Aclaración opcional (p. ej. la banca: solo es una estimación para ajustar la sesión). */}
      {hint ? <Text style={[styles.qHint, { color: p.secondary }]}>{hint}</Text> : null}
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

function Chip({ label, on, onPress, multi }: { label: string; on: boolean; onPress: () => void; multi?: boolean }) {
  const { p } = useTheme();
  return (
    <Pressable
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.chip,
        {
          backgroundColor: on ? p.accent : hovered ? 'rgba(255,255,255,0.06)' : 'transparent',
          borderColor: on ? p.accent : p.border,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      <Text style={[styles.chipText, { color: on ? p.onAccent : p.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  deload: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 6, marginTop: 4, marginBottom: 8 },
  deloadTitle: { fontSize: 17, fontWeight: '800' },
  deloadText: { fontSize: 14.5, lineHeight: 20 },
  deloadRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  deloadLater: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  deloadOn: { minHeight: 44, justifyContent: 'center', marginBottom: 4 },
  root: { flex: 1 },
  scroll: { flexGrow: 1, alignItems: 'center' },
  page: { width: '100%', paddingHorizontal: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, paddingBottom: 8 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandIcon: { width: 34, height: 34, borderRadius: 8 },
  brand: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  langs: { flexDirection: 'row' },
  lang: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  langText: { fontSize: 14, letterSpacing: 0.5 },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  form: { width: '100%' },
  doors: { flexDirection: 'row', borderWidth: 1, borderRadius: 26, padding: 4, marginTop: 20 },
  // La frase cambia con la puerta, debajo: las puertas nunca se mueven.
  doorHint: { marginTop: 14 },
  door: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  doorText: { fontSize: 15, fontWeight: '700' },
  h1: { fontSize: 34, fontWeight: '800', letterSpacing: -0.8, marginTop: 16 },
  h1Wide: { fontSize: 44, marginTop: 28 },
  tagline: { fontSize: 17, lineHeight: 24, marginTop: 8 },
  q: { marginTop: 24 },
  qHint: { fontSize: 15, lineHeight: 21, marginBottom: 12 },
  qLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 15, fontWeight: '600' },
  primary: { marginTop: 32, minHeight: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 17, fontWeight: '800' },
  result: { marginTop: 16, borderWidth: 1, borderRadius: 20, padding: 20 },
  resultTitle: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5, lineHeight: 30 },
  resultMeta: { fontSize: 15, marginTop: 4, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderRadius: 8 },
  glyph: { width: 64, height: 64, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  rowName: { fontSize: 16, fontWeight: '700' },
  rowSets: { fontSize: 14, marginTop: 2, fontVariant: ['tabular-nums'] },
  tip: { fontSize: 14, lineHeight: 20, paddingTop: 14, marginTop: 4, borderTopWidth: StyleSheet.hairlineWidth },
  secondary: { marginTop: 16, minHeight: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontSize: 16, fontWeight: '700' },
  empty: { alignItems: 'center', justifyContent: 'center', minHeight: 520, borderStyle: 'dashed' },
  emptyArt: { flexDirection: 'row', gap: 16, opacity: 0.9 },
  emptyText: { fontSize: 17, marginTop: 28, textAlign: 'center', maxWidth: 360, lineHeight: 24 },
  resultHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  change: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  changeText: { fontSize: 15, fontWeight: '700' },
  footerWrap: { marginTop: 40, alignItems: 'center' },
  sticky: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, borderTopWidth: StyleSheet.hairlineWidth, alignItems: 'center' },
  histLink: { minHeight: 44, alignSelf: 'center', justifyContent: 'center', marginTop: 8, paddingHorizontal: 12 },
  histText: { fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  footer: { fontSize: 12, lineHeight: 18, textAlign: 'center' },
  footerLinks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 16 },
  footerLink: { minHeight: 44, justifyContent: 'center', maxWidth: '100%', flexShrink: 1 },
});
