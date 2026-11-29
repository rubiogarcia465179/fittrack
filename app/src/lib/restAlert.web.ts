/** Aviso del descanso en segundo plano — WEB: no aplica (sin notificaciones
 *  programadas en el navegador). Misma API que `restAlert.ts`. */
export interface RestAlertContent {
  title: string;
  subtitle?: string;
  body?: string;
  thread?: string;
}
export async function scheduleRestAlert(_at: number, _content: RestAlertContent | string, _body?: string): Promise<void> {}
export function setRestActionLabels(_l: { add15: string }) {}
export function onRestAction(_apply: (sec: number) => void): () => void {
  return () => undefined;
}
export async function cancelRestAlert(): Promise<void> {}
export function clearAlertsOnOpen(): () => void {
  return () => undefined;
}
