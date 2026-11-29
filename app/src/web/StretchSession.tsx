/**
 * Sesión de estiramientos (R-210), app y web: un estiramiento cada vez.
 * Arriba: cerrar · tiempo · n/m. En medio: "Prepárate" (5 s) → el nombre, la
 * cuenta atrás grande y los dos pasos; en los de dos lados, "Lado 1 de 2" y a
 * mitad un aviso "Cambia de lado" (vibración). Avanza solo. Pausa y Saltar
 * como contornos; "Cómo se hace" abre el vídeo comprobado (R-210, vídeos).
 * Al final: minutos y estiramientos, guardado en el historial (app).
 * Lógica pura: lib/stretch (startStretch, tickStretch, nextStretch…).
 */
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme-context';
import { VideoPlayer } from '../components/VideoPlayer';
import { restDone, success, tick } from '../lib/haptics';
import { videoFor } from '../videos';
import { STRETCH_BY_ID, STRETCH_PREFIX, nextStretch, startStretch, tickStretch, togglePause, type Lang4, type StretchPlanRow, type StretchState } from '../lib/stretch';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function StretchSession({
  rows,
  onExit,
  onFinished,
}: {
  rows: StretchPlanRow[];
  /** Cerrar (con o sin hacer nada). */
  onExit: () => void;
  /** Terminada: se guarda (app) y se vuelve. */
  onFinished?: (s: StretchState) => void;
}) {
  const { t, i18n } = useTranslation();
  const { p } = useTheme();
  const lang = (['en', 'es', 'nl', 'fr'].includes(i18n.language) ? i18n.language : 'en') as Lang4;
  const [s, setS] = useState<StretchState>(() => startStretch(rows, Date.now()));
  const [video, setVideo] = useState(false);
  const [now, setNow] = useState(Date.now());
  const saved = useRef(false);
  const { width: winW } = useWindowDimensions();

  // Un segundo cada vez (puro: tickStretch). Avisos con vibración.
  useEffect(() => {
    if (s.finished) return;
    const id = setInterval(() => {
      setNow(Date.now());
      setS((x) => {
        const { s: nx, cue } = tickStretch(x);
        if (cue === 'switch' || cue === 'go') tick();
        if (cue === 'next') restDone();
        if (cue === 'done') success();
        return nx;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [s.finished]);
  useEffect(() => setVideo(false), [s.i]);
  useEffect(() => {
    if (s.finished && !saved.current && s.done.length) {
      saved.current = true;
      onFinished?.(s);
    }
  }, [s, onFinished]);

  const row = s.rows[Math.min(s.i, s.rows.length - 1)];
  const st = row ? STRETCH_BY_ID.get(row.id) : null;
  const nx = s.rows[s.i + 1];
  const nextSt = nx ? STRETCH_BY_ID.get(nx.id) : null;
  const v = st ? videoFor(STRETCH_PREFIX + st.id) : null;
  const elapsed = Math.max(0, Math.round((now - s.started) / 1000));

  const Outline = ({ label, onPress, a11y }: { label: string; onPress: () => void; a11y?: string }) => (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y || label} onPress={onPress} style={({ pressed }) => [styles.outline, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}>
      <Text style={[styles.outlineText, { color: p.text }]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('str_close')} onPress={onExit} style={({ pressed }) => [styles.x, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}>
          <View style={[styles.xLine, { backgroundColor: p.text, transform: [{ rotate: '45deg' }] }]} />
          <View style={[styles.xLine, { backgroundColor: p.text, transform: [{ rotate: '-45deg' }] }]} />
        </Pressable>
        <Text style={[styles.clock, { color: p.text }]}>{clock(elapsed)}</Text>
        <Text style={[styles.count, { color: p.secondary }]}>{`${Math.min(s.i + 1, s.rows.length)}/${s.rows.length}`}</Text>
      </View>
      <View style={[styles.bar, { backgroundColor: p.border }]}>
        <View style={[styles.barFill, { backgroundColor: p.text, width: `${(s.finished ? 1 : s.i / Math.max(1, s.rows.length)) * 100}%` }]} />
      </View>

      {s.finished ? (
        // ---------- Final ----------
        <View style={[styles.center, { paddingTop: 48 }]}>
          <Text style={[styles.name, { color: p.text }]} accessibilityRole="header">{t('str_done_title')}</Text>
          <Text style={[styles.meta, { color: p.secondary }]}>{t('str_done_meta', { min: Math.max(1, Math.round(elapsed / 60)), n: s.done.length })}</Text>
          {onFinished && s.done.length ? <Text style={[styles.meta, { color: p.secondary }]}>{t('str_saved')}</Text> : null}
          <Pressable accessibilityRole="button" onPress={onExit} style={({ pressed }) => [styles.primary, { backgroundColor: p.text, opacity: pressed ? 0.85 : 1 }]}>
            <Text style={[styles.primaryText, { color: p.bg }]}>{t('str_finish')}</Text>
          </Pressable>
        </View>
      ) : st && row ? (
        <View style={styles.center}>
          <Text style={[styles.label, { color: p.secondary }]}>
            {s.phase === 'get' ? t('str_get_ready') : row.sides === 2 ? t('str_side', { n: s.side + 1 }) : t('str_n_of', { n: s.i + 1, total: s.rows.length })}
          </Text>
          <Text style={[styles.name, { color: p.text }]} accessibilityRole="header">{st.name[lang]}</Text>
          {/* La cuenta atrás no es región "en vivo" (no se lee cada segundo). */}
          <Text style={[styles.timer, { color: s.phase === 'get' ? p.secondary : p.text }]} accessibilityLabel={`${s.left} s`}>
            {s.paused ? t('str_paused') : s.left}
          </Text>
          {s.phase === 'hold' && row.sides === 2 && s.side === 1 && s.left > row.hold - 3 ? (
            <Text style={[styles.cue, { color: p.text }]} accessibilityLiveRegion="assertive">{t('str_switch')}</Text>
          ) : null}
          {/* Lo que viene, en los últimos 5 s del último lado (sin sorpresas al cambiar). */}
          {nextSt && s.phase === 'hold' && !s.paused && s.left <= 5 && (row.sides !== 2 || s.side === 1) ? (
            <Text style={[styles.next, { color: p.secondary }]} numberOfLines={1}>{t('str_next', { name: nextSt.name[lang] })}</Text>
          ) : null}
          <View style={styles.steps}>
            {st.steps.map((x, k) => (
              <Text key={k} style={[styles.step, { color: p.secondary }]}>{`${k + 1}. ${x[lang]}`}</Text>
            ))}
          </View>
          <View style={styles.row2}>
            <Outline label={s.paused ? t('str_resume') : t('str_pause')} onPress={() => setS(togglePause)} />
            <Outline label={t('str_skip')} a11y={t('str_skip_a11y')} onPress={() => setS((x) => nextStretch(x).s)} />
          </View>
          {v ? (
            video ? (
              <View style={{ marginTop: 16, alignItems: 'center' }}>
                <VideoPlayer url={v.url} width={Math.min(winW, 560) - 40} title={v.title} />
                <Text style={[styles.credit, { color: p.secondary }]} numberOfLines={2}>{`${v.title} · ${v.channel}`}</Text>
              </View>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => { setVideo(true); if (!s.paused) setS(togglePause); }} style={({ pressed }) => [styles.howto, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}>
                <Text style={[styles.howtoText, { color: p.text }]}>{t('str_watch')}</Text>
              </Pressable>
            )
          ) : null}
          <Text style={[styles.safety, { color: p.secondary }]}>{t('str_safety')}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingTop: 8 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  x: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  xLine: { position: 'absolute', width: 16, height: 2, borderRadius: 1 },
  clock: { fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  count: { minWidth: 44, textAlign: 'right', fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  bar: { height: 2, borderRadius: 1, marginTop: 12, overflow: 'hidden' },
  barFill: { height: 2 },
  center: { alignItems: 'center', paddingTop: 20 },
  label: { fontSize: 13, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  art: { width: 120, height: 120, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  name: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, textAlign: 'center', marginTop: 12, lineHeight: 31 },
  timer: { fontSize: 96, fontWeight: '800', letterSpacing: -2, fontVariant: ['tabular-nums'], marginVertical: 8 },
  next: { fontSize: 15, fontWeight: '700', marginTop: -6, marginBottom: 8 },
  cue: { fontSize: 17, fontWeight: '800', marginTop: -6, marginBottom: 6 },
  steps: { gap: 6, alignSelf: 'stretch', marginTop: 4 },
  step: { fontSize: 15, lineHeight: 21 },
  row2: { flexDirection: 'row', gap: 12, alignSelf: 'stretch', marginTop: 20 },
  outline: { flex: 1, minHeight: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  outlineText: { fontSize: 16, fontWeight: '700' },
  howto: { marginTop: 14, minHeight: 44, paddingHorizontal: 18, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  howtoText: { fontSize: 15, fontWeight: '700' },
  credit: { fontSize: 13, marginTop: 6, textAlign: 'center' },
  safety: { fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 18 },
  meta: { fontSize: 16, marginTop: 8, textAlign: 'center' },
  primary: { marginTop: 28, minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  primaryText: { fontSize: 18, fontWeight: '800' },
});
