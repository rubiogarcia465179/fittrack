import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, AccessibilityInfo, ScrollView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
// SafeAreaView de react-native está obsoleto: se usa react-native-safe-area-context.
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LANG_KEY, type Lang, setLanguage } from './src/i18n';
import { loadExercises, type Exercise } from './src/data';
import { store, backupFileName, type Backup, type Session, type BenchmarkRef, type Profile } from './src/store';
import { sortByDate, uid, todayISO, normalizeSession, latestWeight } from './src/lib/gym';
import { ThemeProvider, useTheme } from './src/theme-context';
import { RADII, THEME_IDS, type ThemeId } from './src/theme';
import { COUNTRY_BY_CODE, type CountryCode } from './src/theme-flags';
import { isBodyweightExercise, recentRows, weightForExercise } from './src/lib/workout';
import { effectiveRecords, recordsAsBenchmarks, BENCHMARK_TEST } from './src/lib/records';
import { benchmarkEntries } from './src/lib/session-save';
import { benchmarksFromBench, benchmarksFromHistory } from './src/lib/benchEstimate';
import { snapPlan } from './src/lib/plates';
import { startSession, type WsState } from './src/lib/webSession';
import { wsExercises, wsMinutes } from './src/lib/appSession';
import TabIcon from './src/components/TabIcon';
import { Gradient } from './src/components/Gradient';
import { AppPlanner, focusFromGroups } from './src/web/WebPlanner';
import { HomeBelow } from './src/components/HomeBelow';
import LibraryScreen from './src/screens/LibraryScreen';
import { ExerciseHowTo } from './src/components/ExerciseHowTo';
import HistoryScreen from './src/screens/HistoryScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import { loadFonts, MONT } from './src/lib/fonts';
import { nextSplit } from './src/lib/nextSplit';
import { BackBar } from './src/components/BackBar';
import { saveHomePhoto } from './src/lib/homePhoto';
import { saveBackupFile } from './src/lib/backupFile';
import { cancelRestAlert } from './src/lib/restAlert';
import { currentExerciseId } from './src/lib/merged-ids';
import { connectHealth, healthProvider, readWorkoutStats, saveStrengthWorkout } from './src/lib/health';
import type { Goal } from './src/lib/types';

// R-190: 2 pestañas (Inicio · Perfil). Inicio = la pantalla de la web +
// calendario; la sesión ocupa toda la pantalla (como en la web, sin barra).
// Historial y Ejercicios se abren desde Inicio como pantallas con "atrás".
// R-197 (Jobs): Inicio solo crea el entreno (como la web); "Progreso" reúne
// calendario, Historial, Ejercicios y Establecer marcas.
type Tab = 'dashboard' | 'progress' | 'library' | 'history' | 'profile';
const TABS: Tab[] = ['dashboard', 'progress', 'profile'];
/** Sesión en curso (la de la web) + tipo + id con el que se guarda. */
const ACTIVE_KEY = 'fittrack.wsactive.v1';
/** Formato anterior (pantalla de sesión vieja): se descarta al arrancar. */
const OLD_ACTIVE_KEY = 'fittrack.active.v1';
const HEALTH_KEY = 'fittrack.health.v1';
export interface AppActive {
  ws: WsState;
  kind: 'training' | 'benchmark';
  id: string;
}
const THEME_KEY = 'fittrack.theme.v1';
const NAT_KEY = 'fittrack.nationality.v1';
const FLAG_KEY = 'fittrack.themeflag.v1';

