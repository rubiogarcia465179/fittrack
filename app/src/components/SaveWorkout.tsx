/**
 * R-206 (1.2): final del entreno en la app. Foto y comentario opcionales (el
 * comentario va justo debajo de la foto, como en el historial) y UN botón que
 * dice lo que hace: "Guardar entreno". Antes solo había "Nuevo entreno" y no
 * quedaba claro cómo acabar y guardar.
 *
 * - Foto: aparece al instante (URI del selector); el archivo se copia al
 *   guardar.
 * - Comentario: Intro = listo (cierra el teclado); también se cierra al tocar
 *   fuera o al pulsar "Guardar entreno".
 */
import { useState } from 'react';
import { ActivityIndicator, Image, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme-context';
import { canPickPhoto, canTakePhoto, pickPhoto, takePhoto } from '../lib/pickPhoto';

export type WorkoutExtras = { photo: string | null; comment: string };

export function SaveWorkout({ onSave, outline = false }: { onSave: (x: WorkoutExtras) => Promise<void> | void; outline?: boolean }) {
  const { t } = useTranslation();
  const { p } = useTheme();
  const [photo, setPhoto] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);

  const add = async (camera = false) => {
    if (picking) return;
    Keyboard.dismiss();
    setPicking(true);
    try {
      const uri = camera ? await takePhoto() : await pickPhoto();
      if (uri) setPhoto(uri);
    } finally {
      setPicking(false);
    }
  };
  const save = async () => {
    if (saving) return;
    Keyboard.dismiss();
    setSaving(true);
    try {
      await onSave({ photo, comment: comment.trim() });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.wrap}>
      {photo ? (
        <View>
          <Image source={{ uri: photo }} style={[styles.photo, { borderColor: p.border }]} resizeMode="cover" accessibilityLabel={t('feed_photo')} />
          <View style={styles.photoActions}>
            <Pressable accessibilityRole="button" onPress={() => void add()} hitSlop={6} style={({ pressed }) => [styles.small, { opacity: pressed ? 0.6 : 1 }]}>
              <Text style={[styles.smallText, { color: p.text }]}>{t('fin_change_photo')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setPhoto(null)} hitSlop={6} style={({ pressed }) => [styles.small, { opacity: pressed ? 0.6 : 1 }]}>
              <Text style={[styles.smallText, { color: p.secondary }]}>{t('feed_remove_photo')}</Text>
            </Pressable>
          </View>
        </View>
      ) : canPickPhoto ? (
        // R-221: hacer la foto ahora o elegirla de la galería (dos opciones iguales, lado a lado).
        <View style={styles.photoChoice}>
          {canTakePhoto ? (
            <Pressable accessibilityRole="button" onPress={() => void add(true)} style={({ pressed }) => [styles.addPhoto, styles.half, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}>
              {picking ? <ActivityIndicator color={p.text} /> : null}
              <Text style={[styles.addText, { color: p.text }]}>{t('fin_take_photo')}</Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => void add(false)} style={({ pressed }) => [styles.addPhoto, styles.half, { borderColor: p.border, opacity: pressed ? 0.6 : 1 }]}>
            <Text style={[styles.addText, { color: p.text }]}>{t('fin_gallery')}</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Justo debajo de la foto. Intro = listo: guarda el texto y cierra el teclado. */}
      <TextInput
        value={comment}
        onChangeText={setComment}
        placeholder={t('feed_comment_ph')}
        placeholderTextColor={p.dim}
        multiline
        submitBehavior="blurAndSubmit"
        returnKeyType="done"
        enablesReturnKeyAutomatically={false}
        maxLength={500}
        accessibilityLabel={t('feed_comment')}
        style={[styles.input, { color: p.text, borderColor: p.border, backgroundColor: p.card }]}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy: saving }}
        onPress={() => void save()}
        style={({ pressed }) => [
          outline ? [styles.outline, { borderColor: p.border }] : [styles.primary, { backgroundColor: p.accent }],
          { opacity: pressed ? 0.85 : 1 },
        ]}
      >
        {saving ? (
          <ActivityIndicator color={outline ? p.text : p.onAccent} />
        ) : (
          <Text style={[outline ? styles.outlineText : styles.primaryText, { color: outline ? p.text : p.onAccent }]}>{t('fin_save')}</Text>
        )}
      </Pressable>
    </View>
  );
}

function CameraGlyph({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      <Path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.4-2h5l1.4 2h1.6A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z" stroke={color} strokeWidth={1.8} fill="none" strokeLinejoin="round" />
      <Circle cx={12} cy={12.4} r={3.4} stroke={color} strokeWidth={1.8} fill="none" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  photoChoice: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  wrap: { marginTop: 20 },
  addPhoto: { minHeight: 52, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  addText: { fontSize: 16, fontWeight: '700' },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  photoActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 2 },
  small: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  smallText: { fontSize: 15, fontWeight: '600' },
  input: { marginTop: 10, minHeight: 52, maxHeight: 140, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 14, fontSize: 16, textAlignVertical: 'top' },
  primary: { marginTop: 16, minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 18, fontWeight: '800' },
  outline: { marginTop: 16, minHeight: 52, borderRadius: 26, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  outlineText: { fontSize: 17, fontWeight: '700' },
});
