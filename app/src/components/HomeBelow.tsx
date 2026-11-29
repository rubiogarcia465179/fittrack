/**
 * Inicio de la app (R-190), debajo de la pantalla de la web: el calendario
 * (días entrenados; récords en verde; tocar un día abre ese día del
 * Historial) y tres filas: Historial (importar de la web, borrar entrenos),
 * Ejercicios y el test de marcas (la sesión que estima tus pesos).
 */
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme-context';
import type { BenchmarkRef, Session } from '../store';
import type { ExerciseRow } from '../lib/gym';
import { sessionSets } from '../lib/gym';
import { recordDays } from '../lib/records';
import { MonthCalendar, type DayStat } from './Calendar';
import { Chevron } from './Chevron';
import { MuscleProgress } from './MuscleProgress';

export function HomeBelow({
  exercises,
  sessions,
  benchmarks,
  onOpenHistory,
  onOpenLibrary,
  onStartBenchmark,
  part,
}: {
  exercises: ExerciseRow[];
  sessions: Session[];
  benchmarks: BenchmarkRef[];
  /** Sin fecha: todo el historial; con fecha: solo ese día. */
  onOpenHistory: (date?: string) => void;
  onOpenLibrary: () => void;
  onStartBenchmark: () => void;
  /** R-196: el calendario va arriba en Inicio y las filas abajo. */
  part?: 'calendar' | 'rows';
}) {
  const { t, i18n } = useTranslation();
  const { p } = useTheme();
  const todayD = new Date();
  const [calM, setCalM] = useState(todayD.getMonth());
  const [calY, setCalY] = useState(todayD.getFullYear());
  const goPrev = () => (calM === 0 ? (setCalM(11), setCalY((y) => y - 1)) : setCalM((m) => m - 1));
  const goNext = () => (calM === 11 ? (setCalM(0), setCalY((y) => y + 1)) : setCalM((m) => m + 1));
  const goToday = () => {
    setCalM(todayD.getMonth());
    setCalY(todayD.getFullYear());
  };
  const groupOf = useMemo(() => new Map(exercises.map((e) => [e.id, e.muscle_group])), [exercises]);
  const dayMap = useMemo(() => {
    const prDays = recordDays(sessions, benchmarks, (id) => groupOf.get(id) === 'cardio');
    const m: Record<string, DayStat> = {};
    for (const s of sessions) m[s.date] = { sets: (m[s.date]?.sets ?? 0) + sessionSets(s), pr: prDays.has(s.date) };
    return m;
  }, [sessions, benchmarks, groupOf]);
  const hasRecords = benchmarks.length > 0;

  const calendarOnly = part === 'calendar';
  const rowsOnly = part === 'rows';
  return (
    <View style={[styles.wrap, calendarOnly && { marginTop: 8 }]}>
      {/* Primer arranque: sin entrenos no hay nada que marcar; aparece con el primero. */}
      {!rowsOnly && sessions.length ? (
      <View style={[styles.calendar, { borderColor: p.border, backgroundColor: p.card }]}>
        <MonthCalendar
          lang={i18n.language}
          month={calM}
          year={calY}
          onPrev={goPrev}
          onNext={goNext}
          onToday={goToday}
          today={{ y: todayD.getFullYear(), m: todayD.getMonth(), d: todayD.getDate() }}
          days={dayMap}
          todayLabel={t('cal_today')}
          onPickDay={(iso) => onOpenHistory(iso)}
        />
      </View>
      ) : !rowsOnly ? (
        // Primer arranque: una frase serena en vez de un calendario vacío.
        <View style={[styles.calendar, styles.empty, { borderColor: p.border }]}>
          <Text style={[styles.emptyText, { color: p.secondary }]}>{t('progress_empty')}</Text>
        </View>
      ) : null}
      {/* R-211: progreso por músculo (fuerza vs hace 4 semanas, series de la semana). */}
      {calendarOnly ? null : <MuscleProgress sessions={sessions} exercises={exercises} />}
      {calendarOnly ? null : (
      <View style={[styles.rows, { borderTopColor: p.border }]}>
        <Row title={t('hist_title')} sub={t('home_history_sub', { count: sessions.length })} onPress={() => onOpenHistory()} />
        <Row title={t('nav_exercises')} sub={t('home_exercises_sub', { n: exercises.length })} onPress={onOpenLibrary} />
        <Row title={t('records_test_btn')} sub={t(hasRecords ? 'home_records_again' : 'home_first_sub')} onPress={onStartBenchmark} />
      </View>
      )}
    </View>
  );
}

function Row({ title, sub, onPress }: { title: string; sub?: string; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sub ? `${title}. ${sub}` : title}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderBottomColor: p.border, opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={styles.rowMain}>
        <Text style={[styles.rowTitle, { color: p.text }]} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={[styles.rowSub, { color: p.secondary }]} numberOfLines={2}>{sub}</Text> : null}
      </View>
      <Chevron color={p.secondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 560, alignSelf: 'center', marginTop: 20 },
  calendar: { borderWidth: 1, borderRadius: 20, padding: 12, overflow: 'hidden' },
  rows: { marginTop: 20, borderTopWidth: StyleSheet.hairlineWidth },
  empty: { borderStyle: 'dashed', paddingVertical: 28, paddingHorizontal: 20, alignItems: 'center' },
  emptyText: { fontSize: 16, lineHeight: 23, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  rowMain: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 16, fontWeight: '700' },
  rowSub: { fontSize: 14, marginTop: 2, lineHeight: 19 },
});
