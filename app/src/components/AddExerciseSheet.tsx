/**
 * Añadir un ejercicio (R-220, "crear entrenamiento desde 0"): buscar en
 * cualquier idioma y tocar para añadirlo. Sin buscar, sugerencias por grupo
 * (los clásicos con dibujo). Misma hoja en app y web.
 */
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme-context';
import type { ExerciseRow } from '../lib/gym';
import { searchExercises } from '../lib/gym';
import { exName } from '../lib/names';
import { ExerciseThumb } from './ExerciseThumb';

export function AddExerciseSheet({ exercises, taken, onAdd, onClose }: { exercises: ExerciseRow[]; taken: string[]; onAdd: (id: string) => void; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { p } = useTheme();
  const lang = i18n.language;
  const [q, setQ] = useState('');
  const { width } = useWindowDimensions();
  const wide = width > 700;
  const hits = useMemo(() => (q.trim() ? searchExercises(exercises, q.trim()) : exercises).filter((e) => !taken.includes(e.id)).slice(0, 80), [q, exercises, taken]);
  return (
    <Modal visible transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={onClose}>
      <View style={[styles.frame, wide && styles.frameWide]}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: p.overlay }]} onPress={onClose} accessibilityLabel={t('add_ex_close')} />
        <View style={[styles.sheet, { backgroundColor: p.bg, borderColor: p.border }, wide && styles.sheetWide]}>
          <View style={styles.head}>
            <Text style={[styles.title, { color: p.text }]} accessibilityRole="header">{t('add_ex_title')}</Text>
            <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.done, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}>
              <Text style={[styles.doneText, { color: p.text }]}>{t('add_ex_done')}</Text>
            </Pressable>
          </View>
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t('add_ex_search')}
            placeholderTextColor={p.dim}
            accessibilityLabel={t('add_ex_search')}
            autoCorrect={false}
            style={[styles.input, { color: p.text, borderColor: p.border, backgroundColor: p.card }]}
          />
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
            {hits.map((e) => (
              <Pressable
                key={e.id}
                accessibilityRole="button"
                accessibilityLabel={`${t('add_ex_add')}: ${exName(e, lang)}`}
                onPress={() => onAdd(e.id)}
                style={({ pressed }) => [styles.row, { borderTopColor: p.border, opacity: pressed ? 0.6 : 1 }]}
              >
                <View style={[styles.glyph, { borderColor: p.border }]} accessibilityElementsHidden>
                  <ExerciseThumb id={e.id} group={e.muscle_group} size={40} color={p.text} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: p.text }]} numberOfLines={2}>{exName(e, lang)}</Text>
                  <Text style={[styles.sub, { color: p.secondary }]}>{t(`group_${e.muscle_group}`)}</Text>
                </View>
                <Text style={[styles.plus, { color: p.text }]}>{t('add_ex_add')}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, justifyContent: 'flex-end' },
  frameWide: { justifyContent: 'center', alignItems: 'center' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: StyleSheet.hairlineWidth, padding: 20, paddingBottom: 32, maxHeight: '88%' },
  sheetWide: { width: 640, borderRadius: 24 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 22, fontWeight: '800' },
  done: { minHeight: 40, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  doneText: { fontSize: 15, fontWeight: '700' },
  input: { minHeight: 48, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 16, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  glyph: { width: 48, height: 48, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '700' },
  sub: { fontSize: 13, marginTop: 2 },
  plus: { fontSize: 15, fontWeight: '800' },
});
