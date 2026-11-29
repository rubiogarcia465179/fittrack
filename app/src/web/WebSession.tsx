/**
 * WEB PÚBLICA (R-152, solo web): seguir la sesión creada, una serie cada vez.
 * Arriba: cerrar · tiempo total · series hechas. En medio, solo lo que toca:
 * el ejercicio (dibujo en movimiento), "Ejercicio n de m · Serie n de m",
 * reps y kg (pesos estándar, R-171) con cómo cargarlos (R-163) y un único
 * botón blanco ("Serie hecha"). El descanso, a pantalla completa con cuenta
 * atrás que vibra/suena al acabar (R-159), enseña el siguiente ejercicio si
 * cambia o un consejo si se repite (R-164). Al final:
 * mensaje motivador (R-170), "Extra mile" (R-172) y enviar a WhatsApp (R-169).
 * Lógica pura: lib/webSession y lib/webLog.
 */
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme-context';
import type { Lang } from '../i18n';
import type { Exercise } from '../data';
import { exName } from '../lib/names';
import { primeWebAlerts, restDone, success } from '../lib/haptics';
import { ExerciseThumb } from '../components/ExerciseThumb';
import { VideoPlayer } from '../components/VideoPlayer';
import { photosFor } from '../exercisePhotos';
import { videoFor } from '../videos';
import { isHold } from '../lib/workout';
import { ExerciseHowTo } from '../components/ExerciseHowTo';
import { SaveWorkout, type WorkoutExtras } from '../components/SaveWorkout';
import { AddExerciseSheet } from '../components/AddExerciseSheet';
import type { ExerciseRow } from '../lib/gym';
import { LoadLine } from '../components/LoadLine';
import { RestPreview } from '../components/RestPreview';
import { MotivationCard } from '../components/MotivationCard';
import { ChangeSheet, type ChangeHit } from '../components/ChangeSheet';
import { pickTip } from '../lib/restTips';
import { useLiveBpm } from '../lib/hrStore';
import { scheduleRestAlert, cancelRestAlert, onRestAction, setRestActionLabels } from '../lib/restAlert';
import { perHand, fmtKg, loadFor, stepWeight } from '../lib/plates';
import { extraStreak, entryFromSession, loadLog, mergeLog, saveLog, toJson, toText, type LogEntry } from '../lib/webLog';
import {
  addExtra, addFree, addRest, addSet, addWarmup, holdHeld, clock, completeSet, current, doneSets, endNow, extraDone, laterExercise, lastDoneEi, moveExercise, restLeft, setField, setPos, skipRest, swapExercise, totalSets, workDone, workTotal,
  type WsExercise, type WsState,
} from '../lib/webSession';

