/**
 * Sesión de estiramientos (R-210, usuario 2026-11-28: "un nuevo tipo de
 * sesión que sea solo estiramientos, que puedas hacer en casa o sin
 * equipamiento").
 *
 * Estiramientos estáticos clásicos, sin material (texto propio, consejo
 * general, no médico: `source: 'own'`; la base wger no trae estiramientos).
 * Cada uno: grupo muscular de la app, uno o dos lados, y dos pasos cortos en
 * los 4 idiomas. Mantener sin rebotes, tensión suave, nunca dolor.
 *
 * `planStretches` elige y ordena para el tiempo elegido: primero los músculos
 * que entrenaste en los últimos 3 días, luego el resto de pies a cabeza para
 * que la sesión fluya (suelo → de pie). 5–15 min: 30 s por lado; 20 min: 45 s.
 * `stretchState` / `tickStretch` llevan la sesión (puro, se prueba en tests).
 */
export type Lang4 = 'en' | 'es' | 'nl' | 'fr';
type L4 = Record<Lang4, string>;

export interface Stretch {
  id: string;
  group: 'chest' | 'back' | 'shoulders' | 'arms' | 'core' | 'legs';
  /** 2 = izquierda y derecha (se avisa a mitad). */
  sides: 1 | 2;
  /** De pie, en el suelo… (para ordenar la sesión sin subir y bajar). */
  pose: 'stand' | 'floor';
  name: L4;
  steps: [L4, L4];
  source: 'own';
}

const S = (id: string, group: Stretch['group'], sides: 1 | 2, pose: Stretch['pose'], name: L4, a: L4, b: L4): Stretch => ({ id, group, sides, pose, name, steps: [a, b], source: 'own' });

