/**
 * Aviso de fin del descanso con el móvil BLOQUEADO o la app en segundo plano
 * (Fase 16, R-125). Notificación local programada a la hora exacta en que
 * acaba el descanso (`expo-notifications`, aprobado 2026-11-16). Sin
 * servidor ni token: todo en el teléfono.
 *
 * - El permiso se pide la PRIMERA vez que empieza un descanso (cuando tiene
 *   sentido), nunca al abrir la app. Si se niega, todo sigue igual: el aviso
 *   en pantalla y la vibración de siempre.
 * - Con la app abierta no se muestra el banner (ya avisan la pantalla y la
 *   vibración): solo cuenta cuando no estás mirando.
 * - Cada cambio del descanso (+15 s, Saltar, fin) cancela el aviso anterior.
 * La web usa `restAlert.web.ts` (no hace nada).
 *
 * R-212 (usuario 2026-11-28: "notificaciones de iOS excelentes"):
 *  - título = lo que toca ("Serie 3 de 4 · Press de banca"), subtítulo = el
 *    peso y las reps ("62,5 kg × 8"), cuerpo = una frase corta;
 *  - "Sensible al tiempo" (Time Sensitive): atraviesa los modos Concentración,
 *    que es justo para lo que Apple lo creó (requiere el derecho
 *    `com.apple.developer.usernotifications.time-sensitive`, en app.json);
 *  - un solo hilo por entreno (se apilan, no llenan la pantalla bloqueada);
 *  - acción "+15 s" desde la pantalla bloqueada (categoría `rest`): reprograma
 *    el aviso y la app lo aplica al volver (`onRestAction`);
 *  - sonido del sistema; nada con la app abierta (ya avisa la pantalla).
 *
 * R-231: la vibración de fuera la pone el sistema con la notificación (nunca al
 * volver a la app), y al abrir la app se borran los avisos ya mostrados.
 */
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const CHANNEL = 'rest';
const CATEGORY = 'rest';
let categoryReady = false;
/** Textos de las acciones (los pone la app en su idioma). */
let actionLabels = { add15: '+15 s' };
let lastContent: RestAlertContent | null = null;
let lastThread = 'workout';

export interface RestAlertContent {
  title: string;
  subtitle?: string;
  body?: string;
  /** Un hilo por entreno (p. ej. su hora de inicio). */
  thread?: string;
}
let scheduledId: string | null = null;
/** Cada programar / cancelar invalida lo anterior que siga en marcha (R-234: cambios seguidos en el descanso). */
let turn = 0;
let ready: Promise<boolean> | null = null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function setup(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Rest timer',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 400, 180, 400],
        sound: 'default',
      });
    }
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    const req = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
    return req.granted;
  } catch {
    return false;
  }
}

async function ensureCategory() {
  if (categoryReady || Platform.OS === 'web') return;
  try {
    await Notifications.setNotificationCategoryAsync(CATEGORY, [
      { identifier: 'add15', buttonTitle: actionLabels.add15, options: { opensAppToForeground: false } },
    ]);
    categoryReady = true;
  } catch {
    /* sin acciones: el aviso sigue funcionando */
  }
}

/** Idioma de las acciones de la pantalla bloqueada. */
export function setRestActionLabels(l: { add15: string }) {
  if (l.add15 === actionLabels.add15) return;
  actionLabels = l;
  categoryReady = false;
}

/**
 * "+15 s" tocado en la pantalla bloqueada: se reprograma el aviso 15 s más
 * tarde y se avisa a la app (que alarga el descanso de la sesión).
 */
export function onRestAction(apply: (sec: number) => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    if (r.actionIdentifier !== 'add15') return;
    apply(15);
    if (lastContent) void scheduleRestAlert(Date.now() + 15000, lastContent);
  });
  return () => sub.remove();
}

/** Programa el aviso para `at` (ms). Sustituye al anterior. */
export async function scheduleRestAlert(at: number, content: RestAlertContent | string, body?: string): Promise<void> {
  const c: RestAlertContent = typeof content === 'string' ? { title: content, body } : content;
  lastContent = c;
  if (c.thread) lastThread = c.thread;
  const mine = ++turn;
  await dropScheduled();
  if (at <= Date.now() + 1000) return;
  if (!ready) ready = setup();
  if (!(await ready)) {
    ready = null; // se reintenta la próxima vez (por si lo activa en Ajustes)
    return;
  }
  try {
    await ensureCategory();
    if (mine !== turn) return;
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: c.title,
        subtitle: c.subtitle,
        body: c.body,
        sound: 'default',
        categoryIdentifier: CATEGORY,
        threadIdentifier: c.thread || lastThread,
        interruptionLevel: 'timeSensitive',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
    if (mine === turn) scheduledId = id;
    else await Notifications.cancelScheduledNotificationAsync(id); // ya hay otro más nuevo (o se canceló)
  } catch {
    /* sin aviso: la pantalla y la vibración siguen */
  }
}

export async function cancelRestAlert(): Promise<void> {
  turn++;
  await dropScheduled();
}

async function dropScheduled(): Promise<void> {
  const id = scheduledId;
  scheduledId = null;
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    /* ya salió o no existe */
  }
}

/**
 * R-231: al abrir la app (o volver a ella) se borran del teléfono los avisos ya
 * mostrados. Los programados que aún no han salido no se tocan.
 */
export function clearAlertsOnOpen(): () => void {
  const clear = () => void Notifications.dismissAllNotificationsAsync().catch(() => undefined);
  if (AppState.currentState === 'active') clear();
  const sub = AppState.addEventListener('change', (st) => {
    if (st === 'active') clear();
  });
  return () => sub.remove();
}
