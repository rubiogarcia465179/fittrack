#!/usr/bin/env node
/** FitTrack — QA (Fase 5): integridad de datos + lógica + i18n + typecheck.
 *
 *  Salidas: 0 fallos. Secciones:
 *   1. data       — all.json (campos, enums) + imágenes en data/ y app/assets/
 *                   + copia sincronizada + mapa de assets.
 *   2. i18n       — 4 bundles (nl/es/en/fr), mismo nº de claves, valores
 *                   no vacíos; espejo app/ idéntico a i18n/.
 *   3. logic      — vectores sobre la lógica de la app (gym, workout, records,
 *                   progression, session-save, energy), transpilada.
 *   4. store      — copia de seguridad: ida y vuelta, migración, rechazos.
 *   5. typecheck  — tsc --noEmit en app/ (0 errores).
 *  La web ES la app (web/ compila app/ con expo export; R-131).
 *
 *  Uso:  node tests/run.js
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
let failures = 0;
let checks = 0;

function ok(cond, msg) {
  checks += 1;
  if (cond) {
    console.log('  ok  ' + msg);
  } else {
    failures += 1;
    console.error('FAIL  ' + msg);
  }
}
function eq(a, b, msg) {
  ok(
    JSON.stringify(a) === JSON.stringify(b),
    msg + (JSON.stringify(a) === JSON.stringify(b) ? '' : ` — esperado ${JSON.stringify(b)}, recibido ${JSON.stringify(a)}`),
  );
}
function section(t) {
  console.log('\n== ' + t + ' ==');
}

// ------------------------------------------------------------------ carga
const ALL = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/exercises/all.json'), 'utf8'));
const groups = new Set(ALL.groups);
const equipment = new Set(ALL.equipment);
const levels = new Set(ALL.levels);
const IMG = path.join(ROOT, 'data/images');
const APP_IMG = path.join(ROOT, 'app/assets/exercises');
const APP_MAP = fs.readFileSync(path.join(ROOT, 'app/src/images.ts'), 'utf8');
const APP_DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/src/data/exercises.json'), 'utf8'));

// ------------------------------------------------- 1. integridad de datos
section('data — base de ejercicios');
const EXPECTED_COUNT = ALL.count;
eq(ALL.count, ALL.exercises.length, 'count declarado == nº real');
ok(ALL.count >= 200, ALL.count + ' ejercicios (>=200, dataset real wger)');
eq(ALL.source, 'real', 'source=real');

const ids = ALL.exercises.map((e) => e.id);
ok(new Set(ids).size === ids.length, 'ids únicos (' + ids.length + ')');
const badIds = ids.filter((i) => !/^[a-z0-9_]+$/.test(i));
eq(badIds, [], 'ids en slug válido');

let missingFields = [];
let badEnum = [];
for (const e of ALL.exercises) {
  for (const f of ['id', 'name_en', 'name_nl', 'muscle_group', 'equipment', 'level', 'aliases', 'instructions', 'image', 'source']) {
    if (e[f] === undefined) missingFields.push(e.id + ':' + f);
  }
  // strings: no vacíos; arrays: aliases puede estar vacío, instructions no.
  for (const f of ['id', 'name_en', 'name_nl', 'muscle_group', 'equipment', 'level', 'image', 'source']) {
    if (typeof e[f] !== 'string' || !e[f].trim()) missingFields.push(e.id + ':' + f);
  }
  if (!Array.isArray(e.aliases)) missingFields.push(e.id + ':aliases');
  if (!Array.isArray(e.instructions) || e.instructions.length === 0 || !e.instructions.every((s) => typeof s === 'string' && s.trim())) {
    missingFields.push(e.id + ':instructions');
  }
  if (!groups.has(e.muscle_group)) badEnum.push(e.id + ':muscle_group=' + e.muscle_group);
  if (!equipment.has(e.equipment)) badEnum.push(e.id + ':equipment=' + e.equipment);
  if (!levels.has(e.level)) badEnum.push(e.id + ':level=' + e.level);
}
eq(missingFields, [], 'todos los campos presentes y no vacíos');
eq(badEnum, [], 'enums (grupo/equipo/nivel/instrucciones) válidos');

const byId = new Map(ALL.exercises.map((e) => [e.id, e]));
let wrongImage = [];
let missingFiles = [];
for (const e of ALL.exercises) {
  const expect = '/images/exercises/' + e.id + '.png';
  if (e.image !== expect) wrongImage.push(e.id);
  for (const dir of [IMG, APP_IMG]) {
    if (!fs.existsSync(path.join(dir, e.id + '.png'))) missingFiles.push(path.relative(ROOT, dir) + '/' + e.id + '.png');
  }
}
eq(wrongImage, [], 'rutas de imagen consistentes (/images/exercises/<id>.png)');
eq(missingFiles, [], EXPECTED_COUNT + ' PNG en data/ y app/assets/');
eq(fs.readdirSync(IMG).filter((f) => f.endsWith('.png')).length, EXPECTED_COUNT, 'solo ' + EXPECTED_COUNT + ' PNG en data/images');

eq(APP_DATA, ALL, 'app/src/data/exercises.json sincronizado con all.json');

const mapIds = [...APP_MAP.matchAll(/'([a-z0-9_]+)':\s*require\('\.\.\/assets\/exercises\/([a-z0-9_]+)\.png'\)/g)].map((m) => m[1]);
eq(mapIds.length, EXPECTED_COUNT, 'mapa de assets: ' + EXPECTED_COUNT + ' requires');
eq(new Set(mapIds).size, EXPECTED_COUNT, 'mapa de assets: sin duplicados');
eq(ids.slice().sort().join(','), mapIds.slice().sort().join(','), 'mapa de assets cubre los ' + EXPECTED_COUNT + ' ids');

// ------------------------------------------------------------------ i18n
section('i18n — 4 bundles, paridad de claves');
const LANGS = ['nl', 'es', 'en', 'fr'];
const bundles = {};
for (const l of LANGS) {
  const p = path.join(ROOT, 'i18n', l + '.json');
  ok(fs.existsSync(p), 'bundle ' + l + '.json existe');
  bundles[l] = JSON.parse(fs.readFileSync(p, 'utf8'));
}
const enKeys = Object.keys(bundles.en).sort();
ok(enKeys.length >= 60, 'en.json tiene ' + enKeys.length + ' claves (>=60)');
for (const l of LANGS) {
  eq(Object.keys(bundles[l]).sort(), enKeys, 'bundle ' + l + ': mismas claves que en');
  const empty = Object.entries(bundles[l]).filter(([, v]) => typeof v !== 'string' || !v.trim());
  eq(empty.map(([k]) => k), [], 'bundle ' + l + ': sin valores vacíos');
}
for (const l of LANGS) {
  const appCopy = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/src/i18n-data', l + '.json'), 'utf8'));
  eq(appCopy, bundles[l], 'app/src/i18n-data/' + l + '.json == i18n/' + l + '.json');
}

// ------------------------------------------- "cómo se hace" por idioma
section('howto — pasos en los 4 idiomas');
for (const l of LANGS) {
  const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/exercises/howto', l + '.json'), 'utf8'));
  const bad = ids.filter((id) => !Array.isArray(src[id]) || src[id].length < 2 || !src[id].every((s) => typeof s === 'string' && s.trim()));
  eq(bad, [], 'howto/' + l + '.json: ' + EXPECTED_COUNT + ' ejercicios con ≥2 pasos');
  eq(Object.keys(src).filter((id) => !byId.has(id)), [], 'howto/' + l + '.json: sin ids desconocidos');
  for (const mirror of ['app/src/data/howto']) {
    const copy = JSON.parse(fs.readFileSync(path.join(ROOT, mirror, l + '.json'), 'utf8'));
    eq(copy, Object.fromEntries(ids.map((id) => [id, src[id]])), mirror + '/' + l + '.json sincronizado (node scripts/sync_howto.js)');
  }
}

// ------------------------------------------------------- lógica (app, TS transpilado)
async function main() {
section('logic — vectores sobre app/src/lib/gym.ts');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fittrack-test-'));

// transpila el puerto TS de la app (misma entrada → salida comparable)
const ts = require(path.join(ROOT, 'app/node_modules/typescript'));
const gymTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/gym.ts'), 'utf8');
const out = ts.transpileModule(gymTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } });
fs.writeFileSync(path.join(tmp, 'gym_app.mjs'), out.outputText);

const app = await import(path.join(tmp, 'gym_app.mjs'));
// La web ES la app (R-131): los vectores corren sobre el mismo módulo.
const web = app;

// workout.ts (app): clasificación peso corporal / carga — nunca 0 kg en un
// ejercicio con barra aunque wger lo marque "other" (back_squat: "Dip under the bar").
// plates.ts (R-163/R-171): discos, mancuernas y pesos estándar.
const plTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/plates.ts'), 'utf8');
fs.writeFileSync(path.join(tmp, 'plates_app.mjs'), ts.transpileModule(plTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText);
const pl = await import(path.join(tmp, 'plates_app.mjs'));
const wTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/workout.ts'), 'utf8');
const wOut = ts.transpileModule(wTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } });
fs.writeFileSync(path.join(tmp, 'workout_app.mjs'), wOut.outputText.replace(/from '\.\/gym'/g, "from './gym_app.mjs'").replace(/from '\.\/plates'/g, "from './plates_app.mjs'"));
const wlib = await import(path.join(tmp, 'workout_app.mjs'));
// rest.ts (R-208): descanso que se adapta; lo usa webSession.ts.
const restTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/rest.ts'), 'utf8');
fs.writeFileSync(path.join(tmp, 'rest_app.mjs'), ts.transpileModule(restTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from '\.\/workout'/g, "from './workout_app.mjs'"));
const restLib = await import(path.join(tmp, 'rest_app.mjs'));
eq(wlib.isBodyweightExercise(byId.get('back_squat')), false, 'back_squat (wger "other") = con carga, no peso corporal');
eq(wlib.isBodyweightExercise(byId.get('crunches')), true, 'crunches = peso corporal (el nombre manda)');
eq(wlib.isBodyweightExercise(byId.get('crunches_with_cable')), false, 'crunches_with_cable = con carga (polea)');
eq(['scissors', 'hindu_squats', 'flutter_kicks', 'pistol_squat'].map((id) => wlib.isBodyweightExercise(byId.get(id))), [true, true, true, true], 'tijeras, sentadillas hindúes, patadas y pistol = peso corporal (sin kg, R-191)');
eq(wlib.movementKey(byId.get('leg_curls_laying')) === wlib.movementKey(byId.get('leg_curls_sitting')), true, 'movementKey: "Leg Curls (laying)" ≈ "Leg Curls (sitting)"');
// R-119: catálogo sin duplicados y fusión trazable.
{
  const merged = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/exercises/merged-ids.json'), 'utf8'));
  eq(Object.keys(merged).every((g) => !byId.has(g) && byId.has(merged[g])), true, 'merged-ids: cada id fusionado ya no existe y apunta a uno que sí');
  for (const k of ['name_en', 'name_nl', 'name_es', 'name_fr', 'display_en', 'display_nl']) {
    const names = [...byId.values()].map((e) => (e[k] || '').toLowerCase().trim());
    eq(new Set(names).size, names.length, `catálogo sin nombres repetidos (${k})`);
  }
  // R-143: nombres de pantalla EN/NL naturales: sin comas ni paréntesis, mayúscula solo al principio.
  const bad = [...byId.values()].filter((e) => /[,()]/.test(e.display_en + e.display_nl) || !e.display_en || !e.display_nl);
  eq(bad.map((e) => e.id), [], 'nombres de pantalla EN/NL sin comas ni paréntesis y sin huecos');
  const titleCase = [...byId.values()].filter((e) => e.display_en.split(' ').length > 2 && e.display_en.split(' ').slice(1).every((w) => /^[A-Z]/.test(w)));
  eq(titleCase.map((e) => e.id), [], 'nombres EN en formato frase (no "Title Case")');
}
{
  const allEx = [...byId.values()];
  const plan = wlib.generateWorkout({ groups: ['back'], equipment_mode: 'full_gym', experience: 'intermediate', intensity: 'moderate', exercises: allEx });
  const keys = plan.exercises.map((x) => wlib.movementKey(byId.get(x.exercise_id)));
  eq(new Set(keys).size, keys.length, 'generateWorkout: sin dos ejercicios casi iguales en la sesión');
  // Con marcas, los pesos se pueden cargar de verdad (múltiplos de 2,5 kg; nunca "37,1").
  const bm = plan.exercises.filter((x) => !wlib.isBodyweightExercise(byId.get(x.exercise_id))).map((x) => ({ exercise_id: x.exercise_id, estimated_1rm: 57 }));
  const plan2 = wlib.generateWorkout({ groups: ['back'], equipment_mode: 'full_gym', experience: 'intermediate', intensity: 'moderate', exercises: allEx, benchmarks: bm });
  const ws = plan2.exercises.map((x) => x.recommended_weight_kg).filter((w) => w > 0);
  const std = plan2.exercises.filter((x) => x.recommended_weight_kg > 0).every((x) => { const e = byId.get(x.exercise_id); return pl.snapWeight(e.equipment, x.recommended_weight_kg, e.name_en) === x.recommended_weight_kg; });
  eq(ws.length > 0 && std, true, 'generateWorkout: pesos desde marcas = pesos estándar (discos de 2,5 / mancuernas reales)');
}
// R-184: variedad. Sin semilla, determinista; con semilla, cambia entre sesiones,
// lo de las últimas sesiones cede el sitio y el primero de cada grupo es un multiarticular.
{
  const allEx = [...byId.values()];
  const base = { groups: ['chest', 'shoulders', 'arms'], equipment_mode: 'full_gym', experience: 'intermediate', intensity: 'moderate', exercises: allEx };
  const ids = (p) => p.exercises.map((x) => x.exercise_id).join(',');
  eq(ids(wlib.generateWorkout(base)), ids(wlib.generateWorkout(base)), 'R-184: sin semilla, mismo entreno (tests estables)');
  eq(ids(wlib.generateWorkout({ ...base, seed: 7 })), ids(wlib.generateWorkout({ ...base, seed: 7 })), 'R-184: misma semilla → mismo entreno (reproducible)');
  const mixes = new Set();
  const used = new Set();
  for (let i = 0; i < 10; i++) {
    const p = wlib.generateWorkout({ ...base, seed: i });
    mixes.add(ids(p));
    p.exercises.forEach((x) => used.add(x.exercise_id));
  }
  ok(mixes.size >= 6, `R-184: 10 sesiones → ${mixes.size} mezclas distintas (≥ 6)`);
  ok(used.size >= 12, `R-184: 10 sesiones usan ${used.size} ejercicios distintos (≥ 12)`);
  const first = wlib.generateWorkout({ ...base, seed: 3 });
  const avoid = first.exercises.map((x) => x.exercise_id);
  const next = wlib.generateWorkout({ ...base, seed: 4, avoid_ids: avoid });
  const repeated = next.exercises.filter((x) => avoid.includes(x.exercise_id)).length;
  ok(repeated <= 1, `R-184: tras una sesión, repite ${repeated} ejercicio(s) (≤ 1)`);
  let compoundFirst = true;
  for (let i = 0; i < 10; i++) {
    const p = wlib.generateWorkout({ ...base, groups: ['chest', 'back', 'legs'], seed: 100 + i });
    for (const g of ['chest', 'back', 'legs']) {
      const f = p.exercises.find((x) => byId.get(x.exercise_id).muscle_group === g);
      if (f && !wlib.COMPOUND_RE.test(byId.get(f.exercise_id).name_en)) compoundFirst = false;
    }
  }
  eq(compoundFirst, true, 'R-184: con variedad, el primero de pecho/espalda/piernas es multiarticular');
  // "Cambiar": la recomendada + al menos 3 opciones más del mismo grupo.
  const alts = wlib.suggestAlternatives(byId.get('bench_press'), allEx, { mode: 'full_gym', limit: 12 });
  ok(alts.length >= 4 && alts.every((e) => e.muscle_group === 'chest'), `R-184: "Cambiar" ofrece ${alts.length} opciones del mismo grupo (≥ 4)`);
  // Jobs (Fase 27): alternativas del mismo tipo y sin variantes raras al abrir un grupo.
  const pressAlts = wlib.suggestAlternatives(byId.get('bench_press'), allEx, { mode: 'full_gym', limit: 4 });
  eq(pressAlts.every((e) => wlib.COMPOUND_RE.test(e.name_en)), true, 'Jobs: las 4 primeras alternativas a la banca son multiarticulares (no aperturas)');
  let plainFirst = true;
  for (let i = 0; i < 20; i++) {
    const p = wlib.generateWorkout({ ...base, groups: ['chest', 'back', 'legs'], seed: 200 + i });
    for (const g of ['chest', 'back', 'legs']) {
      const f = p.exercises.find((x) => byId.get(x.exercise_id).muscle_group === g);
      if (f && wlib.VARIANT_RE.test(byId.get(f.exercise_id).name_en)) plainFirst = false;
    }
  }
  eq(plainFirst, true, 'Jobs: ningún grupo abre con una variante de especialista (agarre invertido, declive, Smith…)');
  const curlAlts = wlib.suggestAlternatives(byId.get('hammercurls'), allEx, { mode: 'full_gym', limit: 4 });
  eq(curlAlts.every((e) => /curl/i.test(e.name_en)), true, 'R-188: las alternativas a un curl martillo son curls (no "Axe Hold")');
  eq(wlib.COMPOUND_RE.test('Butterfly Narrow Grip'), false, 'R-188: "Narrow" no es un remo (aperturas ≠ multiarticular)');
  const flyAlts = wlib.suggestAlternatives(byId.get('butterfly_narrow_grip'), allEx, { mode: 'full_gym', limit: 3 });
  eq(flyAlts.every((e) => /fly|flye/i.test(e.name_en)), true, 'R-188: las alternativas a una apertura son aperturas');
  // R-185: ¿sirve? mismo grupo / otro grupo / otro material.
  eq(wlib.exerciseFit(byId.get('bench_press'), byId.get('push_ups'), 'full_gym'), 'same', 'R-185: flexiones por banca = sirve');
  eq(wlib.exerciseFit(byId.get('bench_press'), byId.get('back_squat'), 'full_gym'), 'other', 'R-185: sentadilla por banca = otro grupo');
  eq(wlib.exerciseFit(byId.get('push_ups'), byId.get('bench_press'), 'bodyweight'), 'gear', 'R-185: banca sin material = necesita material');
}
// R-150: web sin historial — el press de banca da nivel y pesos para toda la sesión.
{
  const bTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/benchEstimate.ts'), 'utf8');
  const bOut = ts.transpileModule(bTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } });
  fs.writeFileSync(path.join(tmp, 'bench_app.mjs'), bOut.outputText);
  const be = await import(path.join(tmp, 'bench_app.mjs'));
  const allEx = [...byId.values()];
  eq([20, 60, 100].map((kg) => be.levelFromBench(be.benchOneRm(kg))), ['beginner', 'intermediate', 'advanced'], 'banca 20/60/100 kg × 8 → principiante/intermedio/avanzado');
  const bm = be.benchmarksFromBench(60, allEx, wlib.isBodyweightExercise);
  eq(bm.some((b) => b.exercise_id === 'push_ups' || b.exercise_id === 'crunches'), false, 'benchmarksFromBench: nada para ejercicios de peso corporal');
  const one = (id) => bm.find((b) => b.exercise_id === id)?.estimated_1rm || 0;
  eq(one('bench_press') > 0 && one('back_squat') > one('bench_press') && one('lateral_raises') < one('bench_press') / 5, true, 'cocientes: sentadilla > banca > elevaciones laterales');
  for (const goal of ['strength', 'build_muscle', 'endurance']) {
    const plan = wlib.generateWorkout({ groups: ['chest', 'shoulders', 'arms'], equipment_mode: 'full_gym', experience: 'intermediate', intensity: 'moderate', goal, exercises: allEx, benchmarks: bm });
    const loaded = plan.exercises.filter((x) => !wlib.isBodyweightExercise(byId.get(x.exercise_id)));
    eq(loaded.length > 0 && loaded.every((x) => x.recommended_weight_kg > 0), true, `web con banca (${goal}): peso recomendado en cada ejercicio con carga`);
  }
  const heavy = wlib.generateWorkout({ groups: ['chest'], equipment_mode: 'full_gym', experience: 'intermediate', intensity: 'moderate', goal: 'strength', exercises: allEx, benchmarks: [{ exercise_id: 'bench_press', estimated_1rm: 76 }], prefer: { bench_press: 99 } });
  const light = wlib.generateWorkout({ groups: ['chest'], equipment_mode: 'full_gym', experience: 'intermediate', intensity: 'moderate', goal: 'endurance', exercises: allEx, benchmarks: [{ exercise_id: 'bench_press', estimated_1rm: 76 }], prefer: { bench_press: 99 } });
  const w = (pl) => pl.exercises.find((x) => x.exercise_id === 'bench_press').recommended_weight_kg;
  eq(w(heavy) > w(light), true, `objetivo manda: fuerza (${w(heavy)} kg) > resistencia (${w(light)} kg)`);
  eq([be.setsForLevel(3, 'beginner'), be.setsForLevel(3, 'advanced'), be.setsForLevel(2, 'beginner')], [2, 4, 2], 'series por nivel (mín. 2)');
}
// R-153: la sesión de la web cabe en el tiempo elegido (máximo) y no se queda corta.
{
  const fTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/webFit.ts'), 'utf8');
  const fOut = ts.transpileModule(fTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } });
  fs.writeFileSync(path.join(tmp, 'fit_app.mjs'), fOut.outputText.replace(/from '\.\/rest'/g, "from './rest_app.mjs'"));
  const fit = await import(path.join(tmp, 'fit_app.mjs'));
  const allEx = [...byId.values()];
  const groupOf = (id) => byId.get(id)?.muscle_group || '';
  const bad = [];
  const groupsSets = { push: ['chest', 'shoulders', 'arms'], legs: ['legs', 'core'], full: ['legs', 'chest', 'back', 'shoulders', 'core'] };
  for (const [fname, groups] of Object.entries(groupsSets)) for (const goal of ['strength', 'build_muscle', 'lose_fat', 'endurance']) for (const T of [30, 45, 60, 90, 120]) {
    const gen = (ex) => wlib.generateWorkout({ groups, equipment_mode: 'full_gym', experience: 'intermediate', intensity: 'moderate', goal, exercises: allEx, exclude_ids: ex });
    const base = wlib.GOAL_SCHEME[goal].sets;
    const rows = fit.fitToDuration(gen([]).exercises.map((x) => ({ ...x, sets: base })), T, {
      isCardio: () => false, cardioMin: 15, baseSets: base, groupOf,
      more: (taken) => {
        const keys = new Set(taken.map((id) => wlib.movementKey(byId.get(id))));
        const c = gen(taken).exercises.filter((x) => !keys.has(wlib.movementKey(byId.get(x.exercise_id))));
        const n = (g) => taken.filter((id) => groupOf(id) === g).length;
        return c.sort((a, b) => n(groupOf(a.exercise_id)) - n(groupOf(b.exercise_id)))[0] ?? null;
      },
    });
    const m = fit.planMinutes(rows, () => false, 15);
    if (m > T || m < T - 10) bad.push(`${fname}/${goal}/${T}: ${m.toFixed(1)} min, ${rows.length} ej.`);
  }
  eq(bad, [], 'webFit: 3 enfoques × 4 objetivos × 30/45/60/90/120 min → entre T−10 y T minutos');
}
// Contador de la sesión en la app (iPhone/Android): ejercicio actual, n de m y descanso.
{
  const fTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/sessionFocus.ts'), 'utf8');
  fs.writeFileSync(path.join(tmp, 'focus_app.mjs'), ts.transpileModule(fTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText);
  const f = await import(path.join(tmp, 'focus_app.mjs'));
  const S = (...done) => ({ sets: done.map((d) => ({ done: d })) });
  const d = [S(true, true), S(false, false), S(true), S(false)];
  eq([f.nextPendingIndex(d, 0), f.nextPendingIndex(d, 1), f.nextPendingIndex(d, 3)], [1, 3, 1], 'sesión app: siguiente = próximo ejercicio con series pendientes (vuelve a los saltados)');
  eq(f.nextPendingIndex([S(true), S(true)], 0), -1, 'sesión app: todo hecho → no hay siguiente');
  eq([f.otherPending(d, 1), f.otherPending([S(true), S(false)], 1)], [true, false], 'sesión app: Finalizar cuando no queda nada más (aunque no sea el último)');
  eq([f.positionOf(d, 1), f.positionOf([S(true, false, false)], 0)], [{ ex: 2, exTotal: 4, set: 1, setTotal: 2 }, { ex: 1, exTotal: 1, set: 2, setTotal: 3 }], 'sesión app: "Ejercicio n de m · Serie n de m"');
  eq([f.restSecondsLeft(90900, 0, 90), f.restSecondsLeft(90000, 30000, 90), f.restSecondsLeft(null, 0, 90), f.restSecondsLeft(1000, 2000, 90)], [90, 60, 0, 0], 'sesión app: descanso nunca por encima del total');
  eq(f.moveItem([{ id: 'a', ...S(true) }, { id: 'b', ...S(false) }, { id: 'c', ...S(false) }], 2, 1).map((x) => x.id), ['a', 'c', 'b'], 'sesión app: Subir/Bajar cambia el orden');
  eq(f.moveItem([{ id: 'a', ...S(true) }, { id: 'b', ...S(false) }], 0, 1).map((x) => x.id), ['a', 'b'], 'sesión app: lo terminado no se mueve');
  eq([f.pendingFrom([S(true), S(false)], 0), f.pendingFrom([S(false), S(true)], 1)], [1, 0], 'sesión app: primer pendiente desde un punto');
  const sw = f.swapEntry([{ id: 'a', ...S(true, false, false) }, { id: 'b', ...S(false) }], 0, { id: 'z', ...S(false, false) });
  eq([sw.draft.map((x) => [x.id, x.sets.length]), sw.index], [[['a', 1], ['z', 2], ['b', 1]], 1], 'sesión app: cambiar a mitad conserva la serie hecha en el original');
  eq(f.swapEntry([{ id: 'a', ...S(false) }], 0, { id: 'z', ...S(false) }).draft.map((x) => x.id), ['z'], 'sesión app: cambiar sin series hechas sustituye');
}
// R-152: seguir la sesión en la web (series, descanso, resumen).
{
  const sTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/webSession.ts'), 'utf8');
  const sOut = ts.transpileModule(sTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } });
  fs.writeFileSync(path.join(tmp, 'ws_app.mjs'), sOut.outputText.replace(/from '\.\/rest'/g, "from './rest_app.mjs'"));
  const ws = await import(path.join(tmp, 'ws_app.mjs'));
  const rows = [
    { exercise_id: 'a', sets: 2, reps: 10, rest_sec: 60, recommended_weight_kg: 40 },
    { exercise_id: 'b', sets: 1, reps: 12, rest_sec: 45, recommended_weight_kg: 0 },
  ];
  let s = ws.startSession(rows, (id) => ({ cardio: false, bodyweight: id === 'b' }), 15, 0);
  eq([ws.totalSets(s), ws.current(s)], [3, { ei: 0, si: 0 }], 'webSession: 3 series, empieza por la 1.ª');
  s = ws.adjust(s, 'kg', 2.5);
  eq(s.ex[0].sets.map((x) => x.kg), [42.5, 42.5], 'ajustar kg pasa a las series que quedan');
  s = ws.completeSet(s, 1000);
  eq([ws.restLeft(s, 1000), ws.restLeft(s, 31000)], [60, 30], 'tras "Serie hecha": descanso de 60 s que cuenta atrás');
  s = ws.addRest(s, 15, 31000);
  eq(ws.restLeft(s, 31000), 45, '+15 s');
  s = ws.skipRest(s);
  eq([ws.restLeft(s, 31000), ws.current(s)], [0, { ei: 0, si: 1 }], 'Saltar → siguiente serie');
  s = ws.completeSet(ws.skipRest(ws.completeSet(s, 40000)), 90000);
  eq([s.finished, ws.doneSets(s), s.restUntil], [90000, 3, null], 'última serie → resumen, sin descanso');
  eq([ws.clock(65), ws.clock(754), ws.clock(3723)], ['1:05', '12:34', '1:02:03'], 'reloj m:ss / h:mm:ss');
  const early = ws.endNow(ws.completeSet(ws.startSession(rows, () => ({ cardio: false, bodyweight: false }), 15, 0), 5), 9);
  eq([early.finished, ws.doneSets(early)], [9, 1], 'Terminar antes: lo hecho queda en el resumen');
}

// R-163 / R-171: cómo cargar la barra y pesos estándar.
{
  eq(pl.platesPerSide(85), { perSide: [25, 5, 2.5], exact: true, total: 85 }, 'barra 85 kg → por lado 25 + 5 + 2,5 (barra 20)');
  eq(pl.platesPerSide(20).perSide, [], 'barra 20 kg → solo la barra');
  eq(pl.loadFor('dumbbell', 12), { kind: 'dumbbell', perHand: 12, total: 24, single: false }, 'mancuernas 12 kg por mano → 24 kg en total');
  eq([pl.loadFor('dumbbell', 20, 'Dumbbell Goblet Squat').total, pl.loadFor('dumbbell', 16, 'Cross-Bench Dumbbell Pullovers').single, pl.perHand({ equipment: 'dumbbell', name_en: 'Benchpress Dumbbells' }), pl.perHand({ equipment: 'dumbbell', name_en: 'Dumbbell Goblet Squat' })], [20, true, true, false], 'una sola mancuerna (goblet, pullover): total = esa mancuerna, sin "por mano"');
  {
    const all = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/exercises/all.json'), 'utf8')).exercises;
    eq(all.filter((e) => /dumbbell/i.test(e.name_en) && e.equipment !== 'dumbbell').map((e) => e.id), [], 'datos: todo lo que dice "dumbbell" tiene material mancuernas');
  }
  eq(pl.loadFor('machine', 50), null, 'máquina: sin desglose');
  eq(pl.loadFor('barbell', 15), null, 'menos que la barra olímpica: sin desglose');
  eq([pl.snapWeight('dumbbell', 13.7), pl.snapWeight('dumbbell', 7.4), pl.snapWeight('dumbbell', 31)], [14, 7, 30], 'mancuernas: 13,7 → 14 · 7,4 → 7 · 31 → 30');
  eq([pl.snapWeight('barbell', 43, 'Bench Press'), pl.snapWeight('barbell', 12, 'Bench Press'), pl.snapWeight('machine', 47)], [42.5, 20, 45], 'barra: múltiplos de 2,5 (mín. 20) · máquina: placas de 5');
  eq([pl.stepWeight('dumbbell', 12, 1), pl.stepWeight('dumbbell', 10, 1), pl.stepWeight('dumbbell', 32.5, -1), pl.stepWeight('barbell', 20, -1, 'Squat')], [14, 12, 30, 0], 'stepWeight: 12→14, 10→12, 32,5→30, barra 20→0');
  eq(pl.weightChoices('dumbbell').slice(0, 13), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14], 'rueda de mancuernas: solo pesos que existen');
}
// R-165 / R-166 / R-168: abdominales, varios objetivos y "Cansadísimo".
{
  const allEx = [...byId.values()];
  eq(wlib.schemeFor(['strength', 'endurance']), { sets: 4, reps: [12, 16], rest: 90 }, 'schemeFor: fuerza + resistencia = media (4 × 12-16, 90 s)');
  const absPlan = wlib.generateWorkout({ groups: ['chest', 'back'], equipment_mode: 'full_gym', experience: 'intermediate', intensity: 'moderate', goals: ['build_muscle', 'abs'], exercises: allEx });
  eq(absPlan.exercises.filter((x) => byId.get(x.exercise_id).muscle_group === 'core').length, 3, 'objetivo "abs": tres ejercicios de core aunque no se pidiera el grupo');
  eq(absPlan.goals, ['build_muscle', 'abs'], 'el plan guarda todos los objetivos');
  const rows = [80, 80, 80, 80].map((w, i) => ({ exercise_id: 'x' + i, sets: 3, recommended_weight_kg: w }));
  const tired = wlib.applyTired(rows);
  eq(tired.map((r) => r.recommended_weight_kg), [47.5, 55, 60, 70], 'Cansadísimo: 80 kg → del 60 % al 85 %, subiendo en cada ejercicio');
  eq(tired.every((r) => r.sets === 2), true, 'Cansadísimo: una serie menos');
}
// R-164 / R-170: consejos y mensajes al azar.
{
  const tTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/restTips.ts'), 'utf8');
  fs.writeFileSync(path.join(tmp, 'tips_app.mjs'), ts.transpileModule(tTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText);
  const tp = await import(path.join(tmp, 'tips_app.mjs'));
  const seq = [0, 0.2, 0.5, 0.99, 0.01].map((r) => tp.pickTip(5, r));
  eq(seq.every((n) => n >= 1 && n <= tp.TIP_COUNT && n !== 5), true, 'pickTip: dentro del rango y nunca repite el anterior');
  const es = JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n/es.json'), 'utf8'));
  const missing = [];
  for (let i = 1; i <= tp.TIP_COUNT; i++) if (!es['tip_' + i]) missing.push('tip_' + i);
  for (let i = 1; i <= tp.MOTIVATION_COUNT; i++) if (!es['gg_' + i]) missing.push('gg_' + i);
  eq(missing, [], `i18n: ${tp.TIP_COUNT} consejos y ${tp.MOTIVATION_COUNT} mensajes motivadores`);
  eq(Object.keys(es).filter((k) => /^gg_\d+$/.test(k)).some((k) => /["“”«»]/.test(es[k])), false, 'mensajes: sin comillas (no son citas)');
  // R-182: ningún nombre de persona real ni frases características suyas (pauta 5.2.1 de Apple).
  for (const l of ['es', 'en', 'nl', 'fr']) {
    const b = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/src/i18n-data', l + '.json'), 'utf8'));
    eq(Object.entries(b).filter(([k, v]) => /^gg_/.test(k) && /goggins|stay hard|carry the boats|cookie jar|callus|never finished|uncommon|souls?\b/i.test(v)).map(([k]) => k), [], `mensajes ${l}: sin nombre ni frases de Goggins`);
  }
}
// R-169 / R-172: WhatsApp (texto y JSON, ida y vuelta) y racha Extra mile.
{
  const lTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/webLog.ts'), 'utf8');
  fs.writeFileSync(path.join(tmp, 'log_app.mjs'), ts.transpileModule(lTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText);
  const lg = await import(path.join(tmp, 'log_app.mjs'));
  const names = { bench_press: 'Press de banca', treadmill: 'Cinta de correr' };
  const entry = { date: '2026-11-21', min: 52, extra: true, ex: [{ id: 'bench_press', sets: 3, reps: 10, kg: 42.5 }, { id: 'treadmill', sets: 1, reps: 0, kg: 0, min: 15 }] };
  const text = lg.toText(entry, (id) => names[id]);
  eq(text, 'FitTrack · 2026-11-21 · 52 min\n- Press de banca: 3 × 10 · 42.5 kg\n- Cinta de correr: 15 min\nExtra mile', 'toText: formato de WhatsApp');
  {
    // El calentamiento no se guarda en el historial de la web (igual que en la app).
    const ws = { started: 0, finished: 600000, restUntil: null, ex: [{ id: 'bench_press', rest: 90, cardio: false, bodyweight: false, sets: [
      { reps: 8, kg: 30, warm: true, done_at: 1 }, { reps: 4, kg: 45, warm: true, done_at: 2 }, { reps: 10, kg: 60, done_at: 3 }, { reps: 9, kg: 60, done_at: 4 }] }] };
    const en = lg.entryFromSession(ws, '2026-11-28');
    eq(en && en.ex[0] && [en.ex[0].sets, en.ex[0].reps, en.ex[0].kg], [2, 9, 60], 'historial web: 2 series de trabajo, sin las de calentamiento');
  }
  const idOf = (n) => Object.keys(names).find((k) => names[k].toLowerCase() === n.toLowerCase()) || null;
  const chat = ['[21/11/26, 10:03:12] Carlos: ' + text.split('\n')[0], ...text.split('\n').slice(1), '[21/11/26, 10:05:00] Carlos: hola', '21/11/2026 11:00 - Carlos: ' + lg.toJson({ ...entry, date: '2026-11-20', extra: undefined }), '[22/11/26, 9:00] Carlos: FitTrack · 2026-11-22 · 30 min', '- Ejercicio raro: 3 × 8'].join('\n');
  const r = lg.parseLog(chat, idOf);
  eq([r.entries.length, r.entries[0].date, r.entries[0].min, r.entries[0].extra, r.entries[0].ex, r.unknown], [2, entry.date, entry.min, true, entry.ex, ['Ejercicio raro']], 'parseLog: conversación de WhatsApp (texto + JSON) → entrenos; lo desconocido se dice');
  eq(lg.mergeLog(r.entries, r.entries).map((e) => e.date), ['2026-11-21', '2026-11-20'], 'mergeLog: sin duplicados, recientes primero');
  eq([lg.extraStreak([true, true, false, true]), lg.extraStreak([false, true])], [2, 0], 'racha Extra mile: seguidas desde la última');
  const sTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/webSession.ts'), 'utf8');
  fs.writeFileSync(path.join(tmp, 'ws2_app.mjs'), ts.transpileModule(sTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from '\.\/rest'/g, "from './rest_app.mjs'"));
  const ws = await import(path.join(tmp, 'ws2_app.mjs'));
  const info = () => ({ cardio: false, bodyweight: false });
  let s = ws.startSession([{ exercise_id: 'a', sets: 2, reps: 10, rest_sec: 60, recommended_weight_kg: 40 }, { exercise_id: 'b', sets: 1, reps: 10, rest_sec: 60, recommended_weight_kg: 20 }], info, 15, 0);
  s = ws.completeSet(s, 1000);
  // R-158: durante el descanso, lo siguiente ES la serie actual (antes decía "Serie 3 de 3").
  eq([ws.current(s), ws.lastDoneEi(s)], [{ ei: 0, si: 1 }, 0], 'descanso tras la serie 1: lo siguiente es la serie 2 del mismo ejercicio (consejo)');
  s = ws.completeSet(ws.skipRest(s), 2000);
  eq([ws.current(s).ei, ws.lastDoneEi(s)], [1, 0], 'descanso al cambiar de ejercicio: vista previa del siguiente');
  s = ws.completeSet(ws.skipRest(s), 3000);
  eq([!!s.finished, ws.extraDone(s)], [true, false], 'terminado, sin Extra mile');
  s = ws.addExtra(s, ws.exerciseFromRow({ exercise_id: 'c', sets: 2, reps: 10, rest_sec: 60, recommended_weight_kg: 10 }, info, 15));
  eq([s.finished, ws.current(s)], [null, { ei: 2, si: 0 }], 'Extra mile: la sesión sigue con un ejercicio más');
  s = ws.completeSet(s, 4000);
  eq(ws.extraDone(s), true, 'Extra mile hecha tras una serie del ejercicio extra');
  eq(lg.entryFromSession(ws.endNow(s, 61000), '2026-11-21', true).ex.map((x) => [x.id, x.sets]), [['a', 2], ['b', 1], ['c', 1]], 'entryFromSession: solo lo hecho');
  // R-176/R-177: cambiar orden y cambiar un ejercicio por otro parecido.
  {
    let q = ws.startSession([
      { exercise_id: 'a', sets: 3, reps: 10, rest_sec: 60, recommended_weight_kg: 40 },
      { exercise_id: 'b', sets: 2, reps: 10, rest_sec: 60, recommended_weight_kg: 20 },
      { exercise_id: 'c', sets: 2, reps: 10, rest_sec: 60, recommended_weight_kg: 20 },
    ], info, 15, 0);
    q = ws.skipRest(ws.completeSet(q, 1000));
    const alt = ws.exerciseFromRow({ exercise_id: 'z', sets: 3, reps: 8, rest_sec: 90, recommended_weight_kg: 30 }, info, 15);
    let w = ws.swapExercise(q, 0, alt);
    eq([w.ex.map((x) => [x.id, x.sets.length]), ws.current(w), ws.doneSets(w), ws.totalSets(w)], [[['a', 1], ['z', 2], ['b', 2], ['c', 2]], { ei: 1, si: 0 }, 1, 7], 'cambiar a mitad: la serie hecha se queda en el original y el nuevo hereda las 2 que faltan');
    w = ws.swapExercise(ws.startSession([{ exercise_id: 'a', sets: 3, reps: 10, rest_sec: 60, recommended_weight_kg: 40 }], info, 15, 0), 0, alt);
    eq(w.ex.map((x) => [x.id, x.sets.length, x.sets[0].kg]), [['z', 3, 30]], 'cambiar sin series hechas: sustituye con su propio peso');
    let m = ws.moveExercise(q, 2, 0);
    eq([m.ex.map((x) => x.id), ws.current(m)], [['c', 'a', 'b'], { ei: 0, si: 0 }], 'subir un ejercicio: pasa a ser el actual');
    m = ws.laterExercise(q, 0);
    eq([m.ex.map((x) => x.id), ws.current(m), ws.doneSets(m)], [['b', 'c', 'a'], { ei: 0, si: 0 }, 1], 'hacerlo más tarde: al final, conserva lo hecho');
    const fin = ws.skipRest(ws.completeSet(ws.skipRest(ws.completeSet(q, 2000)), 3000));
    eq(ws.moveExercise(fin, 0, 2).ex.map((x) => x.id), ['a', 'b', 'c'], 'lo terminado no se mueve');
    // R-188: terminado "a", en pleno descanso se cambia el siguiente ("b"): el contador sigue igual.
    const resting = ws.completeSet(ws.skipRest(ws.completeSet(q, 2000)), 3000);
    const rs = ws.swapExercise(resting, ws.current(resting).ei, alt);
    eq([ws.current(resting).ei, rs.ex.map((x) => x.id), rs.restUntil, ws.restLeft(rs, 10000)], [1, ['a', 'z', 'c'], resting.restUntil, ws.restLeft(resting, 10000)], 'R-188: cambiar el siguiente durante el descanso no para ni reinicia el contador');
  }
  s = ws.setField(s, 'kg', 14);
  eq(s.ex[2].sets[1].kg, 14, 'setField: el peso nuevo pasa a la serie que queda');
}

// records.ts: marcas efectivas y días de récord (círculo verde).
const rTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/records.ts'), 'utf8');
const rOut = ts.transpileModule(rTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } });
fs.writeFileSync(path.join(tmp, 'records_app.mjs'), rOut.outputText.replace(/from '\.\/gym'/g, "from './gym_app.mjs'"));
const rec = await import(path.join(tmp, 'records_app.mjs'));
const noCardio = () => false;
const R1 = { id: 'r1', date: '2026-01-01', exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 5, weight_kg: 80 }] }] };
const R2 = { id: 'r2', date: '2026-01-08', exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 5, weight_kg: 85 }] }] };
const R3 = { id: 'r3', date: '2026-01-15', exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 5, weight_kg: 70 }] }] };
eq([...rec.recordDays([R1, R2, R3], [], noCardio)], ['2026-01-08'], 'recordDays: solo el día que supera la marca previa (la 1.ª vez no cuenta)');
eq([...rec.recordDays([R1], [{ exercise_id: 'bench_press', estimated_1rm: 90 }], noCardio)], ['2026-01-01'], 'recordDays: supera la marca del test');
const effR = rec.effectiveRecords([R1, R2], [{ exercise_id: 'bench_press', estimated_1rm: 120 }], noCardio).get('bench_press');
eq([effR.kg, effR.source], [120, 'manual'], 'effectiveRecords: gana el test si es mayor');
const effS = rec.effectiveRecords([R1, R2], [{ exercise_id: 'bench_press', estimated_1rm: 90 }], noCardio).get('bench_press');
eq([effS.kg, effS.source, effS.best_date], [99, 'sessions', '2026-01-08'], 'effectiveRecords: si lo superas entrenando, manda la sesión (85×5 → 99 kg)');
eq(rec.BENCHMARK_TEST.every((id) => byId.has(id)), true, 'BENCHMARK_TEST: los 5 clásicos existen en la base');

// progression.ts (Fase 11k): +2,5 kg solo si completaste todas las reps, ≤ 21 días.
const pTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/progression.ts'), 'utf8');
const pOut = ts.transpileModule(pTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } });
fs.writeFileSync(path.join(tmp, 'progression_app.mjs'), pOut.outputText.replace(/from '\.\/gym'/g, "from './gym_app.mjs'"));
const prog = await import(path.join(tmp, 'progression_app.mjs'));
const P1 = { id: 'p1', date: '2026-03-01', exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 8, weight_kg: 50 }, { reps: 8, weight_kg: 50 }, { reps: 8, weight_kg: 50 }] }] };
const P2 = { id: 'p2', date: '2026-03-01', exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 8, weight_kg: 50 }, { reps: 6, weight_kg: 50 }] }] };
eq(prog.progressionFor('bench_press', [P1], 8, '2026-03-05'), { from: 50, to: 52.5, sets: 3, reps: 8 }, 'progressionFor: 3×8 con 50 kg completadas → 52,5 kg');
eq(prog.progressionFor('bench_press', [P2], 8, '2026-03-05'), null, 'progressionFor: una serie fallida → sin subida');
eq(prog.progressionFor('bench_press', [P1], 8, '2026-04-01'), null, 'progressionFor: más de 21 días → sin subida');
eq(prog.progressionFor('bench_press', [P1], 10, '2026-03-05'), null, 'progressionFor: hoy pide más reps de las hechas → sin subida');
{
  const D1 = { id: 'd1', date: '2026-03-01', exercises: [{ exercise_id: 'hammercurls', sets: [{ reps: 10, weight_kg: 12 }, { reps: 10, weight_kg: 12 }] }] };
  eq(prog.progressionFor('hammercurls', [D1], 10, '2026-03-05', (w) => pl.stepWeight('dumbbell', w, 1))?.to, 14, 'progresión con mancuernas: 12 → 14 kg (no 14,5) (R-171)');
}

// R-209: pesos desde el historial (varias sesiones, tendencia, pausas).
{
  const S = (date, sets, id = 'bench_press') => ({ id: date, date, exercises: [{ exercise_id: id, sets: sets.map(([reps, weight_kg]) => ({ reps, weight_kg })) }] });
  const fns = { next: (w) => pl.stepWeight('barbell', w, 1), prev: (w) => pl.stepWeight('barbell', w, -1), snap: (w) => pl.snapWeight('barbell', w), fromOneRm: (e1, r) => wlib.weightFromOneRm(e1, r) };
  const hw = (ss, reps, today) => prog.historyWeight('bench_press', ss, reps, today, fns);
  eq(hw([S('2026-03-01', [[8, 50], [8, 50], [8, 50]])], 8, '2026-03-05').why, 'up', 'historial: todas las reps → sube');
  eq(hw([S('2026-03-01', [[8, 50], [8, 50], [8, 50]])], 8, '2026-03-05').kg > 50, true, 'historial: sube al siguiente peso estándar');
  eq(hw([S('2026-03-01', [[8, 50], [6, 50]])], 8, '2026-03-05'), { kg: 50, why: 'same', sessions: 1, last: 50 }, 'historial: reps falladas una vez → mismo peso');
  const down = hw([S('2026-03-04', [[8, 50], [6, 50]]), S('2026-03-01', [[8, 50], [5, 50]])], 8, '2026-03-06');
  eq([down.why, down.kg < 50], ['down', true], 'historial: falladas dos veces seguidas → baja (de verdad, un escalón real)');
  const back = hw([S('2026-02-01', [[8, 60], [8, 60]])], 8, '2026-03-01');
  eq([back.why, back.kg < 60], ['back', true], 'historial: más de 3 semanas sin hacerlo → vuelta suave (−10 %)');
  eq(hw([S('2025-12-01', [[8, 60]])], 8, '2026-03-01'), null, 'historial: más de 8 semanas → sin propuesta (no se inventa)');
  const reps = hw([S('2026-03-01', [[5, 80], [5, 80]]), S('2026-02-25', [[5, 77.5]])], 12, '2026-03-03');
  eq([reps.why, reps.kg < 80, reps.sessions], ['reps', true, 2], 'historial: hoy otras reps (5 → 12) → desde tu 1RM de varias sesiones');
  eq(prog.exerciseHistory('bench_press', [S('2026-03-01', [[10, 0]])], '2026-03-02'), [], 'historial: series sin carga no cuentan');
}

// R-208: descanso que se adapta (objetivo, carga, movimiento, energía, reps falladas, tiempo).
{
  const bench = { name_en: 'Bench Press', muscle_group: 'chest', equipment: 'barbell' };
  const curl = { name_en: 'Biceps Curl', muscle_group: 'arms', equipment: 'dumbbell' };
  const base = restLib.planRest(bench, { goals: ['build_muscle'], reps: 10, kg: 60, oneRm: 100 });
  eq(base, { sec: 120, why: 'compound' }, 'descanso: press de banca para músculo = 105 + 15 = 2 min (multiarticular; 90–120 s, Schoenfeld 2016 / Singer 2024)');
  eq(restLib.planRest(bench, { goals: ['build_muscle'], reps: 5, kg: 90, oneRm: 100 }), { sec: 165, why: 'heavy' }, 'descanso: serie pesada (≤ 5 reps) → +45 s');
  eq(restLib.planRest(curl, { goals: ['build_muscle'], reps: 12, kg: 10 }).sec, 90, 'descanso: curl (aislado) → 1:30 (−15 s)');
  eq(restLib.planRest(curl, { goals: ['build_muscle'], reps: 12, kg: 10, tired: true }).sec, 105, 'descanso: Cansadísimo → +15 s');
  eq(restLib.planRest(bench, { goals: ['strength'], reps: 4, kg: 95, oneRm: 100 }).sec, 240, 'descanso: fuerza pesada = 180 + 45 + 15 = 4 min (NSCA: 2–5 min)');
  eq(restLib.planRest(curl, { goals: ['endurance'], reps: 25, kg: 4 }).sec, 30, 'descanso: nunca por debajo de 30 s');
  eq(restLib.liveRest(90, 'goal', { planned: 10, done: 7 }), { sec: 105, why: 'missed' }, 'descanso: menos reps de las previstas → +15 s');
  eq(restLib.liveRest(90, 'goal', { planned: 10, done: 10, minutesLeft: 5, workLeftMin: 12 }).why, 'late', 'descanso: vas tarde → más corto');
  eq(restLib.liveRest(60, 'heavy', { planned: 5, done: 5, minutesLeft: 1, workLeftMin: 30 }).sec, 45, 'descanso: vas tarde, pero una serie pesada no baja de 45 s');
  const rows = [{ rest_sec: 120, rest_why: 'compound' }, { rest_sec: 90, rest_why: 'goal' }];
  const fit = restLib.fitRests(rows, 10, (r) => r.reduce((a, x) => a + 3 * (40 + x.rest_sec) / 60, 0));
  eq(fit.reduce((a, x) => a + 3 * (40 + x.rest_sec) / 60, 0) <= 10 || fit.every((x) => x.rest_sec === 30), true, 'descanso: el entreno se ajusta a tu tiempo acortando descansos (con suelo)');
}

// R-213: orden por puesto (mismo banco / mancuernas seguidos, sin repetir músculo por el puesto).
{
  const stTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/station.ts'), 'utf8');
  fs.writeFileSync(path.join(tmp, 'station_app.mjs'), ts.transpileModule(stTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText);
  const sta = await import(path.join(tmp, 'station_app.mjs'));
  const E = (id, name_en, equipment, muscle_group) => ({ id, name_en, equipment, muscle_group });
  eq([sta.stationOf(E('a', 'Dumbbell Bench Press', 'dumbbell', 'chest')), sta.stationOf(E('b', 'Incline Dumbbell Fly', 'dumbbell', 'chest')), sta.stationOf(E('c', 'Lateral Raises', 'dumbbell', 'shoulders')), sta.stationOf(E('d', 'Back Squat', 'barbell', 'legs')), sta.stationOf(E('e', 'Lat Pulldown', 'other', 'back'))], ['dumbbell_bench', 'dumbbell_bench', 'dumbbell_stand', 'barbell_rack', 'cable'], 'puestos: banco con mancuernas, mancuernas de pie, rack, polea');
  const I = { dbp: ['dumbbell_bench', 'chest', true], fly: ['dumbbell_bench', 'chest', false], ohp: ['barbell_rack', 'shoulders', true], sdp: ['dumbbell_bench', 'shoulders', true], lat: ['dumbbell_stand', 'shoulders', false], kick: ['dumbbell_bench', 'arms', false], push: ['cable', 'arms', false] };
  const info = (id) => ({ station: I[id][0], group: I[id][1], compound: I[id][2] });
  const R = (...ids) => ids.map((exercise_id) => ({ exercise_id }));
  const o1 = sta.orderByStation(R('dbp', 'fly', 'sdp', 'lat', 'kick', 'push'), info).map((r) => r.exercise_id);
  eq(o1.slice(0, 2), ['dbp', 'sdp'], 'puesto: tras el press con mancuernas en banco, el press de hombro en el mismo banco (otro músculo, multiarticular)');
  eq(o1.indexOf('fly') > o1.indexOf('sdp'), true, 'puesto: un aislado no se adelanta a un multiarticular pendiente');
  eq(sta.stationMoves(sta.orderByStation(R('dbp', 'fly', 'sdp', 'lat', 'kick', 'push'), info), info) <= sta.stationMoves(R('dbp', 'fly', 'sdp', 'lat', 'kick', 'push'), info), true, 'puesto: nunca más cambios de puesto que el orden original');
  const o2 = sta.orderByStation(R('dbp', 'fly', 'ohp'), info).map((r) => r.exercise_id);
  eq(o2, ['dbp', 'fly', 'ohp'], 'puesto: sin otro músculo en el mismo puesto, el orden original');
  let same3 = false;
  for (let i = 2; i < o1.length; i++) if (info(o1[i]).group === info(o1[i - 1]).group && info(o1[i]).group === info(o1[i - 2]).group) same3 = true;
  eq(same3, false, 'puesto: nunca el mismo músculo 3 veces seguidas');
}

// R-210: estiramientos (en casa, sin material).
{
  const sTs2 = fs.readFileSync(path.join(ROOT, 'app/src/lib/stretch.ts'), 'utf8');
  fs.writeFileSync(path.join(tmp, 'stretch_app.mjs'), ts.transpileModule(sTs2, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText);
  const str = await import(path.join(tmp, 'stretch_app.mjs'));
  eq(str.STRETCHES.length >= 16 && str.STRETCHES.every((x) => ['en', 'es', 'nl', 'fr'].every((l) => x.name[l] && x.steps[0][l] && x.steps[1][l])), true, 'estiramientos: 16, nombre y 2 pasos en los 4 idiomas');
  eq(new Set(str.STRETCHES.map((x) => x.id)).size, str.STRETCHES.length, 'estiramientos: ids únicos');
  for (const m of [5, 10, 15, 20]) {
    const plan = str.planStretches(m);
    ok(plan.length >= 3 && str.planSeconds(plan) <= m * 60, `estiramientos ${m} min: ${plan.length} estiramientos caben (${str.planSeconds(plan)} s)`);
  }
  eq(str.planStretches(20)[0].hold, 45, 'estiramientos 20 min: 45 s por lado');
  const legsFirst = str.planStretches(5, ['legs']);
  eq(legsFirst.filter((r) => str.STRETCH_BY_ID.get(r.id).group === 'legs').length >= 3, true, 'estiramientos: lo entrenado hace poco (piernas) entra primero');
  const poses = legsFirst.map((r) => str.STRETCH_BY_ID.get(r.id).pose);
  eq(poses.join(',') === [...poses].sort((a, b) => (a === 'stand' ? 0 : 1) - (b === 'stand' ? 0 : 1)).join(','), true, 'estiramientos: de pie primero, luego suelo (sin subir y bajar)');
  // La sesión: prepárate 5 s → mantener → cambiar de lado → siguiente → fin.
  const rows = [{ id: 'quad_standing', hold: 3, sides: 2 }, { id: 'child_pose', hold: 2, sides: 1 }];
  let st = str.startStretch(rows, 0);
  const cues = [];
  for (let i = 0; i < 40 && !st.finished; i++) { const r = str.tickStretch(st); st = r.s; if (r.cue) cues.push(r.cue); }
  eq(cues, ['go', 'switch', 'next', 'go', 'done'], 'estiramientos: prepárate → mantener → cambia de lado → siguiente → fin');
  eq([st.done, st.held], [['quad_standing', 'child_pose'], 8], 'estiramientos: hechos y segundos mantenidos');
  eq(str.stretchLog(st)[0], { exercise_id: 'stretch:quad_standing', sets: [{ reps: 0, weight_kg: 0, duration_min: 0.1 }] }, 'estiramientos: al historial como "stretch:<id>" en minutos');
  const paused = str.togglePause(str.startStretch(rows, 0));
  eq(str.tickStretch(paused).s.left, paused.left, 'estiramientos: en pausa no corre el tiempo');
  eq(str.nextStretch(str.startStretch(rows, 0)).s.done, [], 'estiramientos: Saltar no cuenta como hecho');
  eq(str.stretchName('stretch:cobra', 'es'), 'Cobra', 'estiramientos: nombre en el historial');
}

// R-211: progreso por músculo.
{
  const mTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/muscles.ts'), 'utf8');
  fs.writeFileSync(path.join(tmp, 'muscles_app.mjs'), ts.transpileModule(mTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from '\.\/gym'/g, "from './gym_app.mjs'"));
  const mus = await import(path.join(tmp, 'muscles_app.mjs'));
  const G = { bench_press: 'chest', back_squat: 'legs', crunches: 'core' };
  const S = (date, id, sets, type) => ({ id: date + id, date, type, exercises: [{ exercise_id: id, sets: sets.map(([reps, weight_kg]) => ({ reps, weight_kg })) }] });
  const rows = mus.muscleProgress([
    S('2026-03-28', 'bench_press', [[8, 66], [8, 66]]),
    S('2026-02-20', 'bench_press', [[8, 60]]),
    S('2026-03-25', 'back_squat', [[5, 100], [5, 100], [5, 100]]),
    S('2026-03-10', 'crunches', [[20, 0]]),
    S('2026-03-29', 'bench_press', [[0, 0]], 'stretch'),
  ], (id) => G[id], '2026-03-30');
  const chest = rows.find((r) => r.muscle === 'chest');
  eq([Math.round(chest.change * 100), chest.weekSets, chest.lastDays], [10, 2, 2], 'músculos: pecho +10 % vs hace 4 semanas, 2 series esta semana, hace 2 días');
  const legs = rows.find((r) => r.muscle === 'legs');
  eq([legs.change, legs.weekSets], [null, 3], 'músculos: sin datos de hace 4 semanas → sin porcentaje (no se inventa)');
  eq(rows.find((r) => r.muscle === 'core').lastDays, 20, 'músculos: core sin entrenar desde hace 20 días (aviso)');
  eq(rows.find((r) => r.muscle === 'back').lastDays, null, 'músculos: espalda nunca entrenada');
  eq([mus.fmtChange(0.104, 'es'), mus.fmtChange(-0.03, 'en'), mus.fmtChange(0.004, 'es')], ['+10\u00a0%', '−3%', '='], 'músculos: formato del cambio');
}

// R-214: calentamiento automático.
{
  const sTs3 = fs.readFileSync(path.join(ROOT, 'app/src/lib/webSession.ts'), 'utf8');
  fs.writeFileSync(path.join(tmp, 'ws3_app.mjs'), ts.transpileModule(sTs3, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from '\.\/rest'/g, "from './rest_app.mjs'"));
  const w3 = await import(path.join(tmp, 'ws3_app.mjs'));
  const rows = [
    { exercise_id: 'plank', sets: 3, reps: 30, rest_sec: 45, recommended_weight_kg: 0 },
    { exercise_id: 'bench_press', sets: 3, reps: 8, rest_sec: 120, recommended_weight_kg: 60 },
  ];
  let s = w3.addWarmup(w3.startSession(rows, (id) => ({ cardio: false, bodyweight: id === 'plank' }), 10, 0), (id, kg) => pl.snapWeight('barbell', kg));
  const b = s.ex[1];
  eq(b.sets.slice(0, 2).map((x) => [x.reps, x.kg, !!x.warm]), [[8, 30, true], [4, 45, true]], 'calentamiento: primer ejercicio con carga, 8 × 50 % y 4 × 75 % (pesos reales)');
  eq(s.ex[0].sets.some((x) => x.warm), false, 'calentamiento: no en ejercicios sin carga');
  {
    // Con el primer ejercicio, nunca después: si el primero con peso es ligero (< 10 kg), no hay calentamiento.
    const light = [
      { exercise_id: 'lateral_raise', sets: 3, reps: 12, rest_sec: 60, recommended_weight_kg: 6 },
      { exercise_id: 'bench_press', sets: 3, reps: 8, rest_sec: 120, recommended_weight_kg: 60 },
    ];
    const s2 = w3.addWarmup(w3.startSession(light, () => ({ cardio: false, bodyweight: false }), 10, 0), (id, kg) => pl.snapWeight('barbell', kg));
    eq(s2.ex.some((e) => e.sets.some((x) => x.warm)), false, 'calentamiento: va con el primer ejercicio con peso, nunca con uno posterior (< 20 kg: sin calentamiento)');
    eq(w3.totalSets(s), 8, 'series ligeras: el contador cuenta todas las series (R-230)');
    eq([w3.warmupFor(15, (kg) => kg).length, w3.warmupFor(20, (kg) => Math.round(kg / 2.5) * 2.5).length], [0, 2], 'calentamiento: 15 kg no lo necesita; desde 20 kg, dos series ligeras');
  }
  {
    // Aguantes (Jobs 2026-11-28): segundos, no repeticiones; los que se mueven no cuentan.
    eq([wlib.isHold('plank'), wlib.isHold('wall_squat'), wlib.isHold('plank_shoulder_taps'), wlib.isHold('push_ups')], [true, true, false, false], 'aguante: plancha y sentadilla en pared sí; toques de hombro y flexiones no');
    eq([wlib.holdSeconds(['build_muscle']), wlib.holdSeconds(['endurance', 'abs'])], [30, 45], 'aguante: 30 s; 45 s con resistencia');
    const hx = w3.exerciseFromRow({ exercise_id: 'plank', sets: 3, reps: 30, rest_sec: 45, recommended_weight_kg: 0 }, () => ({ cardio: false, bodyweight: true, hold: true }), 10);
    eq([hx.hold, hx.sets.length, hx.sets[0].reps], [true, 3, 30], 'aguante: la sesión lo sabe (reps = segundos)');
    {
      // Parar antes: solo esa serie guarda lo aguantado; las siguientes siguen con 30 s.
      let hz = w3.startSession([{ exercise_id: 'plank', sets: 3, reps: 30, rest_sec: 45, recommended_weight_kg: 0 }], () => ({ cardio: false, bodyweight: true, hold: true }), 10, 0);
      hz = w3.completeSet(w3.holdHeld(hz, 20), 1000);
      eq(hz.ex[0].sets.map((x) => x.reps), [20, 30, 30], 'aguante: parar a los 20 s no cambia las series siguientes');
    }
    // Un aguante con peso (mancuerna) no lleva calentamiento: va con el primer ejercicio con peso que se mueve.
    const hs = w3.addWarmup(w3.startSession([
      { exercise_id: 'axe_hold', sets: 3, reps: 30, rest_sec: 60, recommended_weight_kg: 12 },
      { exercise_id: 'bench_press', sets: 3, reps: 8, rest_sec: 120, recommended_weight_kg: 60 },
    ], (id) => ({ cardio: false, bodyweight: false, hold: id === 'axe_hold' }), 10, 0), (id, kg) => pl.snapWeight('barbell', kg));
    eq([hs.ex[0].sets.some((x) => x.warm), hs.ex[1].sets.filter((x) => x.warm).length], [false, 2], 'aguante: sin calentamiento; va con el press');
    // Entreno libre: el calentamiento entra con el primer ejercicio con peso que eliges, nunca más tarde.
    const info = (id) => ({ cardio: false, bodyweight: id === 'push_ups', hold: false });
    const row = (id, kg) => w3.exerciseFromRow({ exercise_id: id, sets: 1, reps: 10, rest_sec: 60, recommended_weight_kg: kg }, info, 10);
    const snap = (id, kg) => pl.snapWeight('barbell', kg);
    let f = w3.addWarmup(w3.addFree(w3.startFree(0), row('push_ups', 0)), snap);
    eq(f.ex[0].sets.some((x) => x.warm), false, 'libre: flexiones primero → sin calentamiento');
    f = w3.addWarmup(w3.addFree(f, row('bench_press', 60)), snap);
    eq(f.ex[1].sets.filter((x) => x.warm).length, 2, 'libre: el press (primero con peso) trae su calentamiento');
    f = w3.addWarmup(w3.addFree(f, row('back_squat', 80)), snap);
    eq(f.ex[2].sets.some((x) => x.warm), false, 'libre: el tercero ya no');
    let g = w3.addWarmup(w3.addFree(w3.startFree(0), row('bench_press', 15)), snap);
    g = w3.completeSet(g, 1000);
    g = w3.addWarmup(w3.addFree(w3.skipRest(g), row('back_squat', 80)), snap);
    eq(g.ex.some((e) => e.sets.some((x) => x.warm)), false, 'libre: si el primero con peso era ligero, no aparece después');
  }
  {
    // R-226: "Sin material" = solo peso corporal, nada de barras, paralelas, discos ni máquinas.
    const home = ALL.exercises.filter((e) => wlib.plannerAllows(e, 'bodyweight') && wlib.fitsMode(e, 'bodyweight'));
    ok(home.length >= 40, 'sin material: ' + home.length + ' ejercicios posibles (≥ 40)');
    eq(home.filter((e) => ['barbell', 'dumbbell', 'machine', 'cable'].includes(e.equipment)).map((e) => e.id), [], 'sin material: ningún ejercicio con barra, mancuerna, máquina o polea');
    eq(home.filter((e) => /pull-?up|chin|dips?\b|hanging|ring/i.test(e.name_en) && !/chair dip/i.test(e.name_en)).map((e) => e.id), [], 'sin material: sin dominadas, paralelas ni anillas (fondos en silla sí)');
    ok(home.some((e) => e.id === 'chair_dips'), 'sin material: fondos en silla incluidos');
    for (const g of ['chest', 'back', 'legs', 'shoulders', 'arms', 'core']) ok(home.some((e) => e.muscle_group === g), 'sin material: hay algo para ' + g);
    eq([wlib.plannerAllows(byId.get('bench_press'), 'full_gym'), wlib.plannerAllows(byId.get('pull_ups'), 'full_gym'), wlib.plannerAllows(byId.get('pull_ups'), 'bodyweight')], [true, true, false], 'planificador: en el gimnasio todo; sin material, sin dominadas');
    // Los aguantes existen en el catálogo; los 15 curados tienen pasos en 4 idiomas y vídeo comprobado.
    eq([...wlib.HOLD_IDS].filter((id) => !byId.has(id)), [], 'aguantes: todos los ids existen');
    const VIDS = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/exercises/videos.json'), 'utf8'));
    const cur = ALL.exercises.filter((e) => e.source === 'curated');
    eq(cur.length, 15, 'curados: 15 ejercicios sin material');
    eq(cur.filter((e) => !VIDS[e.id] || !VIDS[e.id].checked || !/youtube\.com\/watch\?v=[\w-]{11}$/.test(VIDS[e.id].url)).map((e) => e.id), [], 'curados: todos con vídeo de YouTube comprobado');
    eq(cur.filter((e) => e.equipment !== 'bodyweight' || !e.source_note).map((e) => e.id), [], 'curados: peso corporal y con nota de origen (regla de oro)');
    eq(Object.keys(VIDS).filter((k) => !k.startsWith('stretch:') && !byId.has(k)), [], 'vídeos: ninguno apunta a un ejercicio que no existe');
  }
  eq([w3.setPos(b, 0), w3.setPos(b, 2)], [{ n: 1, total: 5 }, { n: 3, total: 5 }], 'series ligeras: "Serie 1 de 5" … "Serie 3 de 5" (R-230)');
  for (const l of ['es', 'en', 'nl', 'fr']) {
    const tx = JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n', l + '.json'), 'utf8'));
    eq(['ws_warm_of', 'rest_why_warm', 'warm_plan'].filter((k) => k in tx), [], 'series ligeras: sin textos de calentamiento en ' + l + ' (R-230)');
  }
  for (let i = 1; i <= 3; i++) s = w3.skipRest(w3.completeSet(s, i * 1000));
  s = w3.completeSet(s, 5000);
  eq([s.restWhy, (s.restUntil - 5000) / 1000], ['goal', 60], 'series ligeras: sin motivo en pantalla y 1 minuto de descanso tras una serie ligera');
  const aTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/appSession.ts'), 'utf8');
  ok(/done_at && !x\.warm/.test(aTs), 'calentamiento: no se guarda en el historial');
}

// R-231: vibrar cuando salta el aviso, no al abrir la app; al abrirla se borran los avisos.
{
  const wb = await import(path.join(tmp, 'ws3_app.mjs'));
  eq(wb.buzzOnRestEnd(90000, 1000, 90200), true, 'vibración: con la app abierta, al acabar el descanso');
  eq(wb.buzzOnRestEnd(90000, 90500, 90600), false, 'vibración: si abres la app justo después del aviso, no vibra otra vez');
  eq(wb.buzzOnRestEnd(90000, 1000, 200000), false, 'vibración: nunca tarde (la app estaba parada)');
  const ra = fs.readFileSync(path.join(ROOT, 'app/src/lib/restAlert.ts'), 'utf8');
  ok(/dismissAllNotificationsAsync/.test(ra) && !/cancelAllScheduled/.test(ra), 'avisos: al abrir se borran los mostrados, no los programados');
  ok(/useEffect\(\(\) => clearAlertsOnOpen\(\), \[\]\)/.test(fs.readFileSync(path.join(ROOT, 'app/App.tsx'), 'utf8')), 'avisos: App los borra al abrir');
}

// R-232 / R-233 / R-234: peso que se adapta, descansos que no se aplanan, próxima serie editable.
{
  const tp = (f, rep = (x) => x) => rep(ts.transpileModule(fs.readFileSync(path.join(ROOT, 'app/src/lib/' + f), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText);
  fs.writeFileSync(path.join(tmp, 'autoload_app.mjs'), tp('autoLoad.ts'));
  const al = await import(path.join(tmp, 'autoload_app.mjs'));
  const w = await import(path.join(tmp, 'ws3_app.mjs'));
  const fit = await import(path.join(tmp, 'fit_app.mjs'));
  const st = (eq_) => ({ next: (kg) => pl.stepWeight(eq_, kg, 1), prev: (kg) => pl.stepWeight(eq_, kg, -1) });
  const D = (...a) => a.map(([kg, reps, plan = 10]) => ({ kg, reps, plan }));
  const nl = (d, e = 'barbell', o = { raise: true }) => { const r = al.nextLoad(d, st(e), o); return r && [r.kg, r.why]; };
  eq(nl(D([70, 10])), [72.5, 'up'], 'peso: 10 de 10 con 70 → 72,5');
  eq(nl(D([70, 10], [72.5, 10])), [75, 'up'], 'peso: cumplido otra vez → 75 (un escalón cada vez)');
  eq(nl(D([70, 9])), [70, 'same'], 'peso: falta 1 rep (cerca del fallo) → mismo peso');
  eq(nl(D([70, 8])), [67.5, 'down'], 'peso: faltan 2 reps → baja un escalón');
  eq(nl(D([70, 10], [72.5, 8], [70, 10])), [70, 'same'], 'peso: no vuelve a un peso con el que ya fallaste hoy');
  eq(nl(D([70, 9], [70, 10])), [70, 'same'], 'peso: tras fallar, cumplir no sube');
  eq(nl(D([10, 10]), 'dumbbell'), [10, 'same'], 'peso: mancuerna 10 → 12 (+20 %) es demasiado salto a la primera');
  eq(nl(D([10, 14]), 'dumbbell'), [12, 'up'], 'peso: con 4 reps de más sí hay margen para la mancuerna de 12');
  eq(nl(D([70, 10]), 'barbell', { raise: false }), [70, 'same'], 'peso: cansado o semana ligera → nunca sube');
  eq(nl(D([70, 7]), 'barbell', { raise: false }), [67.5, 'down'], 'peso: cansado → sí puede bajar');
  eq(nl(D([20, 6])), [20, 'same'], 'peso: nunca por debajo de la barra vacía');
  eq([nl([]), nl(D([0, 10]))], [null, null], 'peso: sin series o sin carga → nada que adaptar');

  const info = (id) => ({ cardio: false, bodyweight: id === 'push_ups', hold: id === 'plank' });
  const row = (id, kg) => ({ exercise_id: id, sets: 3, reps: 10, rest_sec: 120, recommended_weight_kg: kg });
  const start = (id, kg, adapt = 'full') => ({ ...w.addWarmup(w.startSession([row(id, kg)], info, 10, 0), (_i, k) => pl.snapWeight('barbell', k)), ...(adapt ? { adapt } : {}) });
  const hit = (x, at) => al.adaptLoad(w.completeSet(x, at), 0, st('barbell'));
  let a = hit(hit(start('bench_press', 70), 1000), 2000);
  eq([a.ex[0].sets.slice(2).map((x) => x.kg), a.loadWhy], [[70, 70, 70], undefined], 'peso: las series ligeras no cambian el peso de trabajo');
  a = hit(a, 3000);
  eq([a.ex[0].sets.map((x) => x.kg), a.loadWhy], [[35, 52.5, 70, 72.5, 72.5], 'up'], 'peso: tras la primera serie de verdad, suben las que quedan (lo hecho no cambia)');
  a = hit(w.setField(a, 'reps', 8), 4000);
  eq([a.ex[0].sets.map((x) => x.reps), a.ex[0].sets[4].kg, a.loadWhy], [[8, 4, 10, 8, 10], 70, 'down'], 'peso: 8 de 10 → baja, y la siguiente vuelve a pedir 10 (8 era el resultado)');
  let b2 = start('bench_press', 70, null);
  for (let i = 1; i <= 3; i++) b2 = hit(b2, i * 1000);
  eq(b2.ex[0].sets.map((x) => x.kg), [35, 52.5, 70, 70, 70], 'peso: sin `adapt` (test de marcas) no se toca');
  for (const id of ['push_ups', 'plank']) {
    const z = hit({ ...w.startSession([row(id, id === 'plank' ? 12 : 0)], info, 10, 0), adapt: 'full' }, 1000);
    eq([new Set(z.ex[0].sets.map((x) => x.kg)).size, z.loadWhy], [1, undefined], 'peso: ' + id + ' no se adapta');
  }
  const fr = { ...w.addFree({ ...w.startFree(0), adapt: 'full' }, w.exerciseFromRow(row('bench_press', 70), info, 10)) };
  eq(al.adaptLoad(w.addSet(w.completeSet(fr, 1000)), 0, st('barbell')).ex[0].sets[1].kg, 72.5, 'peso: en el entreno libre, "Otra serie" también sube');
  ok(!/adapt/.test(fs.readFileSync(path.join(ROOT, 'app/App.tsx'), 'utf8')), 'peso: App (test de marcas) no activa `adapt`');

  // R-234
  let n = hit(hit(hit(start('bench_press', 70), 1000), 2000), 3000);
  const until = n.restUntil;
  n = w.setNext(w.setNext(n, 'reps', 8), 'kg', 80);
  eq([n.restUntil === until, n.ex[0].sets.map((x) => [x.reps, x.plan, x.kg]).slice(2), n.loadWhy], [true, [[10, 10, 70], [8, 8, 80], [8, 8, 80]], undefined], 'descanso: cambiar la próxima serie no para el contador, no toca lo hecho y las reps son el nuevo objetivo');
  const lw = w.setNext(start('bench_press', 70), 'reps', 6);
  eq(lw.ex[0].sets.map((x) => x.reps), [6, 4, 10, 10, 10], 'descanso: cambiar una serie ligera solo cambia esa');
  eq(w.setRuns(n.ex[0].sets).map((r) => [r.n, r.set.kg]), [[1, 35], [1, 52.5], [1, 70], [2, 80]], 'resumen: cada peso en su línea');

  // R-235: el contador enseña la serie que toca, también en el descanso.
  {
    let k = start('bench_press', 70);
    const seen = [w.setNumber(k)];
    for (let i = 1; i <= 5; i++) { k = w.completeSet(k, i * 1000); seen.push(w.setNumber(k)); k = w.skipRest(k); }
    eq([seen, w.totalSets(k)], [[1, 2, 3, 4, 5, 5], 5], 'contador: 1/5 en la primera serie, 5/5 en el descanso antes de la última (y nunca 6/5)');
  }

  // Historial con varios pesos
  const lg = await import(path.join(tmp, 'log_app.mjs'));
  const fin = { started: 0, finished: 600000, restUntil: null, ex: [{ id: 'bench_press', rest: 90, cardio: false, bodyweight: false, sets: [[10, 70], [10, 72.5], [8, 75]].map(([reps, kg], i) => ({ reps, kg, done_at: i + 1 })) }] };
  const en = lg.entryFromSession(fin, '2026-11-29');
  eq(en.ex.map((x) => [x.sets, x.reps, x.kg]), [[1, 10, 70], [1, 10, 72.5], [1, 8, 75]], 'historial web: una línea por peso');
  const back = lg.parseLog(lg.toText(en, () => 'Press'), () => 'bench_press').entries;
  eq(lg.asSessions(back)[0].exercises.map((x) => x.sets.map((y) => y.weight_kg)), [[70, 72.5, 75]], 'historial web: al leerlo, un solo ejercicio con sus 3 pesos');
  const fns = { ...st('barbell'), snap: (k) => pl.snapWeight('barbell', k), fromOneRm: (e1, r) => wlib.weightFromOneRm(e1, r) };
  const S = (sets) => [{ id: 'a', date: '2026-03-01', exercises: [{ exercise_id: 'bench_press', sets: sets.map(([reps, weight_kg]) => ({ reps, weight_kg })) }] }];
  eq(prog.historyWeight('bench_press', S([[10, 70], [10, 72.5], [8, 75]]), 10, '2026-03-05', fns).kg, 72.5, 'próxima sesión: empieza en el peso más alto que cumpliste (72,5, no 75)');

  // R-233
  const rr = [{ rest_sec: 120, rest_why: 'compound' }, { rest_sec: 90, rest_why: 'light' }];
  const cut = restLib.fitRests(rr, 10, (r) => r.reduce((x, y) => x + (3 * (40 + y.rest_sec)) / 60, 0));
  eq(cut[0].rest_sec > cut[1].rest_sec, true, 'descanso: si hay que recortar, el ejercicio grande sigue descansando más');
  const allEx = [...byId.values()];
  const groupOf = (id) => byId.get(id)?.muscle_group || '';
  const bad = [];
  for (const groups of [['chest', 'shoulders', 'arms'], ['legs', 'core'], ['back', 'arms']]) for (const goal of ['strength', 'build_muscle', 'lose_fat']) for (const T of [30, 45, 60, 90, 120]) {
    const wr = (x) => { const r = restLib.planRest(byId.get(x.exercise_id), { goals: [goal], reps: x.reps, kg: x.recommended_weight_kg }); return { ...x, rest_sec: r.sec, rest_why: r.why }; };
    const gen = (ex) => wlib.generateWorkout({ groups, equipment_mode: 'full_gym', experience: 'intermediate', intensity: 'moderate', goal, exercises: allEx, exclude_ids: ex }).exercises;
    const base = wlib.GOAL_SCHEME[goal].sets;
    const est = (r) => fit.planMinutes(r, () => false, 15);
    const rows = fit.trimSets(fit.fitToDuration(gen([]).map((x) => wr({ ...x, sets: base })), T, {
      isCardio: () => false, cardioMin: 15, baseSets: base, groupOf,
      more: (taken) => { const c = gen(taken).filter((x) => !taken.includes(x.exercise_id))[0]; return c ? wr(c) : null; },
    }), T, () => false, est);
    const out = restLib.fitRests(rows, T, est);
    if (est(out) > T) bad.push(`${groups[0]}/${goal}/${T}: ${est(out).toFixed(1)} min`);
    if (out.some((x) => x.rest_sec !== wr(x).rest_sec)) bad.push(`${groups[0]}/${goal}/${T}: descanso recortado`);
    const ses = w.startSession(out, () => ({ cardio: false, bodyweight: false }), 15, 0, T);
    if (w.workLeftMin(ses) > T + 0.01) bad.push(`${groups[0]}/${goal}/${T}: la sesión cree que va tarde al empezar`);
  }
  eq(bad, [], 'descanso: 3 enfoques × 3 objetivos × 30–120 min → cabe, sin recortar descansos y sin "ir tarde" al empezar');
}

// R-237: fallos encontrados al revisar R-230…R-236, y entrenos al azar con invariantes.
{
  const w = await import(path.join(tmp, 'ws3_app.mjs'));
  const al = await import(path.join(tmp, 'autoload_app.mjs'));
  const EQ = { squat: 'barbell', rdl: 'barbell', press: 'barbell', curl: 'dumbbell', fly: 'dumbbell', row: 'machine', push_ups: 'bodyweight', plank: 'bodyweight', bike: 'machine' };
  const info = (id) => ({ cardio: id === 'bike', bodyweight: id === 'push_ups' || id === 'plank', hold: id === 'plank' });
  const snap = (id, kg) => pl.snapWeight(EQ[id], kg);
  const steps = (id) => ({ next: (kg) => pl.stepWeight(EQ[id], kg, 1), prev: (kg) => pl.stepWeight(EQ[id], kg, -1) });
  const R = (id, sets, reps, kg) => ({ exercise_id: id, sets, reps, rest_sec: 120, recommended_weight_kg: kg });
  const mk = (...rows) => ({ ...w.addWarmup(w.startSession(rows, info, 10, 0, 45), snap), adapt: 'full' });
  const show = (x) => x.ex.map((e) => `${e.id}:${e.sets.map((y) => `${y.reps}x${y.kg}${y.warm ? 'L' : ''}${y.done_at ? '*' : ''}`).join(',')}`);

  // Cambiar de ejercicio con las series ligeras pendientes (antes: 5 × 4 reps con el peso de 4 reps).
  const base = mk(R('squat', 4, 10, 70), R('rdl', 3, 10, 60));
  eq([w.pendingWork(base.ex[0]).left, w.pendingWork(base.ex[0]).set.plan], [4, 10], 'cambiar: quedan 4 series de 10 (las 2 ligeras no cuentan)');
  const one = w.skipRest(w.completeSet(base, 1000));
  eq([w.pendingWork(one.ex[0]).left, w.pendingWork(one.ex[0]).set.plan], [4, 10], 'cambiar tras 1 ligera: siguen siendo 4 × 10, no 5 × 4');
  const alt = w.exerciseFromRow(R('press', 4, 10, 50), info, 10);
  eq(show(w.rewarm(w.swapExercise(base, 0, alt), snap))[0], 'press:8x25L,4x37.5L,10x50,10x50,10x50,10x50', 'cambiar al empezar: el nuevo lleva SUS series ligeras y 4 × 10');
  eq(show(w.rewarm(w.swapExercise(one, 0, alt), snap)).slice(0, 2), ['squat:8x35L*', 'press:8x25L,4x37.5L,10x50,10x50,10x50,10x50'], 'cambiar tras 1 ligera: lo hecho se queda y el nuevo empieza suave');
  eq(show(w.rewarm(w.laterExercise(base, 0), snap)), ['rdl:8x30L,4x45L,10x60,10x60,10x60', 'squat:10x70,10x70,10x70,10x70'], 'hacerlo más tarde: las series ligeras pasan al que ahora va primero');
  let worked = base;
  for (let i = 1; i <= 3; i++) worked = w.skipRest(w.completeSet(worked, i * 1000));
  eq(show(w.rewarm(w.laterExercise(worked, 0), snap))[0], 'rdl:10x60,10x60,10x60', 'hacerlo más tarde ya trabajado con peso: sin series ligeras nuevas');

  // Libre: las reps elegidas en la primera serie son el objetivo.
  let fr = { ...w.startFree(0), adapt: 'full' };
  fr = w.setField(w.addFree(fr, w.exerciseFromRow(R('squat', 3, 10, 15), info, 10)), 'reps', 8);
  fr = al.adaptLoad(w.addSet(w.completeSet(fr, 1000)), 0, steps('squat'));
  eq([fr.ex[0].sets[1].reps, fr.loadWhy === 'down'], [8, false], 'libre: elegir 8 en vez de 10 no es fallar 2 (no baja el peso y repite 8)');

  // "Extra mile" no es ir tarde; "mismo peso" no se anuncia.
  let ex = w.addExtra({ ...mk(R('press', 1, 10, 15)), started: -60 * 60000 }, w.exerciseFromRow(R('row', 3, 10, 40), info, 10));
  ex = w.skipRest(w.completeSet(ex, 1000));
  eq([w.completeSet(ex, 2000).restWhy, (w.completeSet(ex, 2000).restUntil - 2000) / 1000], ['goal', 120], 'extra mile: descanso entero aunque el tiempo elegido ya pasó');
  let mm = mk(R('press', 3, 10, 15));
  mm = al.adaptLoad(w.completeSet(w.setField(mm, 'reps', 9), 1000), 0, steps('press'));
  eq([mm.loadWhy, mm.ex[0].sets[1].reps], [undefined, 10], 'descanso: si el peso no cambia, no se dice nada');
  for (const l of ['es', 'en', 'nl', 'fr']) ok(!('load_same' in JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n', l + '.json'), 'utf8'))), 'sin el texto "mismo peso" en ' + l);

  // Series: los ejercicios grandes nunca llevan menos que los pequeños.
  {
    const fit = await import(path.join(tmp, 'fit_app.mjs'));
    const allEx = [...byId.values()];
    const groupOf = (id) => byId.get(id)?.muscle_group || '';
    const inv = [];
    for (const groups of [['chest', 'shoulders', 'arms'], ['legs', 'core'], ['back', 'arms'], ['legs', 'chest', 'back', 'shoulders', 'core']]) for (const goal of ['strength', 'build_muscle', 'lose_fat']) for (const T of [30, 45, 60, 90]) for (let k = 0; k < 4; k++) {
      const wr = (x) => { const r = restLib.planRest(byId.get(x.exercise_id), { goals: [goal], reps: x.reps, kg: x.recommended_weight_kg }); return { ...x, rest_sec: r.sec, rest_why: r.why }; };
      const gen = (not) => wlib.generateWorkout({ groups, equipment_mode: 'full_gym', experience: 'intermediate', intensity: 'moderate', goal, exercises: allEx, exclude_ids: not, seed: 'bal' + k }).exercises;
      const base = wlib.GOAL_SCHEME[goal].sets;
      const est = (r) => fit.planMinutes(r, () => false, 15);
      let rows = fit.fitToDuration(gen([]).map((x) => wr({ ...x, sets: base })), T, { isCardio: () => false, cardioMin: 15, baseSets: base, groupOf, more: (taken) => { const c = gen(taken).filter((x) => !taken.includes(x.exercise_id))[0]; return c ? wr(c) : null; } });
      rows = fit.balanceSets(fit.trimSets(rows, T, () => false, est), T, () => false, est);
      const tag = `${groups[0]}/${goal}/${T}/${k}`;
      if (est(rows) > T) inv.push(`${tag}: no cabe (${est(rows).toFixed(1)})`);
      if (rows.some((x) => x.sets < fit.MIN_SETS)) inv.push(`${tag}: menos de ${fit.MIN_SETS} series`);
      if (rows.some((a) => rows.some((b) => a.rest_sec > b.rest_sec && a.sets < b.sets))) inv.push(`${tag}: un grande con menos series que un pequeño`);
    }
    eq(inv, [], 'series: en 192 planes, el ejercicio grande nunca lleva menos series que uno pequeño, y todo cabe');
  }

  // Entrenos al azar (reproducibles): tras CADA acción se comprueban las reglas.
  const bad = new Set();
  let actions = 0, finished = 0;
  for (let seed = 1; seed <= 600; seed++) {
    const rnd = wlib.seededRandom('r237-' + seed);
    const pick = (l) => l[Math.floor(rnd() * l.length)];
    const ids = Object.keys(EQ).sort(() => rnd() - 0.5);
    const rowOf = (id) => R(id, 2 + Math.floor(rnd() * 3), pick([5, 8, 10, 12]), info(id).bodyweight || info(id).cardio ? 0 : snap(id, 8 + rnd() * 90));
    const free = seed % 4 === 0;
    const noRaise = seed % 5 === 0;
    let st = free ? { ...w.startFree(0, 45), adapt: 'full' } : mk(...ids.slice(0, 3 + Math.floor(rnd() * 3)).map(rowOf));
    if (noRaise) st = { ...st, adapt: 'noRaise' };
    const spare = ids.slice(6);
    let now = 1000;
    const fail = (m) => bad.add(`${m} (semilla ${seed})`);
    for (let k = 0; k < 90 && !st.finished; k++) {
      const before = st;
      const doneBefore = JSON.stringify(before.ex.flatMap((e) => e.sets.filter((x) => x.done_at).map((x) => [e.id, x.reps, x.kg, x.done_at])).sort((p, q) => p[3] - q[3]));
      const c = w.current(st);
      const roll = rnd();
      let act = '';
      now += 1000;
      if (!c) {
        if (!free) { fail('plan sin terminar y sin serie'); break; }
        const left = ids.filter((id) => !st.ex.some((e) => e.id === id));
        if (st.ex.length && (roll < 0.6 || !left.length)) {
          if (st.ex.length && st.ex[st.ex.length - 1].sets.length > 6) { st = w.endNow(st, now); act = 'fin'; }
          else { const last = st.ex.length - 1; st = al.adaptLoad(w.addSet(st), last, steps(st.ex[last].id)); act = 'otra'; }
        } else if (left.length) {
          const add = w.addFree(st, w.exerciseFromRow(rowOf(left[0]), info, 10));
          st = st.ex.some((e) => e.sets.some((x) => x.warm)) ? add : w.addWarmup(add, snap);
          act = 'nuevo';
        }
      } else if (w.restLeft(st, now) > 0 && roll < 0.35) {
        const e = st.ex[c.ei], x = e.sets[c.si];
        if (rnd() < 0.5 && !e.cardio) { st = w.setNext(st, 'reps', Math.max(1, x.reps + pick([-1, 1]))); act = 'editar reps'; }
        else if (!e.bodyweight) { st = w.setNext(st, 'kg', pick([steps(e.id).next, steps(e.id).prev])(x.kg)); act = 'editar kg'; }
        if (st.restUntil !== before.restUntil) fail('editar en el descanso movió el contador');
      } else if (roll < 0.45) {
        st = w.addRest(st, 15, now); act = '+15';
      } else if (roll < 0.52) {
        st = w.rewarm(w.laterExercise(st, c.ei), snap); act = 'más tarde';
      } else if (roll < 0.58) {
        st = w.rewarm(w.moveExercise(st, Math.floor(rnd() * st.ex.length), Math.floor(rnd() * st.ex.length)), snap); act = 'mover';
      } else if (roll < 0.64 && spare.some((id) => !st.ex.some((e) => e.id === id))) {
        const cur = st.ex[c.ei];
        const id = spare.find((y) => !st.ex.some((e) => e.id === y));
        const pw = w.pendingWork(cur);
        const row = { ...rowOf(id), sets: Math.max(1, pw.left), reps: (pw.set.plan ?? pw.set.reps) || 10 };
        const bw = w.pendingWork(cur).left;
        st = w.rewarm(w.swapExercise(st, c.ei, w.exerciseFromRow(row, info, 10)), snap); act = 'cambiar';
        const nu = st.ex.find((e) => e.id === id);
        if (nu && !nu.cardio && bw > 0 && nu.sets.filter((x) => !x.warm).length !== bw) fail('cambiar: otro número de series de trabajo');
        if (nu && !nu.cardio && !nu.hold && nu.sets.some((x) => !x.warm && x.reps !== row.reps)) fail('cambiar: otras repeticiones');
      } else {
        const e0 = st.ex[c.ei];
        st = w.skipRest(st);
        if (rnd() < 0.4 && !e0.cardio && !e0.hold) st = w.setField(st, 'reps', Math.max(1, e0.sets[c.si].reps + pick([-3, -2, -1, 1, 2])));
        const did = st.ex[c.ei].sets[c.si];
        st = al.adaptLoad(w.completeSet(st, now), c.ei, steps(e0.id)); act = 'serie';
        const after = st.ex[c.ei].sets.find((x) => !x.done_at && !x.warm);
        if (after && !did.warm && !e0.bodyweight && !e0.hold && !e0.cardio) {
          const target = st.ex[c.ei].sets[c.si].plan;
          if (did.reps < target && after.kg > did.kg) fail('reps falladas y el peso sube');
          if (after.kg > steps(e0.id).next(did.kg)) fail('sube más de un escalón');
          if (noRaise && after.kg > did.kg) fail('cansado / semana ligera y el peso sube');
          if (after.reps !== (after.plan ?? after.reps)) fail('la siguiente serie no vuelve a su objetivo');
        }
      }
      actions++;
      const tot = w.totalSets(st), nSet = w.setNumber(st);
      if (tot && (nSet < 1 || nSet > tot)) fail(`contador ${nSet}/${tot} tras ${act}`);
      if (tot && !st.finished && w.current(st) && nSet !== w.doneSets(st) + 1) fail(`contador no es la serie que toca tras ${act}`);
      const doneNow = st.ex.flatMap((e) => e.sets.filter((x) => x.done_at).map((x) => [e.id, x.reps, x.kg, x.done_at])).sort((p, q) => p[3] - q[3]);
      const kept = JSON.stringify(doneNow.slice(0, JSON.parse(doneBefore).length));
      if (kept !== doneBefore) fail(`lo hecho cambió tras ${act}`);
      for (const e of st.ex) {
        if (!e.sets.length) fail(`ejercicio sin series tras ${act}`);
        for (const x of e.sets) if (!e.bodyweight && x.kg > 0 && Math.abs(snap(e.id, x.kg) - x.kg) > 0.01) fail(`peso que no existe: ${e.id} ${x.kg} tras ${act}`);
      }
      if (st.ex.filter((e) => e.sets.some((x) => x.warm && !x.done_at)).length > 1) fail(`series ligeras en dos ejercicios tras ${act}`);
      if (['más tarde', 'mover', 'cambiar'].includes(act)) {
        const firstW = st.ex.findIndex((e) => !e.bodyweight && !e.cardio && !e.hold && w.pendingWork(e).left > 0);
        const warmE = st.ex.findIndex((e) => e.sets.some((x) => x.warm && !x.done_at));
        if (warmE >= 0 && warmE !== firstW) {
          const started = st.ex.some((e) => !e.bodyweight && e.sets.some((x) => x.done_at && !x.warm));
          if (!started) fail(`series ligeras en un ejercicio posterior tras ${act}`);
        }
      }
    }
    if (st.finished) finished++;
  }
  ok(actions > 10000 && finished > 200, `al azar: 600 entrenos, ${actions} acciones, ${finished} terminados`);
  eq([...bad].slice(0, 8), [], 'al azar: contador, pesos reales, series ligeras, lo hecho y el descanso, siempre coherentes');
}

// R-216: semana de descarga sugerida.
{
  const dTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/deload.ts'), 'utf8');
  fs.writeFileSync(path.join(tmp, 'deload_app.mjs'), ts.transpileModule(dTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from '\.\/gym'/g, "from './gym_app.mjs'"));
  const dl = await import(path.join(tmp, 'deload_app.mjs'));
  const day = (n) => new Date(Date.UTC(2026, 2, 30) - n * 86400000).toISOString().slice(0, 10);
  const S = (n, id, kg) => ({ id: 's' + n + id, date: day(n), exercises: [{ exercise_id: id, sets: [{ reps: 5, weight_kg: kg }] }] });
  // 3 entrenos por semana durante 7 semanas, pesos estables → racha.
  const streak = [];
  for (let w = 1; w <= 7; w++) for (const d of [0, 2, 4]) streak.push(S(w * 7 - d - 1, 'bench_press', 80));
  eq(dl.deloadAdvice(streak, day(0))?.why, 'streak', 'descarga: 6+ semanas duras seguidas → sugerida');
  const drop = [S(2, 'bench_press', 70), S(3, 'back_squat', 90), S(9, 'bench_press', 70), S(20, 'bench_press', 80), S(22, 'back_squat', 100), S(25, 'bench_press', 80)];
  eq(dl.deloadAdvice(drop, day(0)), { why: 'drop', n: 2 }, 'descarga: el 1RM baja ≥ 5 % en 2 ejercicios → sugerida');
  const light = [...streak.filter((x) => x.date < day(7)), ...[]];
  eq(dl.deloadAdvice(light.filter((x) => !(x.date >= day(13) && x.date < day(6))), day(0)), null, 'descarga: si la semana pasada ya fue ligera, nada');
  eq(dl.deloadAdvice(streak.slice(0, 5), day(0)), null, 'descarga: con pocos entrenos, nada');
  eq(dl.applyDeload([{ sets: 4, recommended_weight_kg: 100 }, { sets: 2, recommended_weight_kg: 20 }]), [{ sets: 3, recommended_weight_kg: 90 }, { sets: 2, recommended_weight_kg: 18 }], 'descarga: una serie menos (mín. 2) y −10 % de peso');
}

// R-219: curl predicador / barra Z: total y discos sobre una barra Z típica de 10 kg.
{
  const ez = pl.loadFor('other', 20, 'Preacher Curls');
  eq([ez.kind, ez.bar, ez.perSide, ez.total, ez.ez], ['barbell', 10, [5], 20, true], 'curl predicador 20 kg: barra Z típica 10 kg + 5 por lado');
  eq(pl.loadFor('barbell', 15, 'Biceps Curls With SZ-bar').perSide, [2.5], 'curl con barra Z 15 kg: 2,5 por lado');
  eq(pl.loadFor('dumbbell', 10, 'Single-arm Preacher Curl').kind, 'dumbbell', 'predicador a una mano: sigue siendo mancuerna');
  eq(pl.snapWeight('other', 7, 'Preacher Curls'), 10, 'predicador: nunca menos que la barra Z');
}

// R-220: entreno libre (sin plan, sobre la marcha).
{
  const sTs4 = fs.readFileSync(path.join(ROOT, 'app/src/lib/webSession.ts'), 'utf8');
  fs.writeFileSync(path.join(tmp, 'ws4_app.mjs'), ts.transpileModule(sTs4, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from '\.\/rest'/g, "from './rest_app.mjs'"));
  const w4 = await import(path.join(tmp, 'ws4_app.mjs'));
  let s = w4.startFree(1000, 45);
  eq([s.ex.length, w4.current(s), s.finished], [0, null, null], 'libre: empieza vacío, sin terminar');
  const ex = w4.exerciseFromRow({ exercise_id: 'bench_press', sets: 3, reps: 8, rest_sec: 120, recommended_weight_kg: 60 }, () => ({ cardio: false, bodyweight: false }), 10);
  s = w4.addFree(s, ex);
  eq(s.ex[0].sets.length, 1, 'libre: el ejercicio entra con una serie');
  s = w4.completeSet(s, 2000);
  eq([s.finished, w4.current(s), (s.restUntil - 2000) / 1000], [null, null, 120], 'libre: tras la serie no termina; descanso del ejercicio y a elegir');
  s = w4.addSet(s);
  eq([s.ex[0].sets.length, s.ex[0].sets[1].kg, w4.current(s)], [2, 60, { ei: 0, si: 1 }], 'libre: "Otra serie" con el mismo peso');
  s = w4.endNow(w4.completeSet(s, 3000), 4000);
  eq(s.finished, 4000, 'libre: Terminar cierra el entreno');
}

// session-save.ts: solo las series HECHAS se guardan (también cardio por minutos).
const ssTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/session-save.ts'), 'utf8');
const ssOut = ts.transpileModule(ssTs, { compilerOptions: { module: ts.ModuleKind.ES2020, target: ts.ScriptTarget.ES2020 } });
fs.writeFileSync(path.join(tmp, 'session_save_app.mjs'), ssOut.outputText.replace(/from '\.\/gym'/g, "from './gym_app.mjs'"));
const ss = await import(path.join(tmp, 'session_save_app.mjs'));
const doneOnly = ss.completedExercises([
  { exercise_id: 'bench_press', sets: [{ reps: 8, weight_kg: 50, done: true }, { reps: 8, weight_kg: 50 }] },
  { exercise_id: 'curl', sets: [{ reps: 12, weight_kg: 12 }] },
  { exercise_id: 'run', sets: [{ reps: 0, weight_kg: 0, duration_min: 20, done: true }] },
], []);
eq(doneOnly.map((e) => [e.exercise_id, e.sets.length]), [['bench_press', 1], ['run', 1]], 'completedExercises: fuera las series sin hacer; el cardio hecho cuenta');
const withPostponed = ss.completedExercises(
  [{ exercise_id: 'curl', sets: [{ reps: 12, weight_kg: 12, done: true }] }],
  [{ exercise_id: 'bench_press', reason: 'busy', attempts: 0, sets: [{ reps: 8, weight_kg: 50, done: true }, { reps: 8, weight_kg: 50, done: true }, { reps: 8, weight_kg: 50 }] }],
);
eq(withPostponed.map((e) => [e.exercise_id, e.sets.length]), [['curl', 1], ['bench_press', 2]], 'completedExercises: las series hechas de un ejercicio aplazado se guardan');
const sessSrc = fs.readFileSync(path.join(ROOT, 'app/src/screens/SessionScreen.tsx'), 'utf8');
eq(/completedExercises\(draft, postponed\)/.test(sessSrc), true, 'SessionScreen guarda también los aplazados (completedExercises(draft, postponed))');

const todayISO = web.todayISO;
const mk = (id, date, exercises, extra = {}) => ({
  id, date,
  exercises: exercises.map(([exercise_id, sets]) => ({ exercise_id, sets })),
  ...extra,
});
const S1 = mk('s1', todayISO(-8), [['bench_press', [{ reps: 5, weight_kg: 100 }, { reps: 5, weight_kg: 100 }]]], { body_weight_kg: 82 });
const S2 = mk('s2', todayISO(-1), [['bench_press', [{ reps: 10, weight_kg: 80 }]], ['back_squat', [{ reps: 8, weight_kg: 140 }]]], { body_weight_kg: 81.5 });

function approx(a, b, msg) {
  ok(Math.abs(a - b) < 1e-9, msg + (Math.abs(a - b) < 1e-9 ? '' : ` — esperado ${b}, recibido ${a}`));
}
approx(web.oneRm(100, 10), 100 * (1 + 10 / 30), 'oneRm(100,10) Epley');
eq(web.oneRm(0, 10), 0, 'oneRm peso 0');
eq(web.oneRm(100, 0), 0, 'oneRm reps 0');
eq(web.sessionVolume(S2), 80 * 10 + 140 * 8, 'sessionVolume(S2)=1920');
eq(web.sessionSets(S2), 2, 'sessionSets(S2)=2');

// weekStart: lunes de la semana actual
const ws = new Date(web.weekStart(todayISO(0)) + 'T00:00:00Z');
eq(ws.getUTCDay(), 1, 'weekStart devuelve lunes');
eq(ws.getTime() <= new Date(todayISO(0) + 'T00:00:00Z').getTime() && new Date(todayISO(0) + 'T00:00:00Z').getTime() - ws.getTime() <= 6 * 86400000, true, 'weekStart dentro de los últimos 7 días');

const wk = web.weeklyVolume([S1, S2], 4);
eq(wk.length, 4, 'weeklyVolume: 4 semanas');
eq(wk.reduce((a, w) => a + w.volume, 0), 1920 + 1000, 'weeklyVolume: volumen total 2920');
eq(wk.reduce((a, w) => a + w.sessions, 0), 2, 'weeklyVolume: 2 sesiones');

eq(web.streakDays([mk('a', todayISO(0), [['x', [{ reps: 1, weight_kg: 1 }]]]), mk('b', todayISO(-1), [['x', [{ reps: 1, weight_kg: 1 }]]]), mk('c', todayISO(-2), [['x', [{ reps: 1, weight_kg: 1 }]]])]), 3, 'streakDays=3 (hoy, ayer, anteayer)');
eq(web.streakDays([]), 0, 'streakDays vacío=0');

const prs = web.newPrs(S2, [S1, S2]);
eq(prs.length, 1, 'newPrs: 1 PR (squat nuevo, bench no supera 1RM previo)');
eq(prs[0].exercise_id, 'back_squat', 'newPrs: ejercicio=back_squat');
eq(prs[0].one_rm, Math.round(140 * (1 + 8 / 30) * 10) / 10, 'newPrs: 1RM=177.3');

const gt = web.groupTotals([S2], ALL.exercises, 7);
eq(Object.keys(gt), ['legs', 'chest'], 'groupTotals ordenado (legs>chest)');
eq(gt.legs, 1120, 'groupTotals legs=1120');
eq(gt.chest, 800, 'groupTotals chest=800');

eq(web.latestWeight([S1, S2]), 81.5, 'latestWeight=81.5');
eq(web.weightTrend([S1, S2]).length, 2, 'weightTrend: 2 puntos');

const found = web.searchExercises(ALL.exercises, 'squ', 'all', 'all');
ok(found.some((e) => e.id === 'back_squat'), 'searchExercises encuentra back_squat con "squ"');
eq(web.searchExercises(ALL.exercises, '', 'cardio', 'all').every((e) => e.muscle_group === 'cardio'), true, 'filtro por grupo=cardio');
ok(web.searchExercises(ALL.exercises, 'press', 'chest', 'barbell').every((e) => e.muscle_group === 'chest' && e.equipment === 'barbell'), true, 'filtro grupo+equipo');
ok(web.searchExercises(ALL.exercises, 'BENCH', 'all', 'all').some((e) => e.id === 'bench_press'), true, 'búsqueda case-insensitive');
// R-185: búsqueda en los 4 idiomas, sin tildes y por palabras.
for (const [q, id] of [['press banca', 'bench_press'], ['elevacion lateral', 'lateral_raises'], ['bankdrukken', 'bench_press'], ['développé couché', 'bench_press'], ['sentadilla', 'back_squat']]) {
  const r = web.searchExercises(ALL.exercises, q, 'all', 'all');
  ok(r.some((e) => e.id === id), `R-185: "${q}" encuentra ${id}`);
}

const norm = web.normalizeSession({ id: 'n1', date: todayISO(0), exercises: [{ exercise_id: 'bench_press', sets: [{ reps: 0, weight_kg: 0 }, { reps: 10.4, weight_kg: 100.456 }] }] });
eq(norm.exercises[0].sets.length, 1, 'normalizeSession descarta sets vacíos');
eq(norm.exercises[0].sets[0].reps, 10, 'normalizeSession redondea reps');
eq(norm.exercises[0].sets[0].weight_kg, 100.46, 'normalizeSession redondea peso a 2 dec');
let threw = false;
try { web.normalizeSession({ date: todayISO(0), exercises: [] }); } catch { threw = true; }
ok(threw, 'normalizeSession lanza sin ejercicios');

eq(web.sortByDate([S1, S2]).map((s) => s.id), ['s2', 's1'], 'sortByDate más reciente primero');

// ------------------------------------------- Fase 12: cardio + valoración
section('Fase 12 — cardio, valoración y calorías');
const CARDIO = { id: 'c', date: todayISO(0), created_at: '2026-11-15T10:00:00.000Z', energy: 4, feeling: 9,
  exercises: [{ exercise_id: 'run_treadmill', sets: [{ reps: 0, weight_kg: 0, duration_min: 25.04, distance_km: 4.256, intensity: 'hard' }, { reps: 0, weight_kg: 0 }] }] };
const nc = web.normalizeSession(CARDIO);
eq(nc.exercises[0].sets.length, 1, 'normalizeSession conserva la serie de cardio y descarta la vacía');
eq(nc.exercises[0].sets[0].duration_min, 25, 'cardio: minutos redondeados a 1 decimal');
eq(nc.exercises[0].sets[0].distance_km, 4.26, 'cardio: km redondeados a 2 decimales');
eq(nc.exercises[0].sets[0].intensity, 'hard', 'cardio: intensidad conservada');
eq(nc.energy, 4, 'valoración: energía 1–5 conservada');
eq(nc.feeling, undefined, 'valoración: fuera de rango (9) se descarta');
eq('energy' in norm, false, 'sesión sin valoración no añade campos');
eq(web.sessionCardioMinutes(nc), 25, 'sessionCardioMinutes');

const energyTs = fs.readFileSync(path.join(ROOT, 'app/src/lib/energy.ts'), 'utf8');
const energyJs = ts.transpileModule(energyTs, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const energyMod = { exports: {} };
new Function('module', 'exports', energyJs)(energyMod, energyMod.exports);
const E = energyMod.exports;
// Mifflin-St Jeor: hombre 80 kg, 180 cm, 30 años → 10·80 + 6,25·180 − 5·30 + 5 = 1780
eq(Math.round(E.mifflinStJeor(80, 180, 30, 'male')), 1780, 'Mifflin-St Jeor hombre (1780)');
eq(Math.round(E.mifflinStJeor(60, 165, 30, 'female')), 1320, 'Mifflin-St Jeor mujer (1320,25 → 1320)');
eq(E.activityFromTraining(0, 0).factor, 1.2, 'actividad: sin sesiones → sedentaria ×1,2');
eq(E.activityFromTraining(12, 0).factor, 1.55, 'actividad: 3 sesiones/semana → moderada ×1,55');
eq(E.activityFromTraining(8, 600).factor, 1.55, 'actividad: 2/semana + 150 min cardio/semana → moderada');
const est = E.estimateEnergy({ weight_kg: 80, height_cm: 180, birth_year: 1996, sex: 'male', sessions_28d: 12, cardio_min_28d: 0, year: 2026 });
eq(est && est.tdee, Math.round(1780 * 1.55), 'TDEE = BMR × factor');
eq(E.estimateEnergy({ weight_kg: 80, height_cm: null, birth_year: 1996, sessions_28d: 0, cardio_min_28d: 0 }), null, 'sin altura → sin cálculo');
eq(E.cardioKcal(30, 70, 'moderate'), 245, 'kcal cardio: MET 7 × 70 kg × 0,5 h = 245');

// ------------------------------------------------- Fase 16: copia de seguridad
section('Fase 16 — copia de seguridad completa (store.backupJson / parseBackup / restore)');
{
  const storeTs = fs.readFileSync(path.join(ROOT, 'app/src/store.ts'), 'utf8');
  const storeJs = ts.transpileModule(storeTs, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mem = new Map();
  const AS = {
    getItem: async (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: async (k, v) => void mem.set(k, v),
    removeItem: async (k) => void mem.delete(k),
  };
  const photos = new Map();
  let home = null;
  const stubs = {
    '@react-native-async-storage/async-storage': { __esModule: true, default: AS },
    './lib/merged-ids': { currentExerciseId: (id) => ({ squats: 'back_squat' })[id] || id },
    './lib/sessionPhotos': {
      deletePhotos: async (ids) => ids.forEach((i) => photos.delete(i)),
      deleteAllPhotos: async () => photos.clear(),
      exportPhotos: async (ids) => Object.fromEntries(ids.filter((i) => photos.has(i)).map((i) => [i, photos.get(i)])),
      importPhotos: async (m) => { for (const [k, v] of Object.entries(m)) photos.set(k, v); return Object.keys(m).length; },
    },
    './lib/homePhoto': { loadHomePhoto: async () => home, saveHomePhoto: async (u) => void (home = u) },
    './lib/appSession': (() => {
      const js = ts.transpileModule(fs.readFileSync(path.join(ROOT, 'app/src/lib/appSession.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
      const m = { exports: {} };
      new Function('module', 'exports', 'require', js)(m, m.exports, () => ({}));
      return m.exports;
    })(),
  };
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', storeJs)(mod, mod.exports, (n) => {
    if (!(n in stubs)) throw new Error('stub falta: ' + n);
    return stubs[n];
  });
  const S = mod.exports;
  const sess = { id: 's1', date: '2026-11-10', exercises: [{ exercise_id: 'squats', sets: [{ reps: 5, weight_kg: 80, done: true }] }], photos: ['p1'], comments: [{ id: 'c1', text: 'ok', at: '2026-11-10T10:00:00Z' }] };
  await S.store.addSession(sess);
  await S.store.logWeight(80, '2026-11-10');
  photos.set('p1', 'data:image/jpeg;base64,AAAA');
  home = 'data:image/jpeg;base64,BBBB';
  const json = await S.store.backupJson();
  const b = S.parseBackup(json);
  ok(b && b.version === S.BACKUP_VERSION, 'la copia se lee (versión ' + S.BACKUP_VERSION + ')');
  eq(b && Object.keys(b.photos), ['p1'], 'la copia lleva las fotos del diario');
  eq(b && b.home_photo, 'data:image/jpeg;base64,BBBB', 'la copia lleva la foto de Inicio');
  await S.store.clearAll(); home = null;
  eq((await S.store.sessions()).length, 0, 'tras borrar todo no queda nada');
  const n = await S.store.restore(b);
  eq(n, 1, 'restaurar devuelve 1 sesión');
  const back = await S.store.all();
  eq(back.sessions[0].exercises[0].exercise_id, 'back_squat', 'restaurar migra ids fusionados (squats → back_squat)');
  eq(back.sessions[0].comments.length, 1, 'restaurar conserva los comentarios');
  eq(back.profile.weight_entries, [{ date: '2026-11-10', value: 80 }], 'restaurar conserva el peso corporal');
  eq(photos.get('p1'), 'data:image/jpeg;base64,AAAA', 'restaurar devuelve la foto con su id');
  eq(home, 'data:image/jpeg;base64,BBBB', 'restaurar devuelve la foto de Inicio');
  eq(S.parseBackup('no es json'), null, 'rechaza texto que no es JSON');
  eq(S.parseBackup(JSON.stringify({ app: 'otra', version: 1, sessions: [], profile: {} })), null, 'rechaza la copia de otra app');
  eq(S.parseBackup(JSON.stringify({ app: 'fittrack', version: 99, sessions: [], profile: {} })), null, 'rechaza una versión más nueva');
  const v1 = S.parseBackup(JSON.stringify({ app: 'fittrack', version: 1, exported_at: 'x', sessions: [sess, null, 7], profile: { benchmarks: [] } }));
  ok(v1 && v1.sessions.length === 1 && Object.keys(v1.photos).length === 0, 'acepta la exportación vieja (v1, sin fotos) y filtra entradas rotas');
  ok(/^fittrack-backup-\d{4}-\d{2}-\d{2}\.json$/.test(S.backupFileName(new Date(2026, 0, 5))), 'nombre del archivo: fittrack-backup-AAAA-MM-DD.json');
  eq(S.backupFileName(new Date(2026, 0, 5)), 'fittrack-backup-2026-01-05.json', 'fecha con ceros');
}

// ------------------------------------------- R-190: la sesión de la web en la app
section('R-190 — sesión de la web en la app: guardar, importar de la web sin borrar');
{
  const js = ts.transpileModule(fs.readFileSync(path.join(ROOT, 'app/src/lib/appSession.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const m = { exports: {} };
  new Function('module', 'exports', 'require', js)(m, m.exports, () => ({}));
  const A = m.exports;
  const ws = {
    started: 0, restUntil: null, finished: 120000,
    ex: [
      { id: 'bench', rest: 90, cardio: false, bodyweight: false, sets: [{ reps: 10, kg: 40, done_at: 1 }, { reps: 8, kg: 42.5, done_at: 2 }, { reps: 8, kg: 42.5 }] },
      { id: 'push_ups', rest: 60, cardio: false, bodyweight: true, sets: [{ reps: 15, kg: 20, done_at: 3 }] },
      { id: 'run', rest: 0, cardio: true, bodyweight: true, sets: [{ reps: 0, kg: 0, min: 15, done_at: 4 }] },
      { id: 'fly', rest: 60, cardio: false, bodyweight: false, sets: [{ reps: 12, kg: 10 }] },
      { id: 'bench', rest: 90, cardio: false, bodyweight: false, sets: [{ reps: 6, kg: 45, done_at: 5 }] },
    ],
  };
  const exs = A.wsExercises(ws);
  eq(exs.map((e) => [e.exercise_id, e.sets.length]), [['bench', 3], ['push_ups', 1], ['run', 1]], 'wsExercises: solo lo hecho; el mismo ejercicio se une');
  eq([exs[1].sets[0].weight_kg, exs[2].sets[0].duration_min, exs[0].sets.every((x) => x.done)], [0, 15, true], 'sin carga = 0 kg; cardio en minutos; todo marcado como hecho');
  eq(A.wsMinutes(ws, 0), 2, 'wsMinutes: duración de la sesión');
  const entry = { date: '2026-11-21', min: 52, extra: true, ex: [{ id: 'bench', sets: 3, reps: 10, kg: 42.5 }, { id: 'run', sets: 1, reps: 0, kg: 0, min: 15 }] };
  const s1 = A.sessionFromEntry(entry, 'x1');
  eq([s1.date, s1.duration_min, s1.extra_mile, s1.exercises[0].sets.length, s1.exercises[0].sets[2], s1.exercises[1].sets[0].duration_min], ['2026-11-21', 52, true, 3, { reps: 10, weight_kg: 42.5, done: true }, 15], 'sessionFromEntry: entreno de la web → sesión de la app');
  const old = { id: 'o', date: '2026-11-10', exercises: [{ exercise_id: 'squat', sets: [{ reps: 5, weight_kg: 80 }] }] };
  const add = A.newImports([old, s1], [A.sessionFromEntry(entry, 'x2'), A.sessionFromEntry({ ...entry, date: '2026-11-22' }, 'x3'), A.sessionFromEntry({ ...entry, date: '2026-11-22' }, 'x4')]);
  eq(add.map((x) => x.id), ['x3'], 'newImports: lo ya importado y lo repetido se salta');
  // store.importSessions / putSession: no borra nada.
  const storeJs = ts.transpileModule(fs.readFileSync(path.join(ROOT, 'app/src/store.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mem = new Map();
  const AS = { getItem: async (k) => (mem.has(k) ? mem.get(k) : null), setItem: async (k, v) => void mem.set(k, v), removeItem: async (k) => void mem.delete(k) };
  const stubs = {
    '@react-native-async-storage/async-storage': { __esModule: true, default: AS },
    './lib/merged-ids': { currentExerciseId: (id) => id },
    './lib/sessionPhotos': { deletePhotos: async () => {}, deleteAllPhotos: async () => {}, exportPhotos: async () => ({}), importPhotos: async () => 0 },
    './lib/homePhoto': { loadHomePhoto: async () => null, saveHomePhoto: async () => {} },
    './lib/appSession': A,
  };
  const sm = { exports: {} };
  new Function('module', 'exports', 'require', storeJs)(sm, sm.exports, (n) => stubs[n]);
  const S = sm.exports;
  await S.store.addSession(old);
  const added = await S.store.importSessions([A.sessionFromEntry(entry, 'i1'), A.sessionFromEntry(entry, 'i2')]);
  const again = await S.store.importSessions([A.sessionFromEntry(entry, 'i3')]);
  eq([added.length, again.length, (await S.store.sessions()).length], [1, 0, 2], 'importSessions: añade sin borrar el historial y sin duplicados');
  await S.store.putSession({ ...old, duration_min: 40 });
  await S.store.putSession({ id: 'n', date: '2026-11-23', exercises: [] });
  eq([(await S.store.sessions()).length, (await S.store.sessions()).find((x) => x.id === 'o').duration_min], [3, 40], 'putSession: sustituye por id (Extra mile) o añade');
  // R-196: objetivos del día y datos de Salud se guardan con la sesión.
  await S.store.putSession({ id: 'g1', date: '2026-11-24', goals: ['build_muscle', 'abs'], exercises: [] });
  const g1 = await S.store.updateSession('g1', { health: { saved: true, avg_hr: 128, max_hr: 161, kcal: 410 } });
  eq([g1.goals, g1.health.avg_hr, g1.health.kcal], [['build_muscle', 'abs'], 128, 410], 'sesión con varios objetivos y pulso/calorías de Salud');
  await S.store.deleteSession('g1');
  await S.store.deleteSession('i1');
  eq((await S.store.sessions()).map((x) => x.id).sort(), ['n', 'o'], 'borrar un entreno concreto deja el resto');
}

// ------------------------------------------------------------- typecheck
section('typecheck — tsc --noEmit (app/)');
let tscOk = true;
try {
  const outTsc = execFileSync(
    process.execPath,
    [path.join(ROOT, 'app/node_modules/typescript/bin/tsc'), '--noEmit'],
    { cwd: path.join(ROOT, 'app'), stdio: 'pipe' },
  );
  ok(String(outTsc).trim() === '', 'tsc sin salida');
} catch (e) {
  tscOk = false;
  console.error('  tsc output:\n' + (e.stdout ? e.stdout.toString() : '') + (e.stderr ? e.stderr.toString() : ''));
}
ok(tscOk, 'tsc --noEmit exit 0');

// ------------------------------------------------------------------ fin
console.log('\n' + (checks - failures) + '/' + checks + ' comprobaciones OK');
if (failures) {
  console.error('RESULTADO: ' + failures + ' FALLOS');
  process.exit(1);
}
console.log('RESULTADO: 0 FALLOS');
} // fin main

main().catch((e) => {
  console.error('TEST_HARNESS_FAIL', e && e.stack ? e.stack.slice(0, 800) : e);
  process.exit(1);
});