export const STRETCHES: Stretch[] = [
  S('neck_side', 'shoulders', 2, 'stand',
    { en: 'Neck side stretch', es: 'Estiramiento lateral del cuello', nl: 'Nek zijwaarts rekken', fr: 'Étirement latéral du cou' },
    { en: 'Sit or stand tall and drop one ear towards your shoulder.', es: 'Siéntate o ponte recto y lleva una oreja hacia el hombro.', nl: 'Zit of sta rechtop en laat één oor naar je schouder zakken.', fr: 'Assis ou debout bien droit, penche une oreille vers l’épaule.' },
    { en: 'Keep the other shoulder low. Breathe slowly.', es: 'Mantén el otro hombro bajo. Respira despacio.', nl: 'Houd de andere schouder laag. Adem rustig.', fr: 'Garde l’autre épaule basse. Respire lentement.' }),
  S('shoulder_cross', 'shoulders', 2, 'stand',
    { en: 'Cross-body shoulder stretch', es: 'Hombro cruzado', nl: 'Schouder over de borst', fr: 'Épaule croisée' },
    { en: 'Bring one straight arm across your chest.', es: 'Cruza un brazo estirado por delante del pecho.', nl: 'Breng één gestrekte arm voor je borst langs.', fr: 'Passe un bras tendu devant la poitrine.' },
    { en: 'Hold it above the elbow with the other hand and pull gently.', es: 'Sujétalo por encima del codo con la otra mano y tira suave.', nl: 'Houd hem boven de elleboog vast met je andere hand en trek zacht.', fr: 'Tiens-le au-dessus du coude avec l’autre main et tire doucement.' }),
  S('triceps_overhead', 'arms', 2, 'stand',
    { en: 'Overhead triceps stretch', es: 'Tríceps por encima de la cabeza', nl: 'Triceps boven het hoofd', fr: 'Triceps au-dessus de la tête' },
    { en: 'Raise one arm, bend the elbow and reach down your back.', es: 'Sube un brazo, dobla el codo y lleva la mano a la espalda.', nl: 'Til één arm op, buig de elleboog en reik naar je rug.', fr: 'Lève un bras, plie le coude et descends la main dans le dos.' },
    { en: 'With the other hand, ease the elbow back.', es: 'Con la otra mano, empuja el codo suavemente hacia atrás.', nl: 'Duw de elleboog met je andere hand rustig naar achteren.', fr: 'Avec l’autre main, pousse doucement le coude vers l’arrière.' }),
  S('chest_doorway', 'chest', 1, 'stand',
    { en: 'Doorway chest stretch', es: 'Pecho en el marco de la puerta', nl: 'Borst in de deuropening', fr: 'Pectoraux dans l’encadrement de porte' },
    { en: 'Place your forearms on a door frame, elbows at shoulder height.', es: 'Apoya los antebrazos en el marco de una puerta, codos a la altura de los hombros.', nl: 'Zet je onderarmen tegen een deurpost, ellebogen op schouderhoogte.', fr: 'Pose les avant-bras sur un cadre de porte, coudes à hauteur d’épaules.' },
    { en: 'Step one foot forward until you feel your chest open.', es: 'Da un paso al frente hasta notar que se abre el pecho.', nl: 'Zet één voet naar voren tot je je borst voelt openen.', fr: 'Avance un pied jusqu’à sentir la poitrine s’ouvrir.' }),
  S('side_bend', 'core', 2, 'stand',
    { en: 'Standing side bend', es: 'Inclinación lateral de pie', nl: 'Zijwaarts buigen staand', fr: 'Inclinaison latérale debout' },
    { en: 'Stand with feet hip-width apart and raise one arm overhead.', es: 'De pie, pies a la anchura de la cadera, sube un brazo por encima de la cabeza.', nl: 'Sta met je voeten op heupbreedte en til één arm boven je hoofd.', fr: 'Debout, pieds écartés largeur de hanches, lève un bras au-dessus de la tête.' },
    { en: 'Lean to the other side, long through the waist.', es: 'Inclínate hacia el otro lado, alargando la cintura.', nl: 'Buig naar de andere kant en maak je taille lang.', fr: 'Penche-toi de l’autre côté en allongeant la taille.' }),
  S('quad_standing', 'legs', 2, 'stand',
    { en: 'Standing quad stretch', es: 'Cuádriceps de pie', nl: 'Bovenbeen staand', fr: 'Quadriceps debout' },
    { en: 'Stand tall, bend one knee and hold your ankle behind you.', es: 'De pie, dobla una rodilla y sujeta el tobillo por detrás.', nl: 'Sta rechtop, buig één knie en pak je enkel achter je vast.', fr: 'Debout, plie un genou et attrape la cheville derrière toi.' },
    { en: 'Knees together, hips forward. Hold a wall if needed.', es: 'Rodillas juntas, cadera hacia delante. Apóyate en una pared si hace falta.', nl: 'Knieën bij elkaar, heupen naar voren. Steun tegen een muur als het nodig is.', fr: 'Genoux serrés, hanches en avant. Tiens-toi à un mur si besoin.' }),
  S('calf_wall', 'legs', 2, 'stand',
    { en: 'Wall calf stretch', es: 'Gemelo en la pared', nl: 'Kuit tegen de muur', fr: 'Mollet contre le mur' },
    { en: 'Hands on a wall, step one leg back, heel down.', es: 'Manos en la pared, lleva una pierna atrás con el talón en el suelo.', nl: 'Handen tegen de muur, één been naar achteren, hiel op de grond.', fr: 'Mains au mur, recule une jambe, talon au sol.' },
    { en: 'Bend the front knee until you feel the back calf.', es: 'Dobla la rodilla de delante hasta notar el gemelo de atrás.', nl: 'Buig de voorste knie tot je de achterste kuit voelt.', fr: 'Plie le genou avant jusqu’à sentir le mollet arrière.' }),
  S('hip_flexor_lunge', 'legs', 2, 'floor',
    { en: 'Kneeling hip flexor stretch', es: 'Flexor de cadera de rodillas', nl: 'Heupbuiger geknield', fr: 'Fléchisseur de hanche à genoux' },
    { en: 'Kneel on one knee, the other foot flat in front.', es: 'Apoya una rodilla en el suelo y el otro pie delante.', nl: 'Kniel op één knie, de andere voet plat voor je.', fr: 'Un genou au sol, l’autre pied à plat devant.' },
    { en: 'Squeeze your glute and shift your hips forward.', es: 'Aprieta el glúteo y lleva la cadera hacia delante.', nl: 'Span je bil aan en schuif je heupen naar voren.', fr: 'Serre le fessier et avance les hanches.' }),
  S('hamstring_seated', 'legs', 2, 'floor',
    { en: 'Seated hamstring stretch', es: 'Isquiotibiales sentado', nl: 'Hamstrings zittend', fr: 'Ischio-jambiers assis' },
    { en: 'Sit with one leg straight and the other foot against your thigh.', es: 'Sentado, una pierna estirada y la planta del otro pie contra el muslo.', nl: 'Zit met één been gestrekt en de andere voet tegen je dij.', fr: 'Assis, une jambe tendue, l’autre pied contre la cuisse.' },
    { en: 'Fold forward from the hips with a long back.', es: 'Inclínate hacia delante desde la cadera con la espalda larga.', nl: 'Buig vanuit je heupen naar voren met een lange rug.', fr: 'Penche-toi depuis les hanches, dos long.' }),
  S('figure_four', 'legs', 2, 'floor',
    { en: 'Figure-four glute stretch', es: 'Glúteo en figura de cuatro', nl: 'Bil in vier-houding', fr: 'Fessier en figure quatre' },
    { en: 'Lie on your back and cross one ankle over the other knee.', es: 'Tumbado boca arriba, cruza un tobillo sobre la otra rodilla.', nl: 'Lig op je rug en leg één enkel over de andere knie.', fr: 'Allongé sur le dos, croise une cheville sur l’autre genou.' },
    { en: 'Pull the lower leg towards your chest.', es: 'Lleva la pierna de abajo hacia el pecho.', nl: 'Trek het onderste been naar je borst.', fr: 'Ramène la jambe du dessous vers la poitrine.' }),
  S('butterfly', 'legs', 1, 'floor',
    { en: 'Butterfly stretch', es: 'Mariposa', nl: 'Vlinder', fr: 'Papillon' },
    { en: 'Sit and bring the soles of your feet together.', es: 'Sentado, junta las plantas de los pies.', nl: 'Zit en breng je voetzolen tegen elkaar.', fr: 'Assis, joins les plantes des pieds.' },
    { en: 'Let your knees drop; sit tall without pushing them.', es: 'Deja caer las rodillas; espalda recta, sin empujarlas.', nl: 'Laat je knieën zakken; zit rechtop zonder ze te duwen.', fr: 'Laisse tomber les genoux ; dos droit, sans les pousser.' }),
  S('cat_cow', 'back', 1, 'floor',
    { en: 'Cat–cow', es: 'Gato–vaca', nl: 'Kat–koe', fr: 'Chat–vache' },
    { en: 'On hands and knees, round your back up slowly.', es: 'A cuatro patas, redondea la espalda hacia arriba despacio.', nl: 'Op handen en knieën, maak je rug langzaam bol.', fr: 'À quatre pattes, arrondis lentement le dos.' },
    { en: 'Then let it sink and look forward. Keep moving with your breath.', es: 'Después déjala caer y mira al frente. Sigue al ritmo de la respiración.', nl: 'Laat hem dan zakken en kijk vooruit. Beweeg mee met je adem.', fr: 'Puis laisse-le descendre et regarde devant. Suis ta respiration.' }),
  S('child_pose', 'back', 1, 'floor',
    { en: 'Child’s pose', es: 'Postura del niño', nl: 'Kindhouding', fr: 'Posture de l’enfant' },
    { en: 'Kneel, sit back on your heels and walk your hands forward.', es: 'De rodillas, siéntate sobre los talones y lleva las manos al frente.', nl: 'Kniel, zak naar je hielen en loop met je handen naar voren.', fr: 'À genoux, assieds-toi sur les talons et avance les mains.' },
    { en: 'Rest your forehead down and breathe into your back.', es: 'Apoya la frente y respira hacia la espalda.', nl: 'Leg je voorhoofd neer en adem naar je rug.', fr: 'Pose le front et respire dans le dos.' }),
  S('cobra', 'core', 1, 'floor',
    { en: 'Cobra stretch', es: 'Cobra', nl: 'Cobra', fr: 'Cobra' },
    { en: 'Lie face down, hands under your shoulders.', es: 'Tumbado boca abajo, manos bajo los hombros.', nl: 'Lig op je buik, handen onder je schouders.', fr: 'Allongé sur le ventre, mains sous les épaules.' },
    { en: 'Press up gently, hips on the floor, shoulders low.', es: 'Empuja suave hacia arriba, cadera en el suelo, hombros bajos.', nl: 'Duw jezelf zacht omhoog, heupen op de grond, schouders laag.', fr: 'Pousse doucement vers le haut, hanches au sol, épaules basses.' }),
  S('spinal_twist', 'back', 2, 'floor',
    { en: 'Lying spinal twist', es: 'Torsión tumbado', nl: 'Liggende draai', fr: 'Torsion allongée' },
    { en: 'Lie on your back and drop both bent knees to one side.', es: 'Boca arriba, deja caer las dos rodillas dobladas hacia un lado.', nl: 'Lig op je rug en laat beide gebogen knieën naar één kant zakken.', fr: 'Sur le dos, laisse tomber les deux genoux pliés d’un côté.' },
    { en: 'Arms wide, look the other way, shoulders down.', es: 'Brazos abiertos, mira hacia el otro lado, hombros en el suelo.', nl: 'Armen wijd, kijk naar de andere kant, schouders op de grond.', fr: 'Bras écartés, regarde de l’autre côté, épaules au sol.' }),
  S('upper_back_hug', 'back', 1, 'stand',
    { en: 'Upper-back stretch', es: 'Parte alta de la espalda', nl: 'Bovenrug rekken', fr: 'Haut du dos' },
    { en: 'Clasp your hands in front and push them away.', es: 'Entrelaza las manos delante y empújalas hacia fuera.', nl: 'Vouw je handen voor je en duw ze van je af.', fr: 'Croise les mains devant toi et pousse-les loin.' },
    { en: 'Round your upper back and let your head drop.', es: 'Redondea la parte alta de la espalda y deja caer la cabeza.', nl: 'Maak je bovenrug rond en laat je hoofd zakken.', fr: 'Arrondis le haut du dos et laisse tomber la tête.' }),
];

