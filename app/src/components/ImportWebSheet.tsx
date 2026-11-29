/**
 * App (R-190, R-207: en Perfil, en 3 pasos): importar al historial los entrenos hechos con la web. Se pega
 * la conversación de WhatsApp (o el JSON que copia la web) y los entrenos se
 * AÑADEN: no se borra nada y los que ya estaban se saltan.
 */
import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme-context';
import type { Exercise } from '../data';
import { store, type Session } from '../store';
import { parseLog } from '../lib/webLog';
import { sessionFromEntry } from '../lib/appSession';
import { uid } from '../lib/gym';
import { nameIndex } from '../web/WebHistory';

export function ImportWebSheet({
  exercises,
  onImported,
  onClose,
}: {
  exercises: Exercise[];
  onImported: (added: Session[]) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { p } = useTheme();
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const doImport = async () => {
    if (busy) return;
    setBusy(true);
    Keyboard.dismiss();
    try {
      const { entries, unknown } = parseLog(text, nameIndex(exercises));
      const added = await store.importSessions(entries.map((e) => sessionFromEntry(e, uid())));
      onImported(added);
      setText('');
      const skipped = entries.length - added.length;
      setMsg(
        [
          entries.length ? t('wa_imported', { count: added.length }) : t('imp_none'),
          skipped > 0 ? t('imp_skipped', { count: skipped }) : null,
          unknown.length ? t('wa_unknown', { names: unknown.slice(0, 5).join(', ') }) : null,
        ]
          .filter(Boolean)
          .join(' '),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      {/* La hoja sube con el teclado: el botón "Importar" nunca queda tapado. */}
      <KeyboardAvoidingView style={styles.frame} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: p.overlay }]} onPress={onClose} accessibilityLabel={t('howto_close')} />
        <View style={[styles.sheet, { backgroundColor: p.bg, borderColor: p.border }]}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
            <Text style={[styles.title, { color: p.text }]} accessibilityRole="header">{t('imp_title')}</Text>
            {/* R-207: tres pasos numerados en vez de un párrafo. */}
            {(['imp_step1', 'imp_step2', 'imp_step3'] as const).map((k, i) => (
              <View key={k} style={styles.step}>
                <View style={[styles.stepNum, { backgroundColor: p.text }]}>
                  <Text style={[styles.stepNumText, { color: p.bg }]}>{i + 1}</Text>
                </View>
                <Text style={[styles.stepText, { color: p.text }]}>{t(k)}</Text>
              </View>
            ))}
            <TextInput
              value={text}
              onChangeText={setText}
              multiline
              // Texto pegado de WhatsApp: sin corrector, mayúsculas ni subrayados.
              autoCorrect={false}
              autoCapitalize="none"
              spellCheck={false}
              placeholder={t('imp_paste_here')}
              placeholderTextColor={p.dim}
              accessibilityLabel={t('wa_paste')}
              style={[styles.input, { color: p.text, borderColor: p.border }]}
            />
            <Pressable
              accessibilityRole="button"
              disabled={!text.trim() || busy}
              onPress={() => void doImport()}
              style={({ pressed }) => [styles.primary, { backgroundColor: p.accent, opacity: !text.trim() ? 0.4 : pressed ? 0.85 : 1 }]}
            >
              <Text style={[styles.primaryText, { color: p.onAccent }]}>{t('wa_import')}</Text>
            </Pressable>
            {msg ? <Text style={[styles.msg, { color: p.text }]} accessibilityLiveRegion="polite">{msg}</Text> : null}
            <Text style={[styles.note, { color: p.dim }]}>{t('imp_safe')}</Text>
            <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.close, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}>
              <Text style={[styles.closeText, { color: p.text }]}>{t('howto_close')}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: StyleSheet.hairlineWidth, maxHeight: '90%' },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 14 },
  stepNum: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNumText: { fontSize: 14, fontWeight: '800' },
  stepText: { flex: 1, fontSize: 16, lineHeight: 22 },
  input: { marginTop: 16, minHeight: 140, borderWidth: 1, borderRadius: 14, padding: 12, fontSize: 15, textAlignVertical: 'top' },
  primary: { marginTop: 12, minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 17, fontWeight: '800' },
  msg: { fontSize: 15, marginTop: 12, lineHeight: 21 },
  note: { fontSize: 13, marginTop: 16, lineHeight: 18 },
  close: { marginTop: 16, minHeight: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 16, fontWeight: '700' },
});