export default function App() {
  // La sesión activa ES la fuente del tema: debe vivir por encima del
  // ThemeProvider, así que App mantiene el estado y Root (dentro del
  // provider) dibuja la UI.
  const [active, setActive] = useState<AppActive | null>(null);
  const persistActive = (a: AppActive | null) => {
    setActive(a);
    if (a) void AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(a));
    else {
      void AsyncStorage.removeItem(ACTIVE_KEY);
      void cancelRestAlert(); // sin entreno no hay descanso que avisar
    }
  };
  const [tab, setTab] = useState<Tab>('dashboard');
  // UN solo lenguaje de diseño en toda la app; el usuario elige el tema en
  // Perfil (Noche por defecto). Se recuerda en AsyncStorage.
  const [themeId, setThemeId] = useState<ThemeId>('night');
  useEffect(() => {
    void AsyncStorage.getItem(THEME_KEY).then((v) => {
      if (v && (THEME_IDS as string[]).includes(v)) setThemeId(v as ThemeId);
    });
  }, []);
  const pickTheme = (id: ThemeId) => {
    setThemeId(id);
    void AsyncStorage.setItem(THEME_KEY, id);
  };
  // Nacionalidad (opcional) y, aparte, si se usa su bandera como tema.
  const [nationality, setNationality] = useState<CountryCode | null>(null);
  const [useFlag, setUseFlag] = useState(false);
  useEffect(() => {
    void AsyncStorage.multiGet([NAT_KEY, FLAG_KEY]).then((kv) => {
      const nat = kv[0][1];
      if (nat && COUNTRY_BY_CODE.has(nat as CountryCode)) setNationality(nat as CountryCode);
      setUseFlag(kv[1][1] === '1');
    });
  }, []);
  const pickNationality = (c: CountryCode) => {
    setNationality(c);
    void AsyncStorage.setItem(NAT_KEY, c);
  };
  const toggleFlag = (on: boolean) => {
    setUseFlag(on);
    void AsyncStorage.setItem(FLAG_KEY, on ? '1' : '0');
  };
  // R-196: la app con los colores de la web: siempre el tema Noche.
  void useFlag;
  void nationality;
  const effectiveTheme = 'night';
  return (
    <SafeAreaProvider>
    <ThemeProvider themeId={effectiveTheme}>
      <Root
        active={active}
        persistActive={persistActive}
        tab={tab}
        setTab={setTab}
        themeId={themeId}
        onPickTheme={pickTheme}
        nationality={nationality}
        onPickNationality={pickNationality}
        useFlag={useFlag}
        onToggleFlag={toggleFlag}
      />
    </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Root({
  active,
  persistActive,
  tab,
  setTab,
  themeId,
  onPickTheme,
}: {
  active: AppActive | null;
  persistActive: (a: AppActive | null) => void;
  tab: Tab;
  setTab: (t: Tab) => void;
  themeId: ThemeId;
  onPickTheme: (id: ThemeId) => void;
  nationality: CountryCode | null;
  onPickNationality: (c: CountryCode) => void;
  useFlag: boolean;
  onToggleFlag: (on: boolean) => void;
}) {
  const { t } = useTranslation();
  const { p, GRADIENT } = useTheme();

  // R-19: Montserrat se carga al montar; cuando está lista, la raíz aplica la
  // familia (se hereda a todo el texto en web).
  const [fontReady, setFontReady] = useState(false);
  useEffect(() => {
    loadFonts().then(() => setFontReady(true));
  }, []);
  // Historial abierto desde un día del calendario: solo ese día.
  const [histDate, setHistDate] = useState<string | null>(null);
  const [lng, setLng] = useState<Lang>('es');
  const [exercises] = useState<Exercise[]>(() => loadExercises());
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [benchmarks, setBenchmarks] = useState<BenchmarkRef[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => {
    void store.profile().then(setProfile);
  }, []);
  const [detailId, setDetailId] = useState<string | null>(null);
  // Aviso breve que sobrevive a cambiar de pantalla.
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flash = (msg: string) => {
    setToast(msg);
    AccessibilityInfo.announceForAccessibility?.(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2800);
  };

  // Carga inicial: sesiones + marcas + sesión en curso + idioma.
  useEffect(() => {
    (async () => {
      const [ss, bm, act, saved] = await Promise.all([
        store.sessions(),
        store.benchmarks(),
        AsyncStorage.getItem(ACTIVE_KEY),
        AsyncStorage.getItem(LANG_KEY),
      ]);
      void AsyncStorage.removeItem(OLD_ACTIVE_KEY);
      setSessions(sortByDate(ss));
      setBenchmarks(bm);
      if (act) {
        try {
          const a = JSON.parse(act) as AppActive;
          if (a && a.ws && Array.isArray(a.ws.ex) && a.id) {
            // Ejercicios fusionados (R-119): la sesión sigue al que queda.
            a.ws.ex = a.ws.ex.map((x) => ({ ...x, id: currentExerciseId(x.id) }));
            persistActive(a);
          }
        } catch {
          /* datos corruptos: se ignora */
        }
      }
      if (saved && ['nl', 'es', 'en', 'fr'].includes(saved)) {
        setLng(saved as Lang);
        setLanguage(saved as Lang);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickLang = (l: Lang) => {
    setLng(l);
    setLanguage(l);
    void AsyncStorage.setItem(LANG_KEY, l);
  };

  // Marcas efectivas: test de marcas + mejores series de las sesiones.
  const isCardioId = (id: string) => byId.get(id)?.muscle_group === 'cardio';
  const effBench = useMemo(
    () => recordsAsBenchmarks(effectiveRecords(sessions, benchmarks, isCardioId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessions, benchmarks, exercises],
  );
  // Lo que toca hoy: el bloque que hace más tiempo que no entrenas.
  const todaySplit = useMemo(
    () => nextSplit(sessions, new Map(exercises.map((e) => [e.id, e.muscle_group])), 0),
    [sessions, exercises],
  );

  const onActive = (ws: WsState | null, kind: 'training' | 'benchmark' = 'training') => {
    if (!ws) {
      persistActive(null);
      setTab('dashboard');
      return;
    }
    persistActive({ ws, kind, id: active && active.ws.started === ws.started ? active.id : uid() });
  };

  // R-196: Salud (Apple Salud / Health Connect), activable en Perfil.
  const [healthOn, setHealthOn] = useState(false);
  useEffect(() => {
    void AsyncStorage.getItem(HEALTH_KEY).then((v) => setHealthOn(v === '1'));
  }, []);
  const toggleHealth = async (on: boolean): Promise<boolean> => {
    const ok = on ? await connectHealth() : true;
    const v = on && ok;
    setHealthOn(v);
    void AsyncStorage.setItem(HEALTH_KEY, v ? '1' : '0');
    return v;
  };
  /** Guarda el entreno en Salud (una vez) y añade lo que midió el reloj. */
  const syncHealth = async (s: Session, save: boolean) => {
    const h = s.health;
    if (!h?.start || !h.end) return;
    const start = new Date(h.start);
    const end = new Date(h.end);
    const saved = save ? await saveStrengthWorkout(start, end, 'FitTrack') : !!h.saved;
    const stats = await readWorkoutStats(start, end);
    if (!saved && !stats) return;
    const ns = await store.updateSession(s.id, { health: { ...h, saved: saved || h.saved, ...(stats || {}) } });
    if (ns) setSessions((list) => list.map((x) => (x.id === ns.id ? ns : x)));
  };
  // Pulseras como Fitbit sincronizan más tarde: al abrir la app se completan
  // los entrenos de los últimos 2 días que aún no tienen pulso ni calorías.
  useEffect(() => {
    if (!healthOn || !sessions.length) return;
    const since = Date.now() - 2 * 86400000;
    for (const s of sessions) {
      const h = s.health;
      if (h?.end && Date.parse(h.end) > since && (!h.saved || (h.avg_hr == null && h.kcal == null))) void syncHealth(s, !h.saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [healthOn, sessions.length]);

  /** Sesión terminada → historial (la "Extra mile" la vuelve a guardar con el mismo id). */
  const onFinished = async (ws: WsState, kind: 'training' | 'benchmark', meta?: { goals: Goal[]; tired: boolean }): Promise<number> => {
    const exs = wsExercises(ws);
    let list = sessions;
    if (exs.length) {
      const prof = await store.profile();
      const lastW = (prof.weight_entries || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.value ?? 0;
      const bodyWeight = latestWeight(sessions) || lastW;
      const id = active?.id || uid();
      const prev = sessions.find((x) => x.id === id);
      const s = normalizeSession({
        id,
        date: prev?.date || todayISO(),
        type: kind,
        exercises: exs,
        duration_min: wsMinutes(ws, Date.now()),
        body_weight_kg: bodyWeight > 0 ? bodyWeight : null,
        extra_mile: ws.ex.some((x) => x.extra && x.sets.some((y) => y.done_at)) || undefined,
        created_at: prev?.created_at || new Date().toISOString(),
      }) as Session;
      // R-196: lo que querías ese día (varios objetivos) y el cansancio.
      if (kind === 'training' && meta?.goals?.length) s.goals = meta.goals;
      if (meta?.tired) s.energy = 1;
      const startD = new Date(ws.started);
      const endD = new Date(ws.finished ?? Date.now());
      s.health = { ...(prev?.health || {}), start: startD.toISOString(), end: endD.toISOString() };
      await store.putSession(s);
      list = sortByDate([s, ...sessions.filter((x) => x.id !== id)]);
      setSessions(list);
      // R-196: a Salud en segundo plano (entreno de fuerza + pulso y calorías del reloj).
      if (healthOn) void syncHealth(s, !prev?.health?.saved);
      if (kind === 'benchmark') {
        const entries = benchmarkEntries(exs, {});
        if (entries.length) await store.setBenchmarks(entries);
        void store.benchmarks().then(setBenchmarks);
      }
    }
    // Racha "Extra mile": sesiones seguidas (desde la última) con la milla extra.
    let n = 0;
    for (const x of list.filter((y) => y.type !== 'benchmark')) {
      if (!x.extra_mile) break;
      n++;
    }
    return n;
  };

  // Test de marcas (la sesión que estima tus pesos): los 5 clásicos, cada uno
  // con calentamiento (10 reps al 60 %) + serie de test (8 reps al peso
  // recomendado; se ajustan las reps hechas). Misma pantalla que la web.
  const startBenchmark = () => {
    if (active) return;
    const recent = recentRows(sessions);
    // Pesos del test: tu historial (y marcas) como en Inicio; sin nada, lo más
    // prudente (barra vacía en la banca) y se ajusta en la sesión. Nunca 0 kg.
    const filled = benchmarksFromHistory(effBench, exercises, isBodyweightExercise);
    const testBench = filled.length ? filled : benchmarksFromBench(20, exercises, isBodyweightExercise);
    const rows = BENCHMARK_TEST.map((id) => byId.get(id))
      .filter((e): e is Exercise => !!e)
      .map((e) => ({
        exercise_id: e.id,
        sets: 2,
        reps: 8,
        rest_sec: 120,
        recommended_weight_kg: weightForExercise(e, { benchmarks: testBench, recent, reps: 8 })?.weight_kg ?? 0,
      }));
    const snapped = snapPlan(rows, (id) => byId.get(id));
    const ws = startSession(
      snapped,
      (id) => {
        const e = byId.get(id);
        return { cardio: e?.muscle_group === 'cardio', bodyweight: !e || isBodyweightExercise(e) };
      },
      20,
      Date.now(),
    );
    // Calentamiento: la primera serie, 10 reps con el 60 % (peso estándar).
    ws.ex = ws.ex.map((x, i) => {
      const warm = snapPlan([{ ...snapped[i], recommended_weight_kg: snapped[i].recommended_weight_kg * 0.6 }], (id) => byId.get(id))[0].recommended_weight_kg;
      return { ...x, sets: x.sets.map((y, j) => (j === 0 ? { ...y, reps: 10, kg: x.bodyweight ? 0 : warm } : y)) };
    });
    persistActive({ ws, kind: 'benchmark', id: uid() });
    setTab('dashboard');
  };

  const handleDeleted = async (id: string) => {
    await store.deleteSession(id);
    setSessions((prev) => prev.filter((s) => s.id !== id));
  };
  // R-190: entrenos de la web añadidos al historial (sin borrar nada).
  const handleImported = (added: Session[]) => {
    if (!added.length) return;
    setSessions((prev) => sortByDate([...added, ...prev]));
  };
  // Copia de seguridad completa a un archivo y su restauración (Fase 16).
  const handleBackup = async () => saveBackupFile(backupFileName(), await store.backupJson());
  const handleRestore = async (b: Backup) => {
    const n = await store.restore(b);
    handleDataChanged();
    void store.profile().then(setProfile);
    return n;
  };
  const handleClearAll = async () => {
    await store.clearAll();
    // "Todos los datos" incluye la foto personal de Inicio.
    await saveHomePhoto(null);
    setSessions([]);
    setBenchmarks([]);
    persistActive(null);
  };
  const handleDataChanged = () => {
    void Promise.all([store.sessions(), store.benchmarks()]).then(([ss, bm]) => {
      setSessions(sortByDate(ss));
      setBenchmarks(bm);
    });
  };

  const homeProps = {
    exercises,
    sessions,
    benchmarks: effBench,
    onOpenHistory: (d?: string) => {
      setHistDate(d || null);
      setTab('history');
    },
    onOpenLibrary: () => setTab('library'),
    onStartBenchmark: startBenchmark,
  };
  const openExercise = (id: string) => setDetailId(id);
  const detail = detailId ? exercises.find((e) => e.id === detailId) || exercises[0] : null;
  const bgColors = GRADIENT.bg;
  // Con una sesión en curso, la pantalla entera es para entrenar (como en la web).
  const showTabs = !active;
  const screen: Tab = active ? 'dashboard' : tab;

  return (
    <SafeAreaView
      style={[
        styles.safe,
        {
          backgroundColor: p.bg,
          fontFamily: fontReady ? MONT : 'system',
        } as any,
      ]}
    >
      {bgColors ? <Gradient colors={bgColors} style={styles.appBg} /> : null}
      <StatusBar style={p.statusBar} />
      <View style={styles.body}>
        {toast ? (
          <View style={[styles.appToast, { backgroundColor: p.card, borderColor: p.border }]}>
            <Text style={[styles.appToastText, { color: p.text }]}>{toast}</Text>
          </View>
        ) : null}
        <View style={styles.wideWrap}>
          <View style={styles.wideInner}>
            {screen === 'dashboard' ? (
              <AppPlanner
                sessions={sessions}
                benchmarks={effBench}
                level={profile?.experience ?? null}
                initialFocus={focusFromGroups(todaySplit)}
                active={active ? { ws: active.ws, kind: active.kind } : null}
                onActive={onActive}
                onFinished={onFinished}
                onPickLang={pickLang}
              />
            ) : screen === 'progress' ? (
              <ScrollView contentContainerStyle={styles.progress}>
                <Text style={[styles.progressTitle, { color: p.text }]} accessibilityRole="header">{t('nav_progress')}</Text>
                <HomeBelow {...homeProps} />
              </ScrollView>
            ) : screen === 'library' ? (
              <View style={{ flex: 1 }}>
                <BackBar label={t('nav_progress')} onBack={() => setTab('progress')} />
                <LibraryScreen exercises={exercises} onOpenExercise={openExercise} />
              </View>
            ) : screen === 'history' ? (
              <View style={{ flex: 1 }}>
                <BackBar label={t('nav_progress')} onBack={() => setTab('progress')} />
                <HistoryScreen
                  sessions={sessions}
                  exercises={exercises}
                  onDeleted={handleDeleted}
                  onUpdated={(ns) => setSessions((list) => list.map((x) => (x.id === ns.id ? ns : x)))}
                  onOpenExercise={openExercise}
                  onStartSession={() => setTab('dashboard')}
                  onImported={(added) => {
                    handleImported(added);
                    if (added.length) flash(t('wa_imported', { count: added.length }));
                  }}
                  focusDate={histDate}
                  onClearFocus={() => setHistDate(null)}
                />
              </View>
            ) : (
              <ProfileScreen
                sessions={sessions}
                onHeightLogged={() => {}}
                lng={lng}
                onPickLang={pickLang}
                onBackup={handleBackup}
                onRestore={handleRestore}
                onClearAll={handleClearAll}
                onDataChanged={handleDataChanged}
                onProfileChanged={setProfile}
                themeId={themeId}
                onPickTheme={onPickTheme}
                health={healthProvider ? { provider: healthProvider, on: healthOn, onToggle: toggleHealth } : undefined}
              />
            )}
          </View>
        </View>
      </View>

      {/* Barra inferior estilo X: solo iconos (el nombre va en accessibilityLabel). */}
      {showTabs ? (
      <View
        accessibilityRole="tablist"
        style={[styles.tabbar, { backgroundColor: p.tabBarBg, borderTopColor: p.border }]}
      >
        {TABS.map((tb) => {
          const isActive = !detail && (tab === tb || (tb === 'progress' && (tab === 'history' || tab === 'library')));
          const label = t(`nav_${tb}`);
          return (
            <Pressable
              key={tb}
              style={({ pressed }) => [styles.tab, { opacity: pressed ? 0.6 : 1 }]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={label}
              onPress={() => {
                setDetailId(null);
                setTab(tb);
              }}
            >
              <View style={styles.tabIconWrap} accessibilityElementsHidden>
                <TabIcon name={tb} color={p.text} bg={p.tabBarBg} active={isActive} />
              </View>
            </Pressable>
          );
        })}
      </View>
      ) : null}
      {detail ? <ExerciseHowTo exercise={detail} onClose={() => setDetailId(null)} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  progress: { paddingHorizontal: 20, paddingBottom: 40 },
  progressTitle: { fontSize: 34, fontWeight: '800', letterSpacing: -0.8, marginTop: 16 },
  safe: {
    flex: 1,
  },
  appBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  appToast: {
    position: 'absolute',
    bottom: 16, // abajo, sobre la barra (no tapa títulos)
    // Ancho completo con los márgenes de la app y fondo opaco: nada asoma detrás.
    left: 16,
    right: 16,
    borderRadius: RADII.card,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    zIndex: 50,
  },
  appToastText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  body: {
    flex: 1,
  },
  wideWrap: {
    flex: 1,
    alignItems: 'center',
  },
  wideInner: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    flex: 1,
  },
  tabbar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconWrap: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDot: {
    position: 'absolute',
    top: 8,
    right: 6,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
  },

});
