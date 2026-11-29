/**
 * "Tus músculos" en Progreso (R-211): una fila por músculo con lo esencial
 * (lib/muscles): cuánto más fuerte que hace 4 semanas, series esta semana
 * frente a la referencia de 10 (raya fina) y un aviso sereno si lleva días
 * sin entrenarse. Tocar un músculo despliega sus ejercicios con su cambio.
 * Solo los músculos que has entrenado; los demás, en una línea al final.
 * Monocromo, sin gráficos ni colores de semáforo: los números hablan.
 */
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme-context';
import type { Session } from '../store';
import type { ExerciseRow } from '../lib/gym';
import { exName } from '../lib/names';
import { NEGLECT_DAYS, WEEKLY_SETS_REF, fmtChange, muscleProgress } from '../lib/muscles';
import { Chevron } from './Chevron';

const iso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function MuscleProgress({ sessions, exercises }: { sessions: Session[]; exercises: ExerciseRow[] }) {
  const { t, i18n } = useTranslation();
  const { p } = useTheme();
  const lang = i18n.language;
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const rows = useMemo(() => muscleProgress(sessions, (id) => byId.get(id)?.muscle_group, iso()), [sessions, byId]);
  const [open, setOpen] = useState<string | null>(null);
  const trained = rows.filter((r) => r.lastDays !== null);
  const untrained = rows.filter((r) => r.lastDays === null).map((r) => t(`group_${r.muscle}`));
  if (!trained.length) return null;
  return (
    <View style={[styles.card, { borderColor: p.border, backgroundColor: p.card }]}>
      <Text style={[styles.title, { color: p.text }]} accessibilityRole="header">{t('mus_title')}</Text>
      <Text style={[styles.sub, { color: p.secondary }]}>{t('mus_sub')}</Text>
      {trained.map((r) => {
        const name = t(`group_${r.muscle}`);
        const neglected = r.lastDays !== null && r.lastDays >= NEGLECT_DAYS;
        const line =
          neglected
            ? t('mus_neglected', { count: r.lastDays ?? 0 })
            : t('mus_sets_week', { count: r.weekSets });
        const change = r.change !== null ? fmtChange(r.change, lang) : '—';
        const isOpen = open === r.muscle;
        const a11y = `${name}. ${r.change !== null ? t('mus_change_a11y', { change }) : t('mus_no_data')}. ${line}`;
        return (
          <View key={r.muscle} style={[styles.rowWrap, { borderTopColor: p.border }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={a11y}
              accessibilityState={{ expanded: isOpen }}
              disabled={!r.exercises.length}
              onPress={() => setOpen(isOpen ? null : r.muscle)}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.name, { color: p.text }]}>{name}</Text>
                <View style={styles.setsRow}>
                  <Text style={[styles.line, { color: neglected ? p.text : p.secondary, fontWeight: neglected ? '700' : '400' }]} numberOfLines={1}>{line}</Text>
                </View>
                {!neglected ? (
                  // Series de la semana sobre 20, con una raya en la referencia de 10.
                  <View style={[styles.track, { backgroundColor: p.border }]}>
                    <View style={[styles.fill, { backgroundColor: p.text, width: `${Math.min(1, r.weekSets / (WEEKLY_SETS_REF * 2)) * 100}%` }]} />
                    <View style={[styles.ref, { backgroundColor: p.secondary, left: '50%' }]} />
                  </View>
                ) : null}
              </View>
              {/* El cambio solo cuando existe (sin "—" ni "sin datos" repetidos en cada fila). */}
              {r.change !== null ? (
                <View style={styles.right}>
                  <Text style={[styles.change, { color: p.text }]}>{change}</Text>
                  <Text style={[styles.vs, { color: p.secondary }]}>{t('mus_vs')}</Text>
                </View>
              ) : null}
              {r.exercises.length ? <Chevron color={p.secondary} dir={isOpen ? 'up' : 'down'} /> : <View style={{ width: 14 }} />}
            </Pressable>
            {isOpen
              ? r.exercises.slice(0, 8).map((x) => {
                  const e = byId.get(x.id);
                  return (
                    <View key={x.id} style={styles.exRow} accessible accessibilityLabel={`${e ? exName(e, lang) : x.id}: ${x.change !== null ? fmtChange(x.change, lang) : t('mus_new')}`}>
                      <Text style={[styles.exName, { color: p.text }]} numberOfLines={1}>{e ? exName(e, lang) : x.id}</Text>
                      <Text style={[styles.exChange, { color: x.change !== null ? p.text : p.secondary }]}>{x.change !== null ? fmtChange(x.change, lang) : t('mus_new')}</Text>
                    </View>
                  );
                })
              : null}
          </View>
        );
      })}
      {untrained.length ? (
        <Text style={[styles.untrained, { color: p.secondary, borderTopColor: p.border }]}>{t('mus_untrained', { list: untrained.join(', ') })}</Text>
      ) : null}
      <Text style={[styles.note, { color: p.secondary }]}>{t('mus_note')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 16, marginTop: 20 },
  title: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  sub: { fontSize: 14, marginTop: 2, marginBottom: 8 },
  rowWrap: { borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 64, paddingVertical: 10 },
  name: { fontSize: 16, fontWeight: '700' },
  setsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  line: { fontSize: 14 },
  track: { height: 3, borderRadius: 2, marginTop: 8, overflow: 'hidden', maxWidth: 180 },
  fill: { height: 3 },
  ref: { position: 'absolute', top: 0, width: 2, height: 3 },
  right: { alignItems: 'flex-end', minWidth: 70 },
  change: { fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  vs: { fontSize: 12, marginTop: 1 },
  exRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 36, paddingLeft: 4, paddingRight: 24 },
  exName: { flex: 1, fontSize: 14.5 },
  exChange: { fontSize: 14.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  untrained: { fontSize: 14, lineHeight: 19, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  note: { fontSize: 12.5, lineHeight: 17, marginTop: 10 },
});
