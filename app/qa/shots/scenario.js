// Escenario de capturas de la APP (orden = numeración de docs/screenshots).
// Con --frames, el mismo recorrido sirve para el vídeo.
// R-190: Inicio = la pantalla de la web + calendario; la sesión es la de la
// web (pantalla completa, sin barra). 2 pestañas (Inicio · Perfil), solo
// iconos → se tocan por aria-label (tapLabel).
module.exports = async ({ load, shot, tap, tapLabel, typeText, scrollBy, sleep, evaluate, base, DATA, iso }) => {
  const profile = { ...DATA, profile: { ...DATA.profile, sex: 'male', birth_year: 1992, goal: 'build_muscle' } };
  // Sesión en curso con el formato de la web (una serie hecha, sin descanso).
  const now = Date.now();
  const WS = {
    kind: 'training',
    id: 'a1',
    ws: {
      started: now - 14 * 60 * 1000,
      restUntil: null,
      finished: null,
      ex: [
        { id: 'incline_bench_press', rest: 90, cardio: false, bodyweight: false, sets: [{ reps: 10, kg: 47.5, done_at: now - 60000 }, { reps: 10, kg: 47.5 }, { reps: 10, kg: 47.5 }] },
        { id: 'shoulder_press_dumbbells', rest: 90, cardio: false, bodyweight: false, sets: [{ reps: 10, kg: 14 }, { reps: 10, kg: 14 }, { reps: 10, kg: 14 }] },
        { id: 'lateral_raises', rest: 60, cardio: false, bodyweight: false, sets: [{ reps: 12, kg: 8 }, { reps: 12, kg: 8 }] },
      ],
    },
  };
  const active = { 'fittrack.wsactive.v1': WS };

  // 01–03 Inicio = la pantalla de la web (lo que toca hoy, ya marcado) +
  // calendario debajo (R-195).
  await load({ ...base, 'fittrack.data.v1': profile });
  await sleep(600);
  await shot('01-home');
  await scrollBy(700);
  await shot('02-home-questions');
  await tapLabel('Progreso');
  await shot('03-progress');

  // 04–05 Crear entreno → lista con pesos del historial
  await tapLabel('Inicio');
  await sleep(400);
  await tap('Crear entreno');
  await sleep(700);
  await shot('04-home-plan');
  await scrollBy(700);
  await shot('05-home-plan-start');

  // 06 Cambiar → otro bloque + Cansadísimo
  await scrollBy(-3000);
  await tap('Cambiar');
  await sleep(400);
  await tap('Piernas', { prefix: true });
  await tap('Cansadísimo');
  await tap('Crear entreno');
  await sleep(700);
  await shot('06-home-plan-legs-tired');

  // 07–12 La sesión de la web: serie, cómo se hace, cambiar, descanso, terminar, resumen
  await tap('Empezar entreno');
  await sleep(700);
  await shot('07-session-set');
  await tap('¿Cómo se hace?');
  await sleep(800);
  await shot('08-session-howto');
  await tap('Cerrar');
  await sleep(400);
  await tap('Cambiar');
  await sleep(800);
  await shot('09-session-change');
  await tap('Cerrar');
  await sleep(400);
  await tap('Serie hecha');
  await sleep(1200);
  await shot('10-session-rest');
  await tap('Saltar');
  await sleep(400);
  await tap('Serie hecha');
  await sleep(600);
  await tap('Saltar');
  await sleep(400);
  await tapLabel('¿Terminar el entreno?');
  await sleep(400);
  await shot('11-session-end-confirm');
  await tap('Terminar');
  await sleep(1200);
  await shot('12-session-summary');
  await tap('Nuevo entreno');
  await sleep(900);
  await tapLabel('Progreso');
  await shot('13-progress-after-finish');

  // 14 Sesión en curso al volver a abrir la app (se guarda en cada cambio)
  await load({ ...base, 'fittrack.data.v1': DATA, ...active });
  await shot('14-session-resumed');

  // 15–17 Historial: importar de la web (se añade, no se borra) y borrar uno
  await load({ ...base, 'fittrack.data.v1': DATA });
  await tapLabel('Progreso');
  await tap('Historial');
  await sleep(500);
  await shot('15-history');
  await tap('Importar de la web');
  await sleep(500);
  const chat = [
    `[${iso(-5).slice(8, 10)}/11/26, 10:03:12] Carlos: FitTrack · ${iso(-5)} · 48 min`,
    '- Sentadilla trasera: 3 × 8 · 70 kg',
    '- Peso muerto rumano: 3 × 10 · 60 kg',
    'Extra mile',
  ].join('\n');
  await typeText('Pega la conversación', chat);
  await shot('16-history-import');
  await tap('Importar');
  await sleep(700);
  await shot('17-history-imported');
  await tap('Cerrar');
  await sleep(400);
  await tap('Eliminar');
  await sleep(400);
  await shot('18-history-delete');
  await tap('Cancelar');

  // 19 Un día del calendario → solo ese día
  await load({ ...base, 'fittrack.data.v1': DATA });
  await tapLabel('Progreso');
  await tapLabel(`${Number(iso(-1).slice(8, 10))} `).catch(() => undefined);
  await sleep(500);
  await shot('19-history-day');

  // 20–21 Test de marcas (la sesión que estima tus pesos), con la pantalla de la web
  await load({ ...base, 'fittrack.data.v1': DATA });
  await tapLabel('Progreso');
  await tap('Establecer marcas');
  await sleep(700);
  await shot('20-benchmark-set');
  await tap('Serie hecha');
  await sleep(1000);
  await shot('21-benchmark-rest');

  // 22 Primer arranque: sin historial, la misma pantalla (sin calendario lleno)
  await load({ ...base });
  await shot('22-first-launch');
  await tap('Crear entreno');
  await sleep(700);
  await scrollBy(700);
  await shot('23-first-plan-tip');

  // 24–25 Perfil (se mantiene) y Ejercicios
  await load({ ...base, 'fittrack.data.v1': profile });
  await tapLabel('Perfil');
  await shot('24-profile');
  // 28–29 Rueda de números (R-193): fluida, unidad fija, valor en el botón
  await tap('+ Registrar');
  await sleep(700);
  await shot('28-wheel');
  // Tres filas hacia abajo dentro de la rueda (el contenedor que se desplaza).
  await evaluate(`(() => { const el = [...document.querySelectorAll('div')].find((d) => d.scrollHeight > d.clientHeight + 40 && Math.abs(d.clientHeight - 220) < 30); if (el) el.scrollTop = el.scrollTop + 132; return !!el; })()`);
  await sleep(900);
  await shot('29-wheel-scrolled');
  await load({ ...base, 'fittrack.data.v1': profile });
  await tapLabel('Progreso');
  await tap('Ejercicios');
  await sleep(400);
  await shot('25-library');

  // 26 Tema Día · 27 Neerlandés
  await load({ ...base, 'fittrack.data.v1': profile });
  await tapLabel('Perfil');
  await scrollBy(1600);
  await shot('26-profile-more');
  await load({ ...base, 'fittrack.lang': 'nl', 'fittrack.data.v1': profile });
  await shot('27-home-nl');
};