export const STRETCH_BY_ID = new Map(STRETCHES.map((s) => [s.id, s]));
export const STRETCH_DURATIONS = [5, 10, 15, 20] as const;
/** Pausa entre estiramientos para colocarse (s). */
export const TRANSITION = 5;
/** Prefijo de los ejercicios de estiramiento guardados en el historial. */
export const STRETCH_PREFIX = 'stretch:';

export const holdFor = (minutes: number) => (minutes >= 20 ? 45 : 30);
export const stretchSeconds = (s: Stretch, hold: number) => s.sides * hold;

/** Orden de pies a cabeza por postura: de pie primero, luego suelo (sin subir y bajar). */
const FLOW: Stretch['pose'][] = ['stand', 'floor'];

export interface StretchPlanRow {
  id: string;
  hold: number;
  sides: 1 | 2;
}

/**
 * Los estiramientos para `minutes`: primero los grupos entrenados hace poco
 * (`recentGroups`, más reciente primero), después el resto; ordenados de pie → suelo.
 */
export function planStretches(minutes: number, recentGroups: string[] = []): StretchPlanRow[] {
  const hold = holdFor(minutes);
  const budget = minutes * 60;
  const rank = (s: Stretch) => {
    const i = recentGroups.indexOf(s.group);
    return i < 0 ? 100 : i;
  };
  const byPriority = STRETCHES.map((s, i) => ({ s, i })).sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i).map((x) => x.s);
  const picked: Stretch[] = [];
  let used = 0;
  for (const s of byPriority) {
    const cost = stretchSeconds(s, hold) + TRANSITION;
    if (used + cost > budget) continue;
    picked.push(s);
    used += cost;
  }
  picked.sort((a, b) => FLOW.indexOf(a.pose) - FLOW.indexOf(b.pose) || STRETCHES.indexOf(a) - STRETCHES.indexOf(b));
  return picked.map((s) => ({ id: s.id, hold, sides: s.sides }));
}