/** yyyy-mm-dd en hora local. */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function WebSession({
  initial,
  byId,
  onExit,
  onNew,
  onExtra,
  exitSignal = 0,
  onLog,
  onTop,
  onAlternatives,
  onSearch,
  onBuildAlt,
  onState,
  onFinished,
  noExtra,
  onSave,
  bests,
  free,
}: {
  initial: WsState;
  byId: Map<string, Exercise>;
  /** R-217: tu mejor 1RM estimado por ejercicio ANTES de hoy (app: del historial). */
  bests?: Map<string, number>;
  /** R-220: entreno libre: los ejercicios donde elegir y cómo se crea uno (con su peso). */
  free?: { exercises: ExerciseRow[]; build: (id: string) => WsExercise | null; snap: (id: string, kg: number) => number };
  /** Cerrar sin haber hecho nada: vuelve a la sesión propuesta. */
  onExit: () => void;
  /** Tras el resumen: otro entreno desde cero. */
  onNew: () => void;
  /** "Extra mile": el siguiente ejercicio (o null si no hay más). */
  onExtra: (taken: string[]) => WsExercise | null;
  /** Cambia cuando se toca el logo: pide terminar (o sale si no hay nada hecho). */
  exitSignal?: number;
  /** El historial local cambió (racha, pesos). */
  onLog?: (log: LogEntry[]) => void;
  /** Volver arriba (al añadir la Extra mile, el botón queda abajo). */
  onTop?: () => void;
  /** R-177: hasta 3 ejercicios parecidos al actual (con su peso). */
  onAlternatives?: (ex: WsExercise, taken: string[]) => WsExercise[];
  /** R-185: búsqueda manual al cambiar (cualquier idioma) y su veredicto. */
  onSearch?: (ex: WsExercise, taken: string[], q: string) => ChangeHit[];
  /** Ejercicio elegido en la búsqueda → listo para la sesión. */
  onBuildAlt?: (ex: WsExercise, id: string) => WsExercise | null;
  /** App (R-190): cada cambio del estado (se guarda por si se cierra la app). */
  onState?: (s: WsState) => void;
  /** App (R-190): al terminar se guarda en el historial de la app (no en este
   *  navegador ni en WhatsApp). Devuelve la racha "Extra mile". */
  onFinished?: (s: WsState) => Promise<number> | number;
  /** Test de marcas: sin "Extra mile". */
  noExtra?: boolean;
  /** App (R-206): "Guardar entreno" con foto y comentario opcionales. */
  onSave?: (x: WorkoutExtras) => Promise<void> | void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Lang;
  const { p } = useTheme();
  const [s, setS] = useState(initial);
  const [now, setNow] = useState(() => Date.now());
  const [confirm, setConfirm] = useState(false);
  const [howto, setHowto] = useState<string | null>(null);
  // R-176/R-177: hoja "Cambiar ejercicio" (parecido, más tarde, orden).
  const [changing, setChanging] = useState(false);
  const [tip, setTip] = useState(() => pickTip(null));
  const [copied, setCopied] = useState(false);
  const [streak, setStreak] = useState(0);
  const bpm = useLiveBpm(); // pulso en vivo si hay pulsómetro (R-201)
  const { width: winW } = useWindowDimensions();
  // Sin dibujo: el vídeo se ve en la propia caja al tocarla (nunca se reproduce solo, Jobs 2026-11-28).
  const [inlineVideo, setInlineVideo] = useState(false);
  // Aguante en curso: fin de la cuenta atrás (ms) o null.
  const [holdEnd, setHoldEnd] = useState<number | null>(null);

  // Un tic cada 250 ms mientras la sesión sigue.
  useEffect(() => {
    if (s.finished) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [s.finished]);

  const left = restLeft(s, now);
  // App: el estado se guarda en cada cambio (no en cada tic).
  useEffect(() => {
    onState?.(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s]);
  // iPhone con la pantalla bloqueada: aviso al acabar el descanso (en la web no hace nada).
  useEffect(() => {
    if (s.restUntil && s.restUntil > Date.now()) {
      // R-212: lo que toca, con su peso, en un hilo por entreno.
      const nc = current(s);
      const ne = nc ? s.ex[nc.ei] : null;
      const nset = nc && ne ? ne.sets[nc.si] : null;
      void scheduleRestAlert(s.restUntil, {
        title: ne && nc ? `${posText(ne, nc.si)} · ${name(ne.id)}` : t('rest_done'),
        subtitle: ne && nset ? setLine(nset, ne.id, ne.bodyweight) : undefined,
        body: t('notif_rest_body'),
        thread: `workout-${s.started}`,
      });
    } else void cancelRestAlert();
  }, [s.restUntil, t]); // eslint-disable-line react-hooks/exhaustive-deps
  // R-212: "+15 s" desde la pantalla bloqueada alarga el descanso de la sesión.
  useEffect(() => {
    setRestActionLabels({ add15: '+15 s' });
    return onRestAction((sec) => setS((x) => addRest(x, sec, Date.now())));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Fin del descanso: vibra / suena y vuelve a la serie.
  useEffect(() => {
    if (s.restUntil && left === 0) {
      restDone();
      setS((x) => skipRest(x));
    }
  }, [left, s.restUntil]);

  const elapsed = ((s.finished ?? now) - s.started) / 1000;
  const [picking, setPicking] = useState(false);
  /** R-220: el ejercicio elegido entra con una serie (y, si es el primer ejercicio de fuerza, su calentamiento). */
  const pickFree = (id: string) => {
    const nx = free?.build(id);
    setPicking(false);
    if (!nx) return;
    setS((x) => {
      const added = addFree(x, nx);
      return x.ex.some((e) => e.sets.some((y) => y.warm)) || !free ? added : addWarmup(added, free.snap);
    });
  };
  const c = current(s);
  const ex = c ? s.ex[c.ei] : null;
  const set = c && ex ? ex.sets[c.si] : null;
  const e = ex ? byId.get(ex.id) : undefined;
  const drawn = ex ? photosFor(ex.id).kind === 'drawing' : false;
  const vid = ex && !drawn ? videoFor(ex.id) : null;
  const holdLeft = holdEnd != null ? Math.max(0, Math.ceil((holdEnd - now) / 1000)) : null;
  // Cada serie empieza limpia: sin vídeo abierto ni cuenta atrás.
  const setKey = c ? `${c.ei}:${c.si}` : '';
  useEffect(() => {
    setInlineVideo(false);
    setHoldEnd(null);
  }, [setKey]);
  // Aguante cumplido: vibración y serie hecha (con los segundos planeados).
  useEffect(() => {
    if (holdEnd == null || holdLeft !== 0) return;
    setHoldEnd(null);
    restDone();
    tapDone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdLeft, holdEnd]);
  const name = (id: string) => {
    const r = byId.get(id);
    return r ? exName(r, lang) : id;
  };
  // Coma decimal en ES/NL/FR (42,5), punto en EN: igual que la línea de carga.
  // R-217: récords personales de hoy (Epley; sin calentamiento; máximo 3, el mayor salto primero).
  const records = (() => {
    if (!s.finished || !bests) return [];
    const out: { name: string; kg: string; reps: number; gain: number }[] = [];
    for (const e of s.ex) {
      if (e.cardio || e.bodyweight || e.hold) continue; // en un aguante, reps = segundos: sin 1RM
      const prev = bests.get(e.id);
      if (!prev) continue;
      let top: { kg: number; reps: number; e1: number } | null = null;
      for (const x of e.sets) {
        if (!x.done_at || x.warm || !(x.kg > 0) || !(x.reps > 0)) continue;
        const e1 = x.kg * (1 + x.reps / 30);
        if (!top || e1 > top.e1) top = { kg: x.kg, reps: x.reps, e1 };
      }
      if (top && top.e1 > prev * 1.005) out.push({ name: name(e.id), kg: fmtKg(top.kg, lang), reps: top.reps, gain: top.e1 / prev - 1 });
    }
    return out.sort((a, b) => b.gain - a.gain).slice(0, 3);
  })();
  const hadRecords = useRef(false);
  useEffect(() => {
    if (records.length && !hadRecords.current) {
      hadRecords.current = true;
      success();
    }
  }, [records.length]);
  const kgText = (kg: number, id: string) => (perHand(byId.get(id)) ? t('web_kg_hand', { kg: fmtKg(kg, lang) }) : `${fmtKg(kg, lang)} kg`);
  const setLine = (x: { reps: number; kg: number; min?: number }, id: string, bw: boolean) =>
    x.min ? `${x.min} min` : isHold(id) ? (bw || !x.kg ? `${x.reps}\u00a0s` : `${x.reps}\u00a0s · ${kgText(x.kg, id)}`) : bw || !x.kg ? `${x.reps} reps` : `${x.reps} reps · ${kgText(x.kg, id)}`;

  /** "Serie 2 de 3" sin contar el calentamiento; "Calentamiento 1 de 2" en las ligeras (R-214). */
  const posText = (e: WsExercise, si: number) => {
    const q = setPos(e, si);
    return q.warm ? t('ws_warm_of', { n: q.n, total: q.total }) : t('ws_set_of', { n: q.n, total: q.total });
  };
  // Durante la SERIE, "Siguiente" es lo que viene tras ella. Durante el
  // DESCANSO la serie actual ya avanzó: lo siguiente ES la serie actual (R-158).
  const after = (() => {
    if (!c || !ex) return null;
    if (c.si + 1 < ex.sets.length) return { same: true, text: posText(ex, c.si + 1) };
    const nx = s.ex[c.ei + 1];
    return nx ? { same: false, text: name(nx.id) } : null;
  })();
  const restSame = c != null && lastDoneEi(s) === c.ei;

  // Logo durante la sesión = cerrar (con confirmación si ya hay series).
  const firstSignal = useRef(exitSignal);
  useEffect(() => {
    if (exitSignal === firstSignal.current) return;
    if (s.finished) onNew();
    else if (doneSets(s)) setConfirm(true);
    else onExit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exitSignal]);

  // La pestaña del navegador también cuenta (útil con el móvil bloqueado y vuelta).
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prev = document.title;
    document.title = s.finished ? `FitTrack · ${t('checkin_title')}` : left ? `${clock(left)} · ${t('rest_title')}` : `${clock(elapsed)} · FitTrack`;
    return () => {
      document.title = prev;
    };
  }, [left, Math.floor(elapsed), s.finished, t]); // eslint-disable-line react-hooks/exhaustive-deps

  // Al terminar: copia en este navegador (racha y pesos). Si luego se hace la
  // Extra mile y se vuelve a terminar, la entrada se sustituye.
  const savedRef = useRef<LogEntry | null>(null);
  useEffect(() => {
    if (!s.finished) return;
    if (onFinished) {
      success(); // App: un toque de éxito al terminar (en la web no hace nada)
      void Promise.resolve(onFinished(s)).then((n) => setStreak(n || 0));
      return;
    }
    const entry = entryFromSession(s, today(), extraDone(s));
    let log = loadLog();
    if (savedRef.current) {
      const old = JSON.stringify(savedRef.current);
      log = log.filter((x) => JSON.stringify(x) !== old);
    }
    if (entry) {
      log = mergeLog(log, [entry]);
      savedRef.current = entry;
    }
    saveLog(log);
    setStreak(extraStreak(log.map((x) => !!x.extra)));
    onLog?.(log);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.finished]);

  const done = doneSets(s);
  // Contador y barra: solo series de trabajo (el calentamiento no infla "1/16").
  const workN = workDone(s);
  const workOf = workTotal(s);
  const close = () => (done ? setConfirm(true) : onExit());
  /** `held`: segundos aguantados si un aguante se para antes (solo esa serie). */
  const tapDone = (held?: number) => {
    primeWebAlerts(); // el toque desbloquea el pitido / háptico del descanso
    setTip((x) => pickTip(x));
    // Mismo instante para la serie y el reloj: si no, el tic de 250 ms va por
    // detrás y el descanso empieza un segundo por encima (1:31 con 90 s).
    const at = Date.now();
    setNow(at);
    setS((x) => completeSet(held != null ? holdHeld(x, held) : x, at));
  };

  // ---------- Resumen ----------
  if (s.finished) {
    const entry = savedRef.current;
    const extra = extraDone(s);
    // Extra mile solo con el plan cumplido (todas sus series) y una vez por sesión.
    const complete = s.ex.filter((x) => !x.extra).every((x) => x.sets.every((y) => y.done_at));
    const offerExtra = !noExtra && complete && !s.ex.some((x) => x.extra);
    const goExtra = () => {
      const nx = onExtra(s.ex.map((x) => x.id));
      if (nx) {
        setS((x) => addExtra(x, nx));
        onTop?.();
      }
    };
    const send = () => {
      if (!entry) return;
      void Linking.openURL(`https://wa.me/?text=${encodeURIComponent(toText(entry, name))}`).catch(() => undefined);
    };
    const copyJson = () => {
      if (!entry) return;
      void globalThis.navigator?.clipboard?.writeText(toJson(entry)).then(() => setCopied(true)).catch(() => undefined);
    };
    const share = () => {
      const text = t('xm_share', { count: streak });
      const nav = globalThis.navigator as Navigator | undefined;
      if (Platform.OS !== 'web') void Share.share({ message: text }).catch(() => undefined);
      else if (nav?.share) void nav.share({ text }).catch(() => undefined);
      else void Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`).catch(() => undefined);
    };
    return (
      <View style={styles.wrap}>
        <Text style={[styles.h1, { color: p.text }]} accessibilityRole="header">{t('checkin_title')}</Text>
        <MotivationCard />
        {/* R-217: récords de hoy (solo si superas una marca que ya tenías: la 1.ª vez no cuenta). */}
        {records.length ? (
          <View style={[styles.card, { borderColor: p.text, marginTop: 16 }]} accessible accessibilityLabel={`${t('pr_title')}. ${records.map((r) => t('pr_line', r)).join('. ')}`}>
            <Text style={[styles.label, { color: p.text }]}>{t('pr_title')}</Text>
            {records.map((r) => (
              <Text key={r.name} style={[styles.sumName, { color: p.text, marginTop: 8 }]}>{t('pr_line', r)}</Text>
            ))}
          </View>
        ) : null}
        <View style={styles.stats}>
          <Stat value={String(Math.max(1, Math.round(elapsed / 60)))} label="min" />
          <Stat value={String(workN)} label={t('workout_sets_done')} />
        </View>
        {/* Extra mile: la acción principal hasta hacerla; luego, compartir la racha. */}
        {offerExtra ? (
          <>
            <Primary label={t('xm_button')} onPress={goExtra} />
            <Text style={[styles.next, { color: p.secondary }]}>{t('xm_hint')}</Text>
          </>
        ) : extra ? (
          <>
            <View style={styles.xmRow}>
              <Text style={[styles.xmDone, { color: p.text }]}>{t('xm_done', { count: streak })}</Text>
              <Pressable accessibilityRole="button" onPress={share} style={({ pressed }) => [styles.xmShare, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}>
                <Text style={[styles.outlineText, { color: p.text, fontSize: 15 }]}>{t('xm_share_btn')}</Text>
              </Pressable>
            </View>
          </>
        ) : null}
        {/* App (R-206): foto, comentario y "Guardar entreno" a la vista, antes del detalle. */}
        {onSave ? (
          <SaveWorkout
            outline={offerExtra}
            onSave={async (x) => {
              await onSave(x);
              onNew();
            }}
          />
        ) : null}
        <View style={[styles.card, { borderColor: p.border, backgroundColor: p.card }]}>
          {s.ex.map((x, i) => {
            const hechas = x.sets.filter((y) => y.done_at && !y.warm); // el calentamiento no cuenta en el resumen
            return (
              <View key={`${x.id}-${i}`} style={[styles.sumRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.border }]}>
                {/* Nombre entero arriba y lo hecho debajo (nada de "Incline dumbbell …"). */}
                <Text style={[styles.sumName, { color: hechas.length ? p.text : p.dim }]}>{name(x.id)}</Text>
                <Text style={[styles.sumSets, { color: p.secondary }]}>
                  {[x.extra ? 'Extra mile' : null, hechas.length ? `${hechas.length} × ${setLine(hechas[hechas.length - 1], x.id, x.bodyweight)}` : t('ws_not_done')].filter(Boolean).join(' · ')}
                </Text>
              </View>
            );
          })}
        </View>
        {/* App: foto + comentario y "Guardar entreno" (lo que cierra el entreno).
            Web: guardar en tu WhatsApp; JSON como enlace discreto. */}
        {onSave ? null : onFinished ? (
          <Text style={[styles.next, { color: p.secondary }]}>{t('ws_saved_app')}</Text>
        ) : entry ? (
          <View style={{ marginTop: 20 }}>
            <Outline label={t('wa_send')} onPress={send} />
            <Pressable accessibilityRole="button" onPress={copyJson} style={({ pressed }) => [styles.link, { opacity: pressed ? 0.6 : 1 }]}>
              <Text style={[styles.linkText, { color: p.secondary }]}>{copied ? t('wa_copied') : t('wa_copy_json')}</Text>
            </Pressable>
          </View>
        ) : null}
        {onSave ? null : !offerExtra ? <Primary label={t('ws_new')} onPress={onNew} /> : (
          <View style={{ marginTop: 4 }}><Outline label={t('ws_new')} onPress={onNew} /></View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {/* Barra: cerrar · tiempo total · series */}
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ws_end_q')}
          onPress={close}
          style={({ pressed }) => [styles.x, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}
        >
          <View style={[styles.xLine, { backgroundColor: p.text, transform: [{ rotate: '45deg' }] }]} />
          <View style={[styles.xLine, { backgroundColor: p.text, transform: [{ rotate: '-45deg' }] }]} />
        </Pressable>
        {/* Reloj (y pulso, si hay pulsómetro) juntos en el centro. */}
        <View style={styles.mid}>
          <Text style={[styles.clock, { color: p.text }]} accessibilityLabel={`${clock(elapsed)}`}>{clock(elapsed)}</Text>
          {bpm ? (
            <View style={styles.hr} accessibilityLabel={`${bpm} ppm`}>
              <View style={[styles.hrDot, { backgroundColor: p.accent }]} />
              <Text style={[styles.hrText, { color: p.text }]}>{bpm}</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.count, { color: p.secondary }]}>{workOf ? t('ws_sets_count', { done: workN, total: workOf }) : ''}</Text>
      </View>
      <View style={[styles.bar, { backgroundColor: p.border }]}>
        <View style={[styles.barFill, { backgroundColor: p.text, width: `${(workN / Math.max(1, workOf)) * 100}%` }]} />
      </View>

      {confirm ? (
        <View style={[styles.card, styles.confirm, { borderColor: p.border, backgroundColor: p.card }]}>
          <Text style={[styles.confirmQ, { color: p.text }]}>{t('ws_end_q')}</Text>
          <View style={styles.row2}>
            <Outline label={t('ws_keep')} onPress={() => setConfirm(false)} />
            <Outline label={t('ws_end')} onPress={() => { setConfirm(false); setS((x) => endNow(x, Date.now())); }} />
          </View>
        </View>
      ) : null}

      {left > 0 && ex && set && c ? (
        // ---------- Descanso ----------
        <View style={styles.center}>
          <Text style={[styles.label, { color: p.secondary }]}>{t('rest_title')}</Text>
          {/* Sin región "en vivo" en la cuenta atrás: el lector de pantalla no la lee cada segundo. */}
          <Text style={[styles.rest, { color: p.text }]} accessibilityLabel={`${t('rest_title')}: ${left} s`}>{clock(left)}</Text>
          {/* R-208: por qué este descanso (solo si no es el normal del objetivo). */}
          {s.restWhy && s.restWhy !== 'goal' ? <Text style={[styles.next, { color: p.secondary, marginTop: -8, marginBottom: 12 }]}>{t(`rest_why_${s.restWhy}`)}</Text> : null}
          <View style={styles.row2}>
            <Outline label="+15 s" a11y={t('rest_add15')} onPress={() => setS((x) => addRest(x, 15, Date.now()))} />
            <Outline label={t('rest_skip')} a11y={t('rest_skip_a11y')} onPress={() => setS((x) => skipRest(x))} />
          </View>
          {restSame ? (
            <Text style={[styles.next, { color: p.secondary }]}>
              {t('ws_next', { what: posText(ex, c.si) })}
            </Text>
          ) : null}
          <RestPreview
            tip={tip}
            onHowTo={setHowto}
            // R-188: cambiar el siguiente sin parar el descanso.
            onChange={onAlternatives ? () => setChanging(true) : undefined}
            next={restSame ? null : {
              id: ex.id,
              group: e?.muscle_group || 'core',
              name: name(ex.id),
              // El peso lo dice la línea de carga (si la hay): sin repetirlo.
              line: ex.cardio ? `${set.min} min` : `${ex.sets.length} × ${setLine(set, ex.id, ex.bodyweight || !!loadFor(e?.equipment, set.kg, e?.name_en))}`,
              equipment: e?.equipment,
              name_en: e?.name_en,
              kg: ex.bodyweight ? 0 : set.kg,
            }}
          />
        </View>
      ) : ex && set && c ? (
        // ---------- Serie ----------
        <View style={styles.center}>
          {drawn ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${name(ex.id)}. ${t('web_tap_hint')}`}
              onPress={() => setHowto(ex.id)}
              style={({ pressed }) => [styles.art, { borderColor: p.border, opacity: pressed ? 0.7 : 1 }]}
            >
              <ExerciseThumb id={ex.id} group={e?.muscle_group || 'core'} size={150} color={p.text} animate />
            </Pressable>
          ) : vid && inlineVideo ? (
            <VideoPlayer url={vid.url} width={Math.min(winW, 560) - 40} title={vid.title} />
          ) : vid ? (
            // Sin dibujo: la caja es el vídeo (se monta al tocar; nada se descarga antes).
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('howto_video')}: ${vid.title}`}
              onPress={() => setInlineVideo(true)}
              style={({ pressed }) => [styles.art, { borderColor: p.border, opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={[styles.playCircle, { borderColor: p.text }]} accessibilityElementsHidden>
                <View style={[styles.playTri, { borderLeftColor: p.text }]} />
              </View>
              <Text style={[styles.playText, { color: p.text }]}>{t('howto_video')}</Text>
              <Text style={[styles.playSub, { color: p.secondary }]} numberOfLines={1}>{vid.channel}</Text>
            </Pressable>
          ) : null}
          {/* La misma hoja que en la lista (dibujos, pasos, vídeo) y, al lado,
              "Cambiar": otro parecido, más tarde u otro orden (R-176/R-177). */}
          <View style={styles.pills}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setHowto(ex.id)}
              style={({ pressed }) => [styles.howto, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}
            >
              <Text style={[styles.howtoText, { color: p.text }]}>{t('howto_button')}</Text>
            </Pressable>
            {onAlternatives ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t('chg_title')}: ${name(ex.id)}`}
                onPress={() => setChanging(true)}
                style={({ pressed }) => [styles.howto, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.howtoText, { color: p.text }]}>{t('chg_button')}</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={[styles.exName, { color: p.text }]} accessibilityRole="header" numberOfLines={3}>{name(ex.id)}</Text>
          {/* Dónde estás: ejercicio n de m · serie n de m (R-158). */}
          <Text style={[styles.label, { color: p.secondary, marginTop: 8, textAlign: 'center' }]}>
            {[
              ex.extra ? 'Extra mile' : t('ws_ex_of', { n: c.ei + 1, total: s.ex.length }),
              ex.cardio ? t('group_cardio') : posText(ex, c.si),
            ].join(' · ')}
          </Text>
          <View style={styles.steppers}>
            {ex.cardio ? (
              <Stepper value={`${set.min}`} unit="min" onMinus={() => setS((x) => setField(x, 'min', Math.max(1, (set.min || 0) - 5)))} onPlus={() => setS((x) => setField(x, 'min', (set.min || 0) + 5))} />
            ) : (
              <>
                {ex.hold ? (
                  holdLeft != null ? (
                    // Cuenta atrás del aguante (grande, como el descanso).
                    <View style={styles.holdBox} accessibilityLabel={`${holdLeft} s`} accessible>
                      <Text style={[styles.rest, { color: p.text, fontSize: 72, textAlign: 'center', marginVertical: 0 }]}>{holdLeft}</Text>
                      <Text style={[styles.holdUnit, { color: p.secondary }]}>s</Text>
                    </View>
                  ) : (
                    <Stepper value={`${set.reps}`} unit="s" onMinus={() => setS((x) => setField(x, 'reps', Math.max(5, set.reps - 5)))} onPlus={() => setS((x) => setField(x, 'reps', set.reps + 5))} />
                  )
                ) : (
                  <Stepper value={`${set.reps}`} unit="reps" onMinus={() => setS((x) => setField(x, 'reps', set.reps - 1))} onPlus={() => setS((x) => setField(x, 'reps', set.reps + 1))} />
                )}
                {!ex.bodyweight && holdLeft == null ? (
                  <Stepper
                    value={fmtKg(set.kg, lang)}
                    unit={perHand(e) ? t('web_kg_hand', { kg: '' }).trim() : 'kg'}
                    // Solo pesos que existen (R-171): mancuerna 12 → 14, barra de 2,5 en 2,5.
                    onMinus={() => setS((x) => setField(x, 'kg', stepWeight(e?.equipment, set.kg, -1, e?.name_en)))}
                    onPlus={() => setS((x) => setField(x, 'kg', stepWeight(e?.equipment, set.kg, 1, e?.name_en)))}
                  />
                ) : null}
              </>
            )}
          </View>
          {!ex.bodyweight ? <View style={{ marginTop: 14 }}><LoadLine equipment={e?.equipment} kg={set.kg} name_en={e?.name_en} /></View> : null}
          {ex.hold && holdLeft == null ? (
            <Primary label={t('hold_start', { s: set.reps })} onPress={() => { primeWebAlerts(); setHoldEnd(Date.now() + set.reps * 1000); }} />
          ) : ex.hold ? (
            // Terminar antes: se guarda lo que aguantaste.
            <Primary label={t('hold_done')} onPress={() => { const held = Math.max(1, set.reps - (holdLeft ?? 0)); setHoldEnd(null); tapDone(held); }} />
          ) : (
            <Primary label={ex.cardio ? t('ws_done') : t('ws_set_done')} onPress={() => tapDone()} />
          )}
          {after ? <Text style={[styles.next, { color: p.secondary }]}>{t('ws_next', { what: after.text })}</Text> : null}
        </View>
      ) : s.free ? (
        // ---------- R-220: entreno libre: otra serie, otro ejercicio o terminar ----------
        <View style={styles.center}>
          {s.ex.length ? (
            <>
              {left > 0 ? (
                <>
                  <Text style={[styles.label, { color: p.secondary }]}>{t('rest_title')}</Text>
                  <Text style={[styles.rest, { color: p.text, fontSize: 72 }]} accessibilityLabel={`${t('rest_title')}: ${left} s`}>{clock(left)}</Text>
                </>
              ) : null}
              <Text style={[styles.exName, { color: p.text }]} accessibilityRole="header">{name(s.ex[s.ex.length - 1].id)}</Text>
              <Text style={[styles.next, { color: p.secondary, marginTop: 6 }]}>
                {t('free_done_sets', { count: s.ex[s.ex.length - 1].sets.filter((x) => x.done_at && !x.warm).length })}
              </Text>
              <Primary label={t('free_another')} onPress={() => setS((x) => addSet(x))} />
              <View style={[styles.row2, { marginTop: 12 }]}>
                <Outline label={t('free_next')} onPress={() => setPicking(true)} />
                <Outline label={t('free_finish')} onPress={() => setS((x) => endNow(x, Date.now()))} />
              </View>
            </>
          ) : (
            <>
              <Text style={[styles.exName, { color: p.text }]} accessibilityRole="header">{t('free_title')}</Text>
              <Text style={[styles.next, { color: p.secondary }]}>{t('free_first')}</Text>
              <Primary label={t('free_choose')} onPress={() => setPicking(true)} />
            </>
          )}
        </View>
      ) : null}
      {picking && free ? <AddExerciseSheet exercises={free.exercises} taken={s.ex.map((e) => e.id)} onAdd={pickFree} onClose={() => setPicking(false)} /> : null}
      {howto && byId.get(howto) ? <ExerciseHowTo exercise={byId.get(howto)!} onClose={() => setHowto(null)} hideCredit /> : null}
      {changing && ex && c && onAlternatives ? (() => {
        const alts = onAlternatives(ex, s.ex.map((x) => x.id));
        const lastPending = s.ex.reduce((a, x, i) => (x.sets.some((y) => !y.done_at) ? i : a), -1);
        return (
          <ChangeSheet
            title={name(ex.id)}
            alts={alts.map((a) => {
              const r = byId.get(a.id);
              return { id: a.id, group: r?.muscle_group || 'core', name: name(a.id), sub: a.cardio ? `${a.sets[0].min} min` : setLine(a.sets[0], a.id, a.bodyweight) };
            })}
            rows={s.ex.map((x, i) => ({
              key: `${i}-${x.id}`,
              id: x.id,
              group: byId.get(x.id)?.muscle_group || 'core',
              name: name(x.id),
              done: x.sets.every((y) => y.done_at),
              current: i === c.ei,
            }))}
            search={onSearch ? (q) => onSearch(ex, s.ex.map((x) => x.id), q) : undefined}
            onSwap={(id) => {
              const a = alts.find((x) => x.id === id) ?? onBuildAlt?.(ex, id);
              if (a) setS((x) => swapExercise(x, c.ei, a));
              setChanging(false);
            }}
            onLater={lastPending > c.ei ? () => { setS((x) => laterExercise(x, c.ei)); setChanging(false); } : null}
            onMove={(from, to) => setS((x) => moveExercise(x, from, to))}
            onClose={() => setChanging(false)}
            restLeft={left > 0 ? left : undefined}
          />
        );
      })() : null}
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const { p } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Text style={[styles.statV, { color: p.text }]}>{value}</Text>
      <Text style={[styles.statL, { color: p.secondary }]}>{label}</Text>
    </View>
  );
}

