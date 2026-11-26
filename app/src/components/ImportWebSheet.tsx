/**
 * App (R-190): importar al historial los entrenos hechos con la web. Se pega
 * la conversación de WhatsApp (o el JSON que copia la web) y los entrenos se
 * AÑADEN: no se borra nada y los que ya estaban se saltan.
 */
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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
      <View style={styles.frame}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: p.overlay }]} onPress={onClose} accessibilityLabel={t('howto_close')} />
        <View style={[styles.sheet, { backgroundColor: p.bg, borderColor: p.border }]}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={[styles.title, { color: p.text }]} accessibilityRole="header">{t('imp_title')}</Text>
            <Text style={[styles.sub, { color: p.secondary }]}>{t('imp_how')}</Text>
            <TextInput
              value={text}
              onChangeText={setText}
              multiline
              placeholder={t('wa_paste')}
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
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: StyleSheet.hairlineWidth, maxHeight: '90%' },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  sub: { fontSize: 15, lineHeight: 21, marginTop: 6 },
  input: { marginTop: 16, minHeight: 140, borderWidth: 1, borderRadius: 14, padding: 12, fontSize: 15, textAlignVertical: 'top' },
  primary: { marginTop: 12, minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 17, fontWeight: '800' },
  msg: { fontSize: 15, marginTop: 12, lineHeight: 21 },
  note: { fontSize: 13, marginTop: 16, lineHeight: 18 },
  close: { marginTop: 16, minHeight: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 16, fontWeight: '700' },
});