export const planSeconds = (rows: StretchPlanRow[]) => rows.reduce((a, r) => a + r.sides * r.hold + TRANSITION, 0);

// ---------- la sesión (puro) ----------

export interface StretchState {
  rows: StretchPlanRow[];
  /** Índice del estiramiento actual. */
  i: number;
  /** Lado actual (0 o 1). */
  side: 0 | 1;
  /** 'get' = colocándose (TRANSITION s); 'hold' = manteniendo. */
  phase: 'get' | 'hold';
  /** Segundos que quedan de la fase. */
  left: number;
  paused: boolean;
  started: number;
  /** Segundos realmente estirados. */
  held: number;
  done: string[];
  finished: boolean;
}

export function startStretch(rows: StretchPlanRow[], now: number): StretchState {
  return { rows, i: 0, side: 0, phase: 'get', left: TRANSITION, paused: false, started: now, held: 0, done: [], finished: rows.length === 0 };
}

/** Un segundo más. Devuelve el estado nuevo y el aviso que toca ('switch', 'next', 'done' o null). */
export function tickStretch(s: StretchState): { s: StretchState; cue: 'go' | 'switch' | 'next' | 'done' | null } {
  if (s.finished || s.paused) return { s, cue: null };
  const r = s.rows[s.i];
  const held = s.phase === 'hold' ? s.held + 1 : s.held;
  if (s.left > 1) return { s: { ...s, left: s.left - 1, held }, cue: null };
  if (s.phase === 'get') return { s: { ...s, phase: 'hold', left: r.hold, held }, cue: 'go' };
  if (r.sides === 2 && s.side === 0) return { s: { ...s, side: 1, left: r.hold, held }, cue: 'switch' };
  return nextStretch({ ...s, held }, true);
}

