// Prueba de principio a fin en pantalla (R-237): sirve para la app y para la web
// (mismo código). No es un pase de capturas: si algo no cuadra, lanza un error.
//   node app/qa/shots/shoot.js <dist> <salida> --size 375x667 --scenario app/qa/shots/scenario-flow.js
// Comprueba en CADA pantalla: contador = serie que toca (N/N en el descanso antes de
// la última), sin "Siguiente: Serie…", sin claves de texto sin traducir, nada fuera
// de la pantalla y ningún número pisando los botones − / +.
const path = require('path');
const I18N = Object.fromEntries(['es', 'en', 'nl', 'fr'].map((l) => [l, require(path.join(__dirname, '../../src/i18n-data', l + '.json'))]));

module.exports = async ({ load, shot, tap, tapLabel, sleep, evaluate, base, DATA }) => {
  // El ancho de verdad (tras cargar). No `innerWidth`: en móvil, si algo se sale, Chrome
  // aleja la vista, `innerWidth` crece y el fallo no se vería.
  let w = 0;
  const body = () => evaluate('document.body.innerText');
  const has = async (t) => (await body()).toLowerCase().includes(t.toLowerCase());
  const hasLabel = (l) => evaluate(`[...document.querySelectorAll('[aria-label]')].some((e) => e.getAttribute('aria-label').startsWith(${JSON.stringify(l)}) && e.getBoundingClientRect().width > 0)`);
  const fail = async (m) => { await shot(`flow-${w}-FALLO`); throw new Error(`${m}\n--- pantalla ---\n${(await body()).slice(0, 600)}`); };
  let T = I18N.es;
  let checks = 0;

  const counter = async () => { const m = /(\d+)\/(\d+) (?:series|sets|séries)/i.exec(await body()); return m ? [Number(m[1]), Number(m[2])] : null; };
  /** Reglas que valen en cualquier pantalla de la sesión. */
  const sane = async (where) => {
    const t = await body();
    const raw = /\b(?:ws|load|rest|web|app|free|hold|chg)_[a-z0-9_]+\b/.exec(t);
    if (raw) await fail(`${where}: texto sin traducir "${raw[0]}"`);
    const next = T.ws_next.replace('{{what}}', '') + T.ws_set_of.split('{{')[0];
    if (t.includes(next)) await fail(`${where}: sale "${next}…"`);
    const over = await evaluate(`Math.max(0, ...[...document.querySelectorAll('#root *')].filter((e) => e.getClientRects().length).map((e) => { const r = document.createRange(); if (e.children.length || !(e.textContent || '').trim()) return 0; r.selectNodeContents(e); const q = r.getBoundingClientRect(); return Math.max(q.right - document.documentElement.clientWidth, -q.left); }), document.scrollingElement.scrollWidth - document.documentElement.clientWidth)`);
    if (over > 1) await fail(`${where}: se sale ${over} px por la derecha`);
    // Cada − / +: dentro de la pantalla y sin que el número los pise.
    const hit = await evaluate(`(() => {
      const L = (p) => [...document.querySelectorAll('[aria-label]')].filter((e) => e.getAttribute('aria-label').startsWith(p + ' ') && e.getBoundingClientRect().width > 0);
      const minus = L(${JSON.stringify(T.ws_less)}), plus = L(${JSON.stringify(T.ws_more)});
      for (let i = 0; i < Math.min(minus.length, plus.length); i++) {
        const a = minus[i].getBoundingClientRect(), b = plus[i].getBoundingClientRect();
        if (a.left < 0 || b.right > document.documentElement.clientWidth) return 'botón fuera: ' + plus[i].getAttribute('aria-label');
        const row = minus[i].parentElement;
        const leaves = [...row.querySelectorAll('*')].filter((e) => !e.children.length && (e.textContent || '').trim());
        for (const e of leaves) {
          const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect();
          if (q.left < a.right - 1 || q.right > b.left + 1) return 'número sobre el botón: ' + e.textContent + ' (' + Math.round(q.left) + '–' + Math.round(q.right) + ' entre ' + Math.round(a.right) + ' y ' + Math.round(b.left) + ')';
        }
      }
      return '';
    })()`);
    if (hit) await fail(`${where}: ${hit}`);
    checks++;
  };
  const resting = () => hasLabel(T.rest_skip_a11y);
  const value = (unit) => evaluate(`(() => { const e = [...document.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label').startsWith(${JSON.stringify(T.ws_less)} + ' ' + ${JSON.stringify(unit)}) && x.getBoundingClientRect().width > 0); return e ? e.parentElement.innerText.split('\\n')[0] : null; })()`);
  /** Da por hecha la serie actual, sea del tipo que sea. */
  const doSet = async () => {
    if (await has(T.ws_set_done)) return tap(T.ws_set_done);
    const start = T.hold_start.split('{{')[0];
    if (await has(start)) { await tap(start, { prefix: true }); await sleep(1200); return tap(T.hold_done); }
    return tap(T.ws_done);
  };

  /** Hace el entreno entero comprobando el contador en cada serie y cada descanso. */
  const whole = async (label) => {
    let [n, total] = (await counter()) || [];
    if (n !== 1) await fail(`${label}: empieza en ${n}/${total}`);
    for (let i = 1; i <= total; i++) {
      const c = await counter();
      if (!c || c[0] !== i || c[1] !== total) await fail(`${label}: serie ${i}, el contador dice ${c}`);
      await sane(`${label}, serie ${i}`);
      await doSet();
      await sleep(350);
      if (i === total) break;
      if (!(await resting())) await fail(`${label}: no hay descanso tras la serie ${i}`);
      const r = await counter();
      if (!r || r[0] !== i + 1 || r[1] !== total) await fail(`${label}: descanso tras la ${i}, el contador dice ${r} y debería ser ${i + 1}/${total}`);
      await sane(`${label}, descanso ${i}`);
      if (i === total - 1) await shot(`flow-${w}-${label}-descanso-final`);
      await tapLabel(T.rest_skip_a11y);
      await sleep(250);
    }
    if (!(await has(T.checkin_title))) await fail(`${label}: no sale el resumen`);
    await sane(`${label}, resumen`);
    console.log(`ok ${label}: ${total} series, de 1/${total} a ${total}/${total}`);
  };

  // ---------- 1. Entreno con plan, de la primera a la última serie ----------
  const app = { ...base, 'fittrack.data.v1': DATA };
  await load(app);
  await sleep(600);
  w = await evaluate('document.documentElement.clientWidth');
  console.log('ancho', w, '· innerWidth', await evaluate('innerWidth'));
  const isApp = await has(I18N.es.web_create);
  T = isApp ? I18N.es : I18N.en;
  const fresh = async () => {
    await load(isApp ? app : {});
    await sleep(600);
    if (!isApp) await tap('60 kg');
    await tap(T.web_create);
    await sleep(700);
    await tap(T.web_start || T.ws_start || 'Start workout').catch(() => tap(isApp ? 'Empezar entreno' : 'Start workout'));
    await sleep(600);
  };
  await fresh();
  await whole(isApp ? 'app' : 'web');

  // ---------- 2. Cambiar de ejercicio tras una serie ligera ----------
  for (let tryN = 0; tryN < 6; tryN++) {
    await fresh();
    const first = await value('reps');
    if (first !== '8') continue; // este plan no empieza con series ligeras
    await doSet();
    await sleep(300);
    await tapLabel(T.rest_skip_a11y);
    await sleep(300);
    if ((await value('reps')) !== '4') await fail(`la segunda serie ligera pide ${await value('reps')} reps, no 4`);
    await tap(T.chg_button);
    await sleep(1200);
    await shot(`flow-${w}-cambiar`);
    // Las opciones enseñan reps de trabajo ("10 reps · …"), nunca las 4 de la serie ligera.
    const t = await body();
    if (/(^|\n)4 reps/.test(t)) await fail('cambiar: las opciones piden 4 repeticiones');
    console.log('ok cambiar: tras una serie ligera, las opciones usan las repeticiones del plan');
    break;
  }

  // ---------- 3. Pesos largos en pantallas pequeñas ----------
  if (isApp) {
    const now = Date.now();
    const ex = (id, sets) => ({ id, rest: 120, cardio: false, bodyweight: false, sets });
    const S = (reps, kg, done) => ({ reps, plan: 10, kg, ...(done ? { done_at: now - 5000 } : {}) });
    const ws = (exs, extra = {}) => ({ kind: 'training', id: 'flow', ws: { started: now - 600000, restUntil: now + 110000, finished: null, adapt: 'full', ex: exs, ...extra } });
    for (const lang of ['es', 'nl', 'fr', 'en']) {
      T = I18N[lang];
      const l = { ...app, 'fittrack.lang': lang };
      await load({ ...l, 'fittrack.wsactive.v1': ws([ex('back_squat', [S(10, 100, true), S(10, 102.5), S(10, 102.5)])], { loadWhy: 'up' }) });
      await sleep(900);
      if (!(await has(T.load_up))) await fail(`${lang}: no dice que sube el peso`);
      await sane(`${lang}: descanso con 102,5 kg`);
      await shot(`flow-${w}-${lang}-102`);
      // Otro ejercicio, con mancuernas ("kg por mano" ocupa dos líneas) y nombre una sola vez.
      await load({ ...l, 'fittrack.wsactive.v1': ws([ex('back_squat', [S(10, 100, true)]), ex('shoulder_press_dumbbells', [S(10, 22), S(10, 22)])]) });
      await sleep(900);
      await sane(`${lang}: descanso con otro ejercicio`);
      await shot(`flow-${w}-${lang}-otro`);
    }
    console.log('ok pesos largos y "kg por mano" en 4 idiomas');
  }
  console.log(`ok total: ${checks} pantallas comprobadas a ${w} px`);
};
