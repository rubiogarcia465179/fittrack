/**
 * Hoja "Cambiar ejercicio" (R-176/R-177; app y web, mismo componente).
 * Un solo sitio para lo que pasa de verdad en el gimnasio:
 * 1. "Te recomendamos": la mejor alternativa (mismo grupo, material parecido,
 *    rotando lo de las últimas sesiones) + "Otras opciones" (3, "Ver más")
 *    → "Usar" lo sustituye; lo ya hecho del original se guarda (R-184).
 *    "O elígelo tú": buscador por nombre en NL/ES/EN/FR; cada resultado dice
 *    si sirve (mismo grupo), es de otro grupo o necesita otro material (R-185).
 * 2. "Hacerlo más tarde": el ejercicio pasa al final (máquina ocupada).
 * 3. "Orden": los ejercicios pendientes con Subir / Bajar.
 * Sin arrastrar (frágil en táctil y sin dependencias): flechas de 44 pt.
 */
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme-context';
import { ExerciseThumb } from './ExerciseThumb';

export type ChangeAlt = { id: string; group: string; name: string; sub: string };
/** Resultado de la búsqueda manual: same = sirve · other = otro grupo · gear = otro material. */
export type ChangeHit = ChangeAlt & { fit: 'same' | 'other' | 'gear' };
/** Cuántas "otras opciones" se ven antes de "Ver más". */
const FIRST_OPTS = 3;
export type ChangeRow = { key: string; id: string; group: string; name: string; done: boolean; current: boolean };

function Arrow({ up, color }: { up: boolean; color: string }) {
  // Chevron dibujado (sin fuentes de iconos ni emoji).
  return (
    <View
      style={{
        width: 10,
        height: 10,
        borderLeftWidth: 2,
        borderTopWidth: 2,
        borderColor: color,
        transform: [{ rotate: up ? '45deg' : '225deg' }],
        marginTop: up ? 4 : -4,
      }}
    />
  );
}