/** Al siguiente (hecho = se mantuvo hasta el final; Saltar = no cuenta como hecho). */
export function nextStretch(s: StretchState, completed = false): { s: StretchState; cue: 'next' | 'done' } {
  const done = completed ? [...s.done, s.rows[s.i].id] : s.done;
  if (s.i + 1 >= s.rows.length) return { s: { ...s, done, finished: true, left: 0 }, cue: 'done' };
  return { s: { ...s, done, i: s.i + 1, side: 0, phase: 'get', left: TRANSITION }, cue: 'next' };
}

export const togglePause = (s: StretchState): StretchState => ({ ...s, paused: !s.paused });

/** Lo guardado en el historial: un "ejercicio" por estiramiento hecho, en minutos. */
export function stretchLog(s: StretchState): { exercise_id: string; sets: { reps: number; weight_kg: number; duration_min: number }[] }[] {
  return s.done.map((id) => {
    const r = s.rows.find((x) => x.id === id)!;
    return { exercise_id: STRETCH_PREFIX + id, sets: [{ reps: 0, weight_kg: 0, duration_min: Math.round(((r.hold * r.sides) / 60) * 10) / 10 }] };
  });
}

export function stretchName(id: string, lang: string): string | null {
  const s = STRETCH_BY_ID.get(id.startsWith(STRETCH_PREFIX) ? id.slice(STRETCH_PREFIX.length) : id);
  return s ? s.name[(['en', 'es', 'nl', 'fr'].includes(lang) ? lang : 'en') as Lang4] : null;
}