function Stepper({ value, unit, onMinus, onPlus }: { value: string; unit: string; onMinus: () => void; onPlus: () => void }) {
  const { p } = useTheme();
  const { t } = useTranslation();
  const btn = (sign: '−' | '+', on: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t(sign === '+' ? 'ws_more' : 'ws_less')} ${unit}`}
      onPress={on}
      style={({ pressed }) => [styles.stepBtn, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}
    >
      {/* Signos dibujados (no glifos): sin "tofu". */}
      <View style={[styles.signH, { backgroundColor: p.text }]} />
      {sign === '+' ? <View style={[styles.signV, { backgroundColor: p.text }]} /> : null}
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {btn('−', onMinus)}
      <View style={styles.stepVal}>
        <Text style={[styles.stepNum, { color: p.text }]}>{value}</Text>
        <Text style={[styles.stepUnit, { color: p.secondary }]}>{unit}</Text>
      </View>
      {btn('+', onPlus)}
    </View>
  );
}

function Primary({ label, onPress }: { label: string; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.primary,
        { backgroundColor: p.accent, opacity: pressed ? 0.85 : hovered ? 0.92 : 1 },
      ]}
    >
      <Text style={[styles.primaryText, { color: p.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

function Outline({ label, a11y, onPress }: { label: string; a11y?: string; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y || label}
      onPress={onPress}
      style={({ pressed }) => [styles.outline, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}
    >
      <Text style={[styles.outlineText, { color: p.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingTop: 8 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  x: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  xLine: { position: 'absolute', width: 16, height: 2, borderRadius: 1 },
  clock: { fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  mid: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hr: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  hrDot: { width: 8, height: 8, borderRadius: 4 },
  hrText: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  count: { minWidth: 44, textAlign: 'right', fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  bar: { height: 2, borderRadius: 1, marginTop: 12, overflow: 'hidden' },
  barFill: { height: 2 },
  center: { alignItems: 'center', paddingTop: 20 },
  howto: { marginTop: 14, minHeight: 44, paddingHorizontal: 18, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pills: { flexDirection: 'row', gap: 10, justifyContent: 'center' },
  howtoText: { fontSize: 15, fontWeight: '700' },
  holdBox: { flex: 1, alignItems: 'center' },
  holdUnit: { fontSize: 15, marginTop: -4 },
  playCircle: { width: 56, height: 56, borderRadius: 28, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  playTri: { width: 0, height: 0, marginLeft: 5, borderTopWidth: 11, borderBottomWidth: 11, borderLeftWidth: 18, borderTopColor: 'transparent', borderBottomColor: 'transparent' },
  playText: { fontSize: 16, fontWeight: '800', marginTop: 12 },
  playSub: { fontSize: 13, marginTop: 2, maxWidth: 160 },
  art: { width: 180, height: 180, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  exName: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, textAlign: 'center', marginTop: 12, lineHeight: 31 },
  label: { fontSize: 13, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  // Reps y kg lado a lado: "Serie hecha" cabe en la pantalla del móvil sin desplazar.
  steppers: { marginTop: 20, flexDirection: 'row', gap: 12, width: '100%' },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  signH: { position: 'absolute', width: 18, height: 2, borderRadius: 1 },
  signV: { position: 'absolute', width: 2, height: 18, borderRadius: 1 },
  stepVal: { minWidth: 56, flexShrink: 1, alignItems: 'center' },
  stepNum: { fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'], lineHeight: 36 },
  stepUnit: { fontSize: 13, marginTop: 2, textAlign: 'center' },
  primary: { marginTop: 24, minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  primaryText: { fontSize: 18, fontWeight: '800' },
  next: { fontSize: 15, marginTop: 16, textAlign: 'center' },
  rest: { fontSize: 96, fontWeight: '800', letterSpacing: -2, fontVariant: ['tabular-nums'], marginVertical: 16 },
  row2: { flexDirection: 'row', gap: 12, alignSelf: 'stretch' },
  outline: { flex: 1, minHeight: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  outlineText: { fontSize: 16, fontWeight: '700' },
  card: { borderWidth: 1, borderRadius: 20, padding: 20, marginTop: 20 },
  confirm: { gap: 14 },
  confirmQ: { fontSize: 18, fontWeight: '800' },
  h1: { fontSize: 34, fontWeight: '800', letterSpacing: -0.8, marginTop: 16 },
  stats: { flexDirection: 'row', marginTop: 20 },
  statV: { fontSize: 44, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statL: { fontSize: 14, marginTop: 2 },
  sumRow: { gap: 2, paddingVertical: 12 },
  sumName: { fontSize: 16, fontWeight: '700' },
  sumSets: { fontSize: 14, fontVariant: ['tabular-nums'] },
  xmRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 24 },
  xmDone: { flex: 1, fontSize: 17, fontWeight: '800' },
  xmShare: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 44, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  linkText: { fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
});
