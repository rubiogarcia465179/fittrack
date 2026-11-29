/** Elegir una foto — iOS/Android con `expo-image-picker` (aprobado por el
 *  usuario 2026-11-15).
 *
 *  R-205 (1.2): rápido. Antes pedía permiso a la fototeca, abría el recorte y
 *  pasaba la foto entera en base64 por el puente JS (varios MB: segundos).
 *  Ahora: el selector del sistema (no necesita permiso en iOS 14+), sin
 *  recorte, y devuelve la URI del archivo ya comprimido; `savePhoto` lo copia a
 *  documentos al guardar. Solo la foto de Inicio pide un data URL (`dataUrl`),
 *  porque se guarda en AsyncStorage y la caché temporal puede borrarse. */
import * as ImagePicker from 'expo-image-picker';

export const canPickPhoto = true;

export async function pickPhoto(opts: { dataUrl?: boolean } = {}): Promise<string | null> {
  const open = () =>
    ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.7,
      base64: !!opts.dataUrl,
      exif: false,
    });
  let res: ImagePicker.ImagePickerResult;
  try {
    res = await open();
  } catch {
    // Android antiguo (sin selector del sistema): pide permiso y reintenta.
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return null;
    res = await open();
  }
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  if (opts.dataUrl && a.base64) return `data:image/jpeg;base64,${a.base64}`;
  return a.uri;
}

/**
 * R-221 (usuario 2026-11-28): hacer la foto en el momento al terminar el
 * entreno. Pide permiso de cámara la primera vez (texto en app.json).
 */
export const canTakePhoto = true;

export async function takePhoto(): Promise<string | null> {
  try {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return null;
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.7, exif: false });
    if (res.canceled || !res.assets?.length) return null;
    return res.assets[0].uri;
  } catch {
    return null;
  }
}
