/**
 * Orden por puesto (R-213, usuario 2026-11-28: "que los ejercicios que usan el
 * mismo material —banco, mancuernas…— vayan seguidos para moverse lo menos
 * posible"; matiz: "la prioridad no es entrenar el mismo músculo 3 veces
 * seguidas aunque sea el mismo banco").
 *
 * Reglas, en este orden:
 *  1. Los multiarticulares van primero (como hasta ahora): para quedarse en el
 *     puesto, un aislado nunca se adelanta a un multiarticular pendiente (no se
 *     cansa el tríceps antes del press).
 *  2. Tras un ejercicio, si hay otro en el MISMO PUESTO (mismo banco, mismas
 *     mancuernas de pie, misma barra en el rack, misma polea, suelo) que
 *     trabaja OTRO músculo, va a continuación.
 *  3. Nunca el mismo músculo dos veces seguidas por quedarse en el puesto:
 *     si la única opción del puesto repite músculo, se cambia de puesto.
 *  4. Si no hay nada del mismo puesto, el orden original (los de un mismo
 *     músculo siguen juntos, como se planearon: como mucho 2 seguidos).
 * Cada máquina es su propio puesto (no se "comparte" una prensa con un curl femoral).
 */
export interface StationInfo {
  station: string;
  group: string;
  compound: boolean;
}

const BENCH_RE = /bench|incline|decline|lying|skull|pullover|fly|flye|row|seated|kickback|concentration|preacher/i;

/** El puesto de un ejercicio (dónde y con qué se hace). */
export function stationOf(e: { id: string; name_en: string; equipment: string; muscle_group: string }): string {
  const n = e.name_en;
  if (e.muscle_group === 'cardio') return 'cardio:' + e.id;
  if (/cable|pulley|pulldown|lat pull|face pull|crossover/i.test(n)) return 'cable';
  if (/machine|leg press|leg curl|leg extension|smith|pec deck|butterfly|hack squat machine|calf raise machine/i.test(n)) return 'machine:' + e.id;
  if (e.equipment === 'barbell' || /barbell/i.test(n)) return /bench|incline|decline|lying|skull/i.test(n) ? 'barbell_bench' : 'barbell_rack';
  if (e.equipment === 'dumbbell' || /dumbbell/i.test(n)) return BENCH_RE.test(n) ? 'dumbbell_bench' : 'dumbbell_stand';
  if (e.equipment === 'bodyweight' || /push.?up|plank|crunch|sit.?up|bridge|leg raise|mountain|burpee|dip/i.test(n)) return /pull.?up|chin.?up|dip/i.test(n) ? 'bar:' + e.id : 'floor';
  return 'other:' + e.id;
}

/** Reordena sin romper las reglas de arriba. `rows` ya viene en el orden de entreno. */
export function orderByStation<T extends { exercise_id: string }>(rows: T[], info: (id: string) => StationInfo): T[] {
  if (rows.length < 3) return rows.slice();
  const rest = rows.slice();
  const out: T[] = [rest.shift()!];
  while (rest.length) {
    const last = info(out[out.length - 1].exercise_id);
    const compoundsLeft = rest.some((r) => info(r.exercise_id).compound);
    const ok = (r: T) => {
      const x = info(r.exercise_id);
      return x.compound || !compoundsLeft;
    };
    let k = rest.findIndex((r) => {
      const x = info(r.exercise_id);
      return x.station === last.station && x.group !== last.group && ok(r);
    });
    if (k < 0) {
      // Sin puesto compartido: el orden original (los ejercicios de un músculo juntos, como se planearon).
      k = 0;
    }
    out.push(rest.splice(k, 1)[0]);
  }
  return out;
}

/** Cuántas veces hay que cambiar de puesto (para medir y probar). */
export const stationMoves = <T extends { exercise_id: string }>(rows: T[], info: (id: string) => StationInfo) =>
  rows.reduce((a, r, i) => (i > 0 && info(r.exercise_id).station !== info(rows[i - 1].exercise_id).station ? a + 1 : a), 0);