export function ChangeSheet({
  title,
  alts,
  search,
  rows,
  onSwap,
  onLater,
  onMove,
  onClose,
  restLeft,
}: {
  /** R-188: segundos de descanso que quedan (se abre desde el descanso; el contador sigue). */
  restLeft?: number;
  /** Nombre del ejercicio que se cambia. */
  title: string;
  /** Alternativas por relevancia; la primera es la recomendada. */
  alts: ChangeAlt[];
  /** Búsqueda manual (cualquier ejercicio de la base, en cualquier idioma). */
  search?: (q: string) => ChangeHit[];
  /** Todos los ejercicios en su orden (hechos incluidos, sin flechas). */
  rows: ChangeRow[];
  onSwap: (id: string) => void;
  /** null = ya es el último pendiente. */
  onLater: (() => void) | null;
  onMove: (from: number, to: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { p } = useTheme();
  const { width: winW } = useWindowDimensions();
  const wide = winW > 700;
  const [q, setQ] = useState('');
  const [more, setMore] = useState(false);
  // Orden plegado: se usa poco (Jobs, Fase 27); la hoja abre con lo esencial.
  const [orderOpen, setOrderOpen] = useState(false);
  const hits = search && q.trim().length >= 2 ? search(q).slice(0, 10) : null;
  const reco = alts[0];
  const others = alts.slice(1, more ? undefined : 1 + FIRST_OPTS);
  const fitText = (h: ChangeHit) => {
    const g = t(`group_${h.group}`).toLocaleLowerCase();
    return h.fit === 'gear' ? t('chg_fit_gear') : t(h.fit === 'same' ? 'chg_fit_same' : 'chg_fit_other', { group: g });
  };
  const altRow = (a: ChangeAlt, sub: string, subStrong = false, key = a.id) => (
    <View key={key} style={[styles.row, { borderBottomColor: p.border }]}>
      <View style={[styles.thumb, { borderColor: p.border }]}>
        <ExerciseThumb id={a.id} group={a.group} size={40} color={p.text} />
      </View>
      <View style={styles.rowMain}>
        <Text style={[styles.rowName, { color: p.text }]} numberOfLines={2}>{a.name}</Text>
        {sub ? <Text style={[styles.rowSub, { color: subStrong ? p.text : p.secondary, fontWeight: subStrong ? '700' : '400' }]} numberOfLines={2}>{sub}</Text> : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('alt_use')} ${a.name}`}
        onPress={() => onSwap(a.id)}
        style={({ pressed }) => [styles.use, { borderColor: p.text, opacity: pressed ? 0.6 : 1 }]}
      >
        <Text style={[styles.useText, { color: p.text }]}>{t('alt_use')}</Text>
      </Pressable>
    </View>
  );
  // Solo se mueve entre pendientes: lo hecho queda donde está.
  const movable = rows.map((r) => !r.done);
  const prevMovable = (i: number) => {
    for (let j = i - 1; j >= 0; j--) if (movable[j]) return j;
    return -1;
  };
  const nextMovable = (i: number) => {
    for (let j = i + 1; j < rows.length; j++) if (movable[j]) return j;
    return -1;
  };

  return (
    <Modal visible transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={onClose}>
      <View style={[styles.frame, wide && styles.frameWide]}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: p.overlay }]} onPress={onClose} accessibilityLabel={t('howto_close')} />
        <View style={[styles.sheet, { backgroundColor: p.bg, borderColor: p.border }, wide && styles.sheetWide]} accessibilityViewIsModal>
          <View style={[styles.handle, { backgroundColor: p.border }]} />
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <Text style={[styles.title, { color: p.text }]} accessibilityRole="header">{t('chg_title')}</Text>
            <Text style={[styles.sub, { color: p.secondary }]} numberOfLines={2}>{title}</Text>
            {restLeft && restLeft > 0 ? (
              <Text style={[styles.rest, { color: p.text }]} accessibilityLabel={`${t('rest_title')}: ${restLeft} s`}>
                {t('rest_title')} · {Math.floor(restLeft / 60)}:{String(restLeft % 60).padStart(2, '0')}
              </Text>
            ) : null}

            {hits ? null : (
              <>
                <Text style={[styles.section, { color: p.secondary }]}>{t('chg_reco')}</Text>
                {reco ? altRow(reco, reco.sub) : <Text style={[styles.none, { color: p.secondary }]}>{t('chg_none')}</Text>}
                {others.length ? <Text style={[styles.section, { color: p.secondary }]}>{t('chg_more_opts')}</Text> : null}
                {others.map((a) => altRow(a, a.sub))}
                {!more && alts.length > 1 + FIRST_OPTS ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setMore(true)}
                    style={({ pressed }) => [styles.moreBtn, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Text style={[styles.moreText, { color: p.text }]}>{t('chg_show_more', { count: alts.length - 1 - FIRST_OPTS })}</Text>
                  </Pressable>
                ) : null}
              </>
            )}

            {search ? (
              <>
                <Text style={[styles.section, { color: p.secondary }]}>{t('chg_pick')}</Text>
                <TextInput
                  style={[styles.input, { borderColor: p.border, color: p.text, backgroundColor: p.fieldBg }]}
                  placeholder={t('chg_search_ph')}
                  placeholderTextColor={p.secondary}
                  value={q}
                  onChangeText={setQ}
                  autoCorrect={false}
                  autoCapitalize="none"
                  returnKeyType="search"
                  accessibilityLabel={t('chg_search_ph')}
                />
                {hits && hits.length === 0 ? <Text style={[styles.none, { color: p.secondary }]}>{t('chg_no_match')}</Text> : null}
                {(hits || []).map((h) => altRow(h, fitText(h), h.fit === 'same', `s-${h.id}`))}
              </>
            ) : null}

            {onLater ? (
              <Pressable
                accessibilityRole="button"
                onPress={onLater}
                style={({ pressed }) => [styles.later, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.laterText, { color: p.text }]}>{t('chg_later')}</Text>
              </Pressable>
            ) : null}

            {rows.filter((r) => !r.done).length > 1 && !orderOpen ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: false }}
                onPress={() => setOrderOpen(true)}
                style={({ pressed }) => [styles.moreBtn, { marginTop: 12, opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.moreText, { color: p.text }]}>{t('chg_order_open')}</Text>
              </Pressable>
            ) : null}
            {rows.filter((r) => !r.done).length > 1 && orderOpen ? (
              <>
                <Text style={[styles.section, { color: p.secondary }]}>{t('chg_order')}</Text>
                {rows.map((r, i) => {
                  const up = movable[i] ? prevMovable(i) : -1;
                  const down = movable[i] ? nextMovable(i) : -1;
                  return (
                    <View key={r.key} style={[styles.row, { borderBottomColor: p.border, opacity: r.done ? 0.45 : 1 }]}>
                      <Text style={[styles.num, { color: p.secondary }]}>{i + 1}</Text>
                      <View style={styles.rowMain}>
                        <Text style={[styles.rowName, { color: p.text, fontWeight: r.current ? '800' : '600' }]} numberOfLines={2}>{r.name}</Text>
                        {r.current ? <Text style={[styles.rowSub, { color: p.secondary }]}>{t('sess_now')}</Text> : null}
                      </View>
                      {r.done ? null : (
                        <View style={styles.arrows}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${t('chg_up')}: ${r.name}`}
                            accessibilityState={{ disabled: up < 0 }}
                            disabled={up < 0}
                            onPress={() => onMove(i, up)}
                            style={({ pressed }) => [styles.arrow, { borderColor: p.border, opacity: up < 0 ? 0.25 : pressed ? 0.6 : 1 }]}
                          >
                            <Arrow up color={p.text} />
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${t('chg_down')}: ${r.name}`}
                            accessibilityState={{ disabled: down < 0 }}
                            disabled={down < 0}
                            onPress={() => onMove(i, down)}
                            style={({ pressed }) => [styles.arrow, { borderColor: p.border, opacity: down < 0 ? 0.25 : pressed ? 0.6 : 1 }]}
                          >
                            <Arrow up={false} color={p.text} />
                          </Pressable>
                        </View>
                      )}
                    </View>
                  );
                })}
              </>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [styles.close, { backgroundColor: p.text, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={[styles.closeText, { color: p.bg }]}>{t('howto_close')}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, justifyContent: 'flex-end' },
  frameWide: { justifyContent: 'center', paddingVertical: 24 },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderBottomWidth: 0, maxHeight: '90%' },
  sheetWide: { width: 560, alignSelf: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderRadius: 20 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: 8 },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28 },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  sub: { fontSize: 15, marginTop: 4 },
  rest: { fontSize: 15, fontWeight: '700', marginTop: 6, fontVariant: ['tabular-nums'] },
  section: { fontSize: 13, fontWeight: '600', letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 22, marginBottom: 4 },
  none: { fontSize: 15, paddingVertical: 12 },
  moreBtn: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  moreText: { fontSize: 15, fontWeight: '700', textDecorationLine: 'underline' },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 16, marginTop: 6, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  thumb: { width: 48, height: 48, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  rowMain: { flex: 1 },
  rowName: { fontSize: 16, fontWeight: '600' },
  rowSub: { fontSize: 13, marginTop: 2 },
  use: { minHeight: 44, minWidth: 72, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  useText: { fontSize: 15, fontWeight: '700' },
  later: { marginTop: 16, minHeight: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  laterText: { fontSize: 16, fontWeight: '700' },
  num: { width: 20, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  arrows: { flexDirection: 'row', gap: 8 },
  arrow: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  close: { marginTop: 24, minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 16, fontWeight: '700' },
});
