# TASKS — FitTrack

Estado: `[x]` hecho · `[ ]` pendiente · `⛔` bloqueado (con motivo) ·
`⏸` en espera. El detalle de lo hecho está en `PROGRESS.md` y en git.

## Cómo continuar (para el siguiente agente)

1. Lee `CLAUDE.md` (reglas de siempre) y `SPEC.md` (qué quiere el usuario).
2. Trabaja **en el orden de esta lista**, de arriba abajo.
3. **No commitees** hasta cerrar una fase y que la prueba "Steve Jobs" dé
   **sí** (`CLAUDE.md §2`; se evalúa como **versión 2.0**). Estado al
   2026-11-16: **Fases 11l, 11m y 15 en `main`** (Jobs 89). Fase 14
   **descartada** (R-123). **Fase 16** (copia de seguridad, aviso del
   descanso bloqueado, fotos como archivos) en `main`. **Fase 17**
   (manual `docs/kit/`) y **Fase 18** (5 vueltas Jobs, 86 → 90,
   `docs/LOOP-18.md`) hechas. **Fase 19**: la web ES la app (`web/` =
   build web; Astro en la rama `web-astro`). **Fase 21**: la web pública es
   una pantalla que crea un entreno (Jobs 86, Foco 10). **En curso: Fase 13** con
   dibujos reales de Everkinetic (`scripts/fetch_everkinetic.py`, estado en
   `docs/fotos/STATUS.md`). iPhone: probado por el usuario (R-128).
4. Las decisiones que necesitan al usuario están marcadas ⛔: pregúntaselas,
   no las supongas.

## Ahora

### Fase 11d — Prueba "Steve Jobs" (2026-11-15: SÍ como versión 2.0) ✅
Hecho en esta pasada:
- [x] Un solo lenguaje de diseño: toda la app en el tema monocromo estilo X
      (negro, blanco, gris; botones blancos con texto negro).
- [x] Barra inferior estilo X (ancho completo, negra, solo iconos).
- [x] Temporizador de descanso (`rest_after`, +15 s, Saltar, vibración).
- [x] Hoja "Tu entreno de hoy" antes del entreno recomendado (duración,
      intensidad, energía, objetivo) → "Continuar al entreno".
- [x] Marcas personales en Inicio (3 tarjetas blancas + "Ver todo").
- [x] Sin reloj ni batería; cabecera de sesión "Sesión · x/y series".
- [x] Nunca 0 kg en ejercicios con carga (`conservativeOneRm` "otro" → 15).
- [x] Material "Otro" oculto en metadatos; pestaña "Inicio/Home/Start/Accueil".
- [x] Sin imágenes placeholder (biblioteca, historial, detalle): iconos de
      línea; foto solo en Inicio.
- [x] Nombres de ejercicios en ES/FR (226, traducción local declarada en
      `source_note`; `data/exercises/names-i18n.json` +
      `scripts/merge_exercise_names.js`; helper `exName()`).
- [x] Historial sin volumen.
- [x] Inicio: foto + "Empezar sesión" arriba (foto propia opcional: web ya;
      iPhone ⛔ `expo-image-picker`), sin fecha/semana/racha, calendario
      rediseñado (lunes primero, círculos), histogramas de actividad (hora y
      día de la semana) al final.
- [x] Temas en Perfil: Noche, Día (inverso), Ámbar, Neón, Rubí; y
      **nacionalidad** (20 países) + interruptor "Usar los colores de mi país"
      (`app/src/theme-flags.ts`).
- [x] Explicación sencilla de metabolismo basal vs gasto diario (Perfil).
- [x] Skill `/stevejobs` (+ comando `/SteveJobs`) para la prueba Jobs.
- [x] Bandera de España roja y amarilla (todas las banderas reconocibles).
- [x] Hoja "¿Cómo se hace?" en la sesión (fotos de ejemplo marcadas, qué
      entrena, pasos). **Fotos reales**: déjalas en
      `data/images/photos/<id>-1.jpg … -3.jpg` y ejecuta
      `node scripts/make_photo_map.js`.
- [x] `expo-haptics` + `expo-image-picker` instalados (aprobado): hápticos y
      foto propia en iPhone.
- [x] Iconos propios de la barra inferior (estilo Instagram).
- [x] Equipo traducido ("Barra", "Polea", "Kabel").
- [x] **Todo en el idioma elegido**: pasos "cómo se hace" para principiantes
      en NL/ES/EN/FR (226 × 3, `data/exercises/howto/`, `howtoFor`), fechas
      localizadas (Historial "dom 15 nov"), meses NL, campo "fecha".
- [x] Icono de línea **distinto por grupo** (`GroupGlyph`).
- [x] Nunca 0 kg: `back_squat` ya no se toma por peso corporal.
- [x] Historial sin volumen.

- [x] Probado en iPhone real (lo hizo el usuario, 2026-11-15).
- [x] La foto de Inicio se cambia en **Perfil → "Foto de Inicio"** (Cambiar
      foto / Restablecer); Inicio ya no lleva botón encima de la foto.
- [x] **Prueba Jobs como versión 2.0** (decisión del usuario): **SÍ** →
      commit de las Fases 11c + 11d.
- [x] Recorte "Foco a 10" **aplicado y mejorado** (`docs/FOCO-1.0.md`):
      3 pestañas, Inicio "Hoy toca" sin foto de stock, calendario → día,
      "Más opciones" en la sesión, Perfil en 6 tarjetas. Prueba Jobs: **SÍ**.
- [x] El usuario la aprobó: rama `SteveJobs` fusionada en `main`
      (`d99d3c5`); la anterior queda en la rama `v1` (`37d851e`).
- ⛔ Fotos reales por ejercicio (Fase 13, las genera el usuario). No bloquean
  el commit: la foto de ejemplo va marcada.

### Fase 11e — Inicio que decide por ti, marcas reales y mapa del cuerpo ✅
- [x] "Hoy toca" + **Cambiar** (un toque) + regla del lunes (pecho al final)
      + línea con objetivo y duración.
- [x] Marcas personales **solo desde datos**: mejor serie (Epley) o test
      **"Establecer marcas"** en Perfil con los 5 clásicos; el generador usa
      la marca efectiva.
- [x] Días de récord en **verde llamativo** en el calendario (+ leyenda).
- [x] **Mapa del cuerpo** semanal (SVG, frente/espalda, hombre/mujer, IMC):
      1 verde · 2 naranja · 3+ rojo. Sustituye al histograma de actividad.
- [x] IMC con coma decimal en ES/FR/NL.
- [x] "3+" en **violeta** (el rojo se leía como alarma; aceptado por el usuario).

### Fase 11m — Decisiones del usuario sobre la 11l ✅ (Jobs SÍ, 88)
- [x] Aplazados: "Hacerlo ahora" desde el primer momento; "Usar" con
      contorno; botones a 44 pt; nombres en 2 líneas (R-116).
- [x] Títulos de ejercicio en minúsculas y negrita, sin MAYÚSCULAS (R-117).
- [x] Detalle de ejercicio = hoja "¿Cómo se hace?" (+ material · nivel) (R-118).
- [x] Catálogo sin duplicados: 21 fusionados → 205 (historial migrado)
      (R-119); fuera "N sesiones este mes" e "N ejercicios" repetidos (R-120).
- ⏸ Probar en iPhone: todavía no (R-121).
- Después: Fase 15 (InstaGym), si la prueba Jobs lo aprueba (R-122).

### Fase 11l — Bucle de 10 rondas (2 revisores UX + Jobs) ✅ (87)
Pedido 2026-11-16: en cada ronda dos agentes UX proponen; solo se acepta lo
perfecto; `/SteveJobs analyze` al final de cada ronda; ninguna nota puede
bajar; todo lo aprendido al playbook; arreglar los pendientes salvo la
vibración. Log completo, brief de los revisores y receta: `docs/LOOP-11l.md`.
- [x] Pendientes de la 11k: sin ejercicios casi iguales en una sesión
      (`movementKey` en `lib/workout.ts`, con test) y nombre del récord en
      2 líneas en el resumen.
- [x] Ronda 1 (78): "Exportar datos" con contorno y sin verde · "Mantener
      50 kg" como acción aparte · fuera el aviso "Siguiente: X" · ≥ 44 pt ·
      erratas FR/NL.
- [x] Ronda 2 (79): sin "· 0 kg" en peso corporal · Noche/Día juntos ·
      "TUS DATOS" como etiqueta · Historial "min" sin cursiva · diálogo de
      descartar que bloquea ("Cancelar | Descartar") · VoiceOver en el
      descanso · "Finalizar" en todos los modos.
- [x] Ronda 3 (80): tras Finalizar → Inicio · "PRÓXIMA" si ya entrenaste
      hoy · "Cambiar" accesible y 44 pt · botón principal plano · "Bien
      hecho".
- [x] Ronda 4 (81): Ejercicios monocromo (fichas 44 pt, etiquetas, nombres
      en 2 líneas) · detalle traducido y sin alias en otro idioma · test de
      marcas con reps "—" y sin copiar el peso del calentamiento.
- [x] Ronda 5 (82): primer arranque y nota del lunes más cortos · "Tu entreno
      de hoy" a 44 pt y en filas · sin descanso tras la última serie · "×"
      sin series cierra sin preguntar · cardio sin minutos no se marca ·
      etiquetas VoiceOver ("Saltar descanso", "Eliminar sesión, <fecha>").
- [x] Ronda 6 (83): fuera "Siguiente: X" de la barra fija · las series
      hechas de un ejercicio aplazado se guardan y cuentan · "Quitar serie"
      solo quita pendientes · "Quitar ejercicio" con series hechas confirma
      (captura 32).
- [x] Ronda 7 (84): borrar datos refresca Perfil · borrar la última sesión
      del día filtrado vuelve a la lista · ruedas ajustables con VoiceOver ·
      Historial de un día sin fecha repetida · músculos como texto en
      "¿Cómo se hace?" · serie "Test" en el test de marcas.
- [x] Ronda 8 (85): pesos en múltiplos de 2,5 kg también desde marcas ·
      aviso a ancho completo y opaco · "1RM estimado" como texto · minutos
      del resumen corregibles · cancelar "Tu entreno de hoy" descarta.
- [x] Ronda 9 (86): detalle con "CÓMO SE HACE" como la hoja · "Hacerlo
      ahora"/"Usar" enfocan el ejercicio · borrar datos borra la foto.
- [x] Ronda 10 (87): diálogo de descartar sin frase falsa con 0 series ·
      VoiceOver sin "— kg" en peso corporal · francés todo en "tu" · "Ver
      todas" igual en Inicio e Historial.
- [x] Docs al día, capturas 01–32, vídeo, prueba Jobs **SÍ (87)**, commit
      "Fase 11l" en `main`.
- [x] Decisiones del usuario resueltas en la Fase 11m (iPhone: todavía no).

### Fase 11k — Finalizar, rueda, 3 iteraciones Jobs y 3 funciones revisadas por UX ✅
- [x] Hoja final: un solo "Finalizar" (barra fija también "Finalizar").
- [x] Rueda tipo alarma del iPhone en todos los números; sin "Usar";
      "Escribir" para números grandes; altura cm / m.
- [x] 3 iteraciones refine → analyze (capturas en cada vuelta): fuera
      subtítulos obvios (Perfil, Historial, Ejercicios), evolución solo con
      ≥ 3 puntos, "Añadir ejercicio" al final de la lista, fuera "1/3",
      "—" también en filas plegadas, 1RM solo de series hechas, "+ Registrar"
      con contorno, nombres de marcas en 3 líneas, historial "4 × 8 · 50 kg".
- [x] Propuestas (docs/PROPUESTAS-11k.md) revisadas por 2 agentes UX
      (interacción + visual/producto) y aplicadas: **resumen al terminar**
      (dentro de la hoja final, sin volumen por SPEC), **progresión
      automática** (+2,5 kg con "Mantener"), **récord en directo** (círculo
      verde + háptico). **Discos por lado: descartado** (suponía barra de
      20 kg como un hecho).
- [x] Bug (revisor UX): se guardaban series sin hacer → solo las hechas
      (`completedExercises`, también cardio); sin ninguna, ofrecer descartar.
- [x] Bug: el generador proponía menos peso del levantado (1RM × 70 % a 8
      reps) → con histórico manda la progresión.
- [x] Guía reutilizable `docs/UX-PLAYBOOK.md` (prompt único para otra app).
- [x] El generador evita ejercicios casi iguales en la misma sesión (11l).
- [x] Nombre del récord en 2 líneas en el resumen final (11l).
- [ ] ⛔ Probar en iPhone: háptico de récord, "Mantener", copia del peso.
- [x] "Discos por lado": descartado por el usuario (R-127).

### (Pedido original de la 11k)
- [x] **Terminar la sesión**: en la hoja final, un solo botón "Finalizar"
      (guarda con o sin valoración); fuera "Guardar sesión" + "Finalizar sin
      valorar".
- [x] **Selector de números tipo ruleta** (como la alarma del iPhone) en
      TODOS los números (peso, reps, minutos, km, año…): sin botón "Usar";
      el botón blanco muestra el valor elegido y confirma. Si el número
      puede ser grande, se escribe con teclado. Altura: número + unidad
      (cm / m).
- [x] **Iterar ≥ 3 veces** con `/SteveJobs refine` → `analyze`: aplicar y
      corregir detalles, proponer y mejorar la UX hasta que cada pantalla
      sea un 10 (capturas y prueba Jobs en cada vuelta).

### Fase 11j — Sesión más directa + licencias al pie ✅
- [x] Último ejercicio: "Terminar y guardar" siempre; la hoja final ya no es
      un Modal (en iOS no se abría si otro Modal se estaba cerrando); el
      error de guardado se ve junto al botón.
- [x] Serie hecha al indicar reps y peso; ✓ activo solo con la serie
      completa; "—" sin peso.
- [x] Peso recomendado solo desde la marca o el histórico (fuera la base
      "prudente" por material).
- [x] Fecha, duración, peso y altura automáticos: fuera "Detalles".
- [x] Licencias y créditos al pie de Perfil; fuera del detalle de ejercicio.
- [x] Expo Go: `Gradient` sin `react-native-linear-gradient` (no existe en
      Expo Go: "View config not found for component BVLinearGradient").
- [x] `SafeAreaView` → `react-native-safe-area-context` (SafeAreaProvider en App).

### Fase 11i — Foco a 10, fase 2 ✅
- [x] Perfil en **4 tarjetas** (Cuerpo + calorías, Sobre ti, Apariencia,
      Ajustes); marcas fuera de Perfil (están en Inicio).
- [x] Sesión con **un solo acceso rápido** ("Añadir ejercicio"); "Detalles"
      pasa a la hoja "¿Cómo ha ido?".
- [x] Temas: **solo Noche y Día**; fuera Ámbar/Neón/Rubí, banderas y
      nacionalidad (sin UI).
- [x] **Primer arranque**: Inicio invita a "Establecer marcas".
- ⏸ Foto de ejemplo en "¿Cómo se hace?": la resuelve el usuario aparte
  (se mantiene la de ejemplo, marcada).
- [x] Skill `stevejobs`: nuevo modo **refine** (mejorar la app para que sea
      simple, clara, minimalista y artística).
- [ ] Web: igualar el diseño o retirarla (decisión del usuario).

### Fase 11h — Fuera el cuerpo 3D (foco) ✅
- [x] Écorché anatómico (Z-Anatomy, CC BY-SA) construido e integrado, pero la
      prueba Jobs dio **NO** → guardado en la rama `cuerpo-3d` (f05885f).
- [x] Quitado de Inicio en main + dependencias 3D desinstaladas.
- [ ] Para volver algún día (si el usuario lo pide): escultura monocroma
      (solo los grupos trabajados en color), cabeza lisa sin cara, tamaño
      compacto con vista a pantalla completa, cuerpo femenino o neutro,
      prueba en iPhone.

### Fase 11g — Cuerpo en 3D real, orbitable con el dedo ✅ (retirado en la 11h)
- [x] three + @react-three/fiber + expo-gl (aprobados): figura anatómica de
      volúmenes, contorno blanco, órbita libre (girar + inclinar) con
      inercia, sin botones; colores por semana; sexo e IMC.
- [ ] (Opcional, futuro) Malla esculpida por un artista (glTF con músculos
      separados) para un acabado de escultura; requiere el modelo y su
      licencia.
- ⏸ **Live Activity completa (FUTURO, en espera por decisión del usuario)**:
  estado de la sesión y cuenta atrás del descanso en la pantalla de bloqueo
  (iOS Live Activity + Android notificación en curso) con "Serie hecha"
  desde ahí u otra app. Requiere build de desarrollo (EAS, no Expo Go) y un
  plugin nativo.

### Fase 11f — Cuerpo que se gira + vibración al acabar el descanso ✅
- [x] Mapa muscular con las SVG de referencia del usuario (sustituido en
      la 11g por el 3D real; queda en git, 1c79c87).
- [x] Vibración clara al terminar el descanso (`restDone()`).
- ⛔ **Pantalla de bloqueo** durante la sesión (estado, cuenta atrás del
  descanso bajando y "Serie hecha" desde ahí): iOS Live Activity (extensión
  de widget nativa) / Android notificación en curso → requiere build propia
  (no funciona en Expo Go) y dependencias nuevas. Paso intermedio posible:
  `expo-notifications` (notificación programada al acabar el descanso, con
  vibración aunque el móvil esté bloqueado) → **hecho en la Fase 16**.
- [x] Paridad web: resuelta en la Fase 19 (la web ES la app).

### Fase 23 — Nombres naturales EN/NL y sin imagen de ejemplo (R-143…R-145) ✅
- [x] `data/exercises/names-display.json`: 205 nombres de pantalla en inglés
      (frase, material primero, sin comas: "Dumbbell shoulder press") y
      neerlandés de gimnasio ("Schouderdrukken met dumbbells", "Optrekken",
      "Kuitheffen"); `display_en`/`display_nl` en la base; `exName` y la
      búsqueda los usan; `name_en`/`name_nl` (wger) siguen para la lógica.
      Tests: sin duplicados, sin comas ni paréntesis, nada de "Title Case".
- [x] "¿Cómo se hace?" sin imagen propia en el código = sin imagen (ni la de
      ejemplo); crédito de la imagen de ejemplo fuera de Perfil. Captura 40.
- [x] Descartado por el usuario de la crítica Jobs: un solo lenguaje visual,
      la imagen de ejemplo y recortar funciones (R-144).

### Fase 22 — Paquete de tiendas (App Store / Google Play) (R-142) ✅
- [x] `app.json`: bundle ID iOS `nl.fittrack.app`, build 1 / versionCode 1,
      solo vertical, solo iPhone, texto de permiso de fotos,
      `ITSAppUsesNonExemptEncryption=false`, permiso de notificaciones Android.
- [x] `app/eas.json` (development / preview / production + submit).
- [x] Fichas en 4 idiomas con límites comprobados (`docs/store/<idioma>.md`).
- [x] Capturas: Apple 6,9" 1320×2868 y Google 1080×2160, 5 × 4 idiomas, con
      titular (`scripts/make_store_frames.py`); gráfico destacado 1024×500.
- [x] Política de privacidad y soporte en la web (`/privacy.html`, `/support.html`).
- [x] Guía paso a paso y respuestas de privacidad (`docs/store/README.md`).
- [ ] ⛔ Usuario: cuentas de Apple Developer (99 USD/año) y Google Play
      (25 USD); prueba cerrada de 12 testers × 14 días en Google; `appleId`/
      `ascAppId` en `eas.json`; `expo-dev-client` solo si quieres build de desarrollo.

### Fase 21 — Web pública: una pantalla que crea un entreno (R-136, R-138) ✅ (Jobs SÍ, 86; Foco 10)
- [x] `WebPlanner` (solo web, `EXPO_PUBLIC_WEB_MODE=planner`): preguntas →
      sesión; idioma ES/EN/NL/FR arriba a la derecha; sin perfil ni guardado.
- [x] Adaptable: móvil una columna (preguntas plegables), escritorio dos
      columnas con estado vacío y actualización al momento; hoja del
      ejercicio centrada en pantallas anchas.
- [x] 10 vueltas Jobs (`docs/LOOP-21.md`), 68 → 86, Foco 10.
- [x] Sesiones sensatas: clásicos con dibujo, multiarticular primero, brazos
      según el día, filtros por material, nada avanzado.
- [x] Capturas a 3 anchos (`docs/screenshots/web/`, `web/qa.sh`).
- [ ] ⛔ Usuario: conectar Netlify al repo (ver `web/README.md`).

### Fase 20 — Vídeo por ejercicio, dentro de la app (R-133, R-134) ✅ (Jobs SÍ, 90)
- [x] Prueba Jobs al plan: sí como **fila de texto** y vídeo comprobado; no a
      una caja grande ni a enlaces de búsqueda.
- [x] 203 vídeos en inglés (205 ejercicios; 2 sin vídeo por ser vagos),
      buscados en YouTube, elegidos a mano (27 corregidos) y comprobados con
      oEmbed (1 no incrustable sustituido).
- [x] Reproductor dentro de la hoja con `react-native-webview` (aprobado) y
      `<iframe>` en web; la hoja baja hasta el vídeo. Captura 35.
- [x] Reproductor probado en el iPhone por el usuario (R-128).

### Fase 19 — La web ES la app (R-131) ✅
- [x] Decisión del usuario: la web = build web de la app (paridad total);
      el sitio Astro se guarda en la rama `web-astro`.
- [x] `web/` nuevo: `build.js` (`expo export --platform web` de `app/` →
      `web/dist/` + `404.html`), `serve.js` (:8080), README. Sin dependencias.
- [x] `app/public/index.html`: fondo negro (sin destello), `lang="es"`,
      descripción, `theme-color`, favicon.
- [x] Tests y scripts sin Astro: vectores de lógica sobre `gym.ts`; fuera
      `tests/runtime.js`, `generate_web_i18n.py`, `generate_gym_browser.py`,
      espejos `web/src/*` y `docs/web-screenshots/`.

### Fase 18 — 5 vueltas Jobs para producción (R-130) ✅ (Jobs SÍ, 90/90)
- [x] V1: nombres a 2 líneas en la sesión; "14 min · 2 series" igual en
      todas partes; "Guardar una copia".
- [x] V2: Ejercicios en orden alfabético sin búsqueda; botones del aplazado iguales.
- [x] V3: cabecera de la sesión con lo que entrenas ("Espalda y brazos").
- [x] V4: primer arranque sin la nota del lunes; nota reescrita (4 idiomas).
- [x] V5: primer arranque sin calendario ni Historial vacíos.
- [x] Prueba en iPhone real: hecha por el usuario (R-128).

### Fase 17 — Manual portable para otra app (R-129) ✅
- [x] `docs/kit/`: README (qué copiar, orden), 01-BOOTSTRAP (prompt, preguntas
      del día 1, fase 0, orden de fases), 02-METHOD (fases, 6 docs, peticiones,
      ⛔, honestidad, commits, puerta Jobs, 2 revisores, bucle de N rondas),
      03-ENGINEERING (stack, estructura, store y migraciones, copia, módulos
      por plataforma, i18n, tests, harness, nativo, trampas del entorno),
      04-QUALITY-GATES (todas las listas), 05-LESSONS (fallos reales → regla),
      `templates/` (los 6 docs, brief de revisores, log del bucle).
- [x] UX-PLAYBOOK enlaza el kit; CLAUDE.md §0.7; AGENTS al día.
- [x] Lo aprendido en las 5 vueltas, añadido a `05-LESSONS.md` (Fase 18).

### Fase 16 — Copia de seguridad, aviso del descanso bloqueado, fotos como archivos ✅ (Jobs SÍ, 90)
- [x] **Copia de seguridad** (R-124): Perfil → "Guardar copia de seguridad"
      (un archivo con sesiones, perfil, fotos y foto de Inicio) y "Restaurar
      una copia" (validada, con confirmación; sustituye todo). `store.backupJson`,
      `parseBackup`, `store.restore`; `lib/backupFile(.web).ts`. 16 tests.
- [x] **Aviso del descanso con el móvil bloqueado** (R-125): notificación
      local programada (`lib/restAlert(.web).ts`, `expo-notifications`,
      aprobada). Se cancela con +15 s/Saltar/fin y al terminar o descartar.
- [x] **Fotos como archivos** (R-126): `lib/sessionPhotos.ts` (nativo,
      `expo-file-system`, aprobada) y `.web.ts` (localStorage). Migra solas
      las fotos viejas de AsyncStorage.
- [x] Calculadora de discos descartada (R-127).
- [x] Probado en iPhone real por el usuario (R-128, 2026-11-17): "works well".
- [x] Copia en la web: descarga + restaurar desde archivo (`backupFile.web.ts`; la web es la app desde la Fase 19).

### Fase 15 — InstaGym (sustituye a Historial) ✅ (Jobs SÍ, 89)
- [x] Diario tipo post (estilo X): resumen, **fotos** (deslizables) y
      **comentarios** (tocar uno → borrar con confirmación).
- [x] Añadir fotos al terminar ("Bien hecho" → "+ Añadir foto") y desde el
      diario; "Quitar foto". Fotos en su propia clave de AsyncStorage
      (`lib/sessionPhotos.ts`); se borran con la sesión y con "Borrar todo".
- [x] Tocar un día entrenado del calendario abre esa sesión (Historial de ese día).
- [x] Fotos como archivos con `expo-file-system` → hecho en la Fase 16.
- ⛔ Paridad web (fotos vía `<input type="file">`): necesita `cd web && npm ci`.

### Fase 14 — Biblioteca: contenido por ejercicio — ✖ DESCARTADA por el usuario (2026-11-16, R-123)
> La prueba Jobs al plan dijo **NO**: "Por qué se usa" repite "Qué entrena"
> y los favoritos de atletas son decoración, no el núcleo (Foco). El
> usuario la descarta. Lo hecho (cómo se hace + qué entrena) se queda; las
> casillas abiertas no se hacen (salvo la de la web, que pasa a paridad).
- [x] **Cómo se hace** (3 pasos para principiantes, 4 idiomas) y **qué
      entrena** (grupo + músculos secundarios) — hoja de la sesión y detalle.
- [ ] **Por qué se usa** (una frase por ejercicio, 4 idiomas, redactada
      localmente y declarada).
- [x] Web: ya no aplica (la web es la app, Fase 19).
- [ ] **Favoritos de atletas famosos con cita verificable** (entrevista,
      vídeo, libro, enlace), investigados con búsqueda web, nunca de memoria;
      solo donde exista fuente (los clásicos), no en los 226.
- [ ] Detalle del ejercicio con estas secciones (app y web), i18n.

### Fase 13 — Imágenes de los ejercicios (en curso; estado en `docs/fotos/STATUS.md`)
- [x] 615 prompts (205 × 3) → `docs/fotos/PROMPTS.md`
      (`node scripts/make_photo_prompts.js`).
- [x] **Dibujos reales de Everkinetic** (CC BY-SA 3.0, Wikimedia Commons;
      R-132): 77 candidatos por nombre, **cada dibujo revisado a mano**
      (`data/images/photos/everkinetic-map.json`: `chosen` y `rejected` con
      motivo). **78 ejercicios** con posición inicial + final (156
      imágenes); miniaturas con el dibujo en todas las listas (R-137); 9 rechazados (p. ej. "Bench press" de Commons es un press
      inclinado; dibujos con mancuerna para ejercicios con barra). Fondo
      transparente y teñido con el tema; crédito en la hoja y en Licencias.
      `scripts/fetch_everkinetic.py` (baja con pausa y miniaturas estándar),
      `scripts/make_photo_map.js`, `scripts/photo_status.js`.
- [x] R-148: quitada la opción OpenAI (`OPENAI_API_KEY`, generador de
      fotografías R-146 y guía Codex R-140) por petición del usuario.
- [x] R-148 / R-147: los 459 huecos se llenaron con el agente web
      (`docs/fotos/PROMPT-AGENTE-WEB.md`).
- [x] R-149 (2026-11-21): **los 459 dibujos del agente están en la app y la
      web** (205/205 ejercicios con 3 dibujos; `add_drawings.py` acepta `-3`;
      crédito por imagen: Everkinetic o "Dibujo generado con IA"; la 3.ª se
      rotula "Técnica"). Por decisión del usuario se añadieron todos, también
      los que no están bien.
- [ ] **Rehacer 306 dibujos** con el agente web: `docs/fotos/DIBUJOS-A-ARREGLAR.md`
      / `dibujos-a-arreglar.txt` (prioridad: 29 muestran otro ejercicio, 6
      duplicados, 14 siluetas macizas que salen como mancha blanca, 244
      maniquíes geométricos, 6 con cara/pelo, 7 con calzado). Al recibirlos:
      `data/images/photos/inbox/` → `python3 scripts/add_drawings.py`.
      **Es lo que impide el SÍ de la prueba Jobs** (2026-11-21).
- [x] R-150 (2026-11-21): web sin historial → pregunta del press de banca
      que da nivel, series, intensidad y pesos de toda la sesión según el
      objetivo (`app/src/lib/benchEstimate.ts`, tests, captura `web-*-2b-banca`);
      línea aclaratoria "solo es una estimación…" bajo la pregunta.
- [x] R-152 (2026-11-21): web → "Empezar entreno" bajo "Otro entreno": seguir
      la sesión (tiempo, serie hecha, descanso con cuenta atrás, resumen),
      minimalista (`web/WebSession.tsx`, `lib/webSession.ts`, 8 tests,
      capturas `web-*-6-*`).
- [x] R-155 (2026-11-21): durante la sesión web, el dibujo se mueve (sus 3
      dibujos en bucle) y "¿Cómo se hace?" abre la hoja completa (captura
      `web-*-6-como`).
- [x] R-153 (2026-11-21): web → la sesión cabe en el tiempo elegido (series,
      ejercicios y descansos) y opciones 1 h 30 y 2 h (`lib/webFit.ts`, test
      60 combinaciones, captura `web-*-2c-2h`).

### Fase 24 — Feedback de uso (2026-11-21, R-156…R-172; app y web)
- [x] R-158 contador de la sesión web arreglado (ejercicio n de m, serie n de m, "x/y series", "Siguiente" correcto en el descanso).
- [x] R-159 aviso al acabar el descanso en la web: vibración / háptico iOS / pitido. ⛔ probar en el iPhone del usuario (Safari no tiene vibración; el háptico depende de iOS 18+).
- [x] R-160 sin créditos durante la sesión.
- [x] R-161 dibujos 1-2-1-2 (el 3.º ya no se muestra).
- [x] R-157 logo/nombre → inicio (web).
- [x] R-162 logo nuevo (`scripts/make_logo.py`).
- [x] R-163 cómo cargar el peso (discos por lado / mancuernas) y total.
- [x] R-171 pesos estándar de discos y mancuernas en todo (recomendación, rueda, − / +, progresión).
- [x] R-164 / R-167 descanso: consejo (mismo ejercicio) o vista previa del siguiente.
- [x] R-165 objetivo "Abdominales"; R-166 varios objetivos.
- [x] R-168 "Cansadísimo".
- [x] R-169 web: WhatsApp / JSON y pegar la conversación como historial.
- [x] R-170 mensajes inspirados en David Goggins al terminar.
- [x] R-172 Extra mile y racha para compartir.
- Futuras (R-173 calorías por pulso, R-174 Fitbit): `FUTURE_TASKS.md`.

### Fase 25 — 5 vueltas Jobs sobre la Fase 24 (2026-11-21, R-175) ✅
Sin contar dibujos (R-151) ni la prueba en iPhone (decisión del usuario). Nota: 71 → 86.
- [x] V1 (75): resumen con una sola acción principal (Extra mile arriba; WhatsApp secundario; JSON como enlace); filas sin truncar; barra dibujada simétrica; "Cansadísimo" como un solo interruptor; atribución corta; sin la cifra de racha repetida.
- [x] V2 (79): sesión web a pantalla completa (sin cabecera); reps y kg lado a lado → "Serie hecha" sin desplazar en el móvil; sin repetir el peso en la vista previa.
- [x] V3 (82): "Crear entreno" fijo abajo en móvil/tableta; dibujo del ejercicio actual en movimiento en la app.
- [x] V4 (84): línea de carga corta en una línea ("15 por lado · barra 20 · 50 kg"; "2 × 18 kg = 36 kg").
- [x] V5 (86): cuenta atrás sin región "en vivo" (lector de pantalla); coma decimal en ES/NL/FR en toda la web; capturas de sesión en NL.


## Hecho recientemente

### Fase 30 — Entrenador más listo (2026-11-28, R-208…R-229; app y web) — **sin commit: el usuario lo pedirá**
- [x] R-208/R-218 Descanso que se adapta (objetivo con fuentes, carga, multiarticular, Cansadísimo, reps falladas, tiempo) + motivo bajo la cuenta atrás (`lib/rest.ts`).
- [x] R-209 Pesos desde el historial (subir / igual / bajar / volver tras pausa / otras reps) con motivo junto al peso (`progression.historyWeight`).
- [x] R-210 Estiramientos en casa sin material: 16, 4 idiomas, 5–20 min, sesión con cuenta atrás y cambio de lado, al historial; 16 vídeos comprobados (`lib/stretch.ts`, `web/StretchSession.tsx`).
- [x] R-211 "Tus músculos" en Progreso (`lib/muscles.ts`, `components/MuscleProgress.tsx`).
- [x] R-212 Aviso del descanso rico: siguiente serie y peso, Time Sensitive, hilo por entreno, "+15 s" (`lib/restAlert.ts`, derecho en app.json). ⛔ probar en iPhone.
- [x] R-213 Orden por puesto (mismo banco/mancuernas seguidos si cambia el músculo) (`lib/station.ts`).
- [x] R-214 Calentamiento automático (2 series ligeras, no se guardan) · R-216 semana de descarga sugerida (`lib/deload.ts`) · R-217 récords personales en el resumen.
- [x] R-219 Barra Z / predicador: total y discos sobre barra típica de 10 kg · R-220 entreno libre sobre la marcha (`AddExerciseSheet`) · R-221 foto: cámara o galería (+ arreglo `cameraPermission`) · R-223 Historial en acordeón.
- [ ] ⛔ R-215 Live Activity (pantalla bloqueada / Dynamic Island): falta que el usuario instale `npx expo install expo-widgets @expo/ui`; luego código + guía `docs/LIVE-ACTIVITY.md` + build en iPhone.
- [x] Jobs 81/90 → aplicado (R-224, usuario: "aplica los cambios"): tres puertas en Inicio (Con plan · Libre · Estirar); sin descanso en las filas del plan; contador sin calentamiento; Tus músculos solo con los entrenados; "Siguiente:" en estiramientos; motivo del peso solo si cambia algo. + Calentamiento con el primer ejercicio y visible en el plan.
- [x] R-226 "Sin material" como un tick (gimnasio por defecto) + 15 ejercicios sin material con vídeo comprobado (220 en total).
- [x] R-227 Misma prioridad con o sin dibujo; sin dibujo válido = caja vacía (el vídeo sigue en "¿Cómo se hace?").
- [x] R-228 Aguantes en segundos con cuenta atrás; en la sesión, sin dibujo = ▶ vídeo en la caja.
- [x] R-237 Versión 1.3.0: 11 bugs y la UX del descanso (ver REQUIREMENTS); prueba en pantalla `app/qa/shots/scenario-flow.js`.
- [x] R-237 Commit y push de la 1.3.0 a petición del usuario (2026-11-29, con el vídeo antiguo). El push a `main` publica la web en Netlify, si está conectado.
- [ ] ⛔ R-237 Usuario: builds de iPhone y Android 1.3.0 con `eas build`.
- [ ] R-215 Volver a poner `"expo-widgets"` en `plugins` de `app.json` cuando exista el código de la Live Activity. Fuera de la 1.3.0 (usuario, 2026-11-29): sin código, el build de iPhone añadiría una extensión (`nl.fittrack.app.ExpoWidgetsTarget`) y un App Group con su propio perfil. Los paquetes siguen instalados.
- [ ] ⛔ R-237 Vídeo `docs/screenshots/video-iphone16.mp4` sin regenerar (es el de antes de R-230): falta ffmpeg y su descarga no está aprobada. El usuario aceptó el commit con el vídeo antiguo.
- [ ] R-237 (Jobs) Libre: "1/1 series" y "Ejercicio 1 de 1 · Serie 1 de 1" dicen lo mismo; proponer una sola.
- [x] R-235 El contador enseña la serie que toca (21/21 en el descanso antes de la última) · R-236 sin "Siguiente: Serie n de m" (solo el nombre si cambia el ejercicio).
- [x] R-232 Peso que se adapta entre series, sin preguntar (`lib/autoLoad.ts`) · R-233 descansos que no se aplanan a 1:30 · R-234 próxima serie editable en el descanso.
- [ ] ⛔ R-232…R-234 en el móvil: ver si el peso sube al ritmo adecuado en un entreno real y si el aviso bloqueado lleva el peso cambiado.
- [x] R-231 Sin vibración tardía al abrir la app; al abrirla se borran los avisos mostrados.
- [ ] ⛔ R-231 en el móvil (build nuevo): bloqueado → vibra al saltar el aviso; al abrir → no vibra y el aviso desaparece. En Android, ver si el aviso llega puntual (sin permiso de alarma exacta puede retrasarse).
- [x] R-230 Las 2 series ligeras del primer ejercicio son series normales en pantalla; sin la palabra "calentamiento" (sustituye al contador sin calentamiento de R-224).
- [x] R-229 10 rondas Jobs con tests: 5 fallos arreglados, +27 tests (323/323), capturas app y web sin errores. Jobs SÍ, 86/90.
- [ ] ⛔ Dibujo por estiramiento y para los 15 ejercicios sin material (arte nuevo: decisión del usuario).
- [ ] ⛔ Probar en iPhone: avisos ricos y "+15 s" desde la pantalla bloqueada, cámara al terminar, estiramientos con la pantalla apagada, acordeón (animación).

### Fase 29 — App = web, Salud y Progreso (2026-11-26, R-195…R-199)
- [x] Inicio exactamente la web (sin banca ni créditos); 3 pestañas Inicio · Progreso · Perfil.
- [x] Colores de la web en toda la app (solo Noche); Perfil sin temas ni foto; tarjeta "Salud".
- [x] Objetivos (varios) guardados en cada entreno y visibles en Historial.
- [x] Apple Salud / Health Connect: entreno de fuerza + pulso y calorías (dependencias aprobadas). ⛔ Probar en iPhone y Android reales (usuario; necesita build nuevo con `eas build`).
- [x] R-200 barra flotante translúcida que se encoge al bajar (opción D) con `expo-blur`, iconos SVG propios y resalte que se desliza al cambiar de pestaña (como Instagram).
- [x] R-201 pulsómetro Bluetooth estándar (sin probar en dispositivo). ⛔ Fitbit: integración aparcada por el usuario.
- [x] R-202 20 vueltas Jobs (ver REQUIREMENTS). Jobs: SÍ.
- [x] R-203 Barra sin tirones (solo transformaciones nativas, histéresis) y R-204 dibujos que se alternan en "¿Cómo se hace?".
- [x] R-205…R-207 (1.2): foto rápida, "Guardar entreno" con foto y comentario, teclado cómodo, importar en Perfil.
- [ ] Probar en iPhone (build 1.2.0): rapidez de la foto, teclado del comentario, "Guardar entreno".
- [ ] Commit de R-200…R-207: **no commitear** hasta que el usuario lo pida (prueba la app con `eas build`; no publicar otra versión en Netlify).
- [ ] ⛔ R-199 Fitbit en iPhone (Web API de Fitbit): decisión del usuario.

### Fase 28 — La app copia la web (2026-11-26, R-190) ✅
- [x] Inicio = pantalla de la web + calendario; lo que toca hoy marcado y cambiable; Cansadísimo.
- [x] Pesos desde el historial (progresión + estimación desde marcas reales; nivel igual); sin pregunta de banca.
- [x] Sesión = `WebSession` (mismo componente que la web), guardada en el historial; Extra mile vuelve a guardar; se reanuda al reabrir; aviso del descanso con pantalla bloqueada.
- [x] Test de marcas con la misma pantalla (nunca 0 kg).
- [x] Historial: importar de la web sin borrar (sin duplicados) y eliminar un entreno.
- [x] Tests 229/229, tsc 0, export app y web, capturas 01–27 + vídeo, capturas web 3 anchos (0 errores). Jobs: SÍ (v2.0).
- [x] Sugerencias Jobs aplicadas (R-191): tarjetas del Historial como la web (borde, radio 20, sin sombra; "Eliminar" en píldora de 44 pt); primer arranque con "Establecer marcas" junto al consejo; con historial, Inicio abre con el entreno de hoy YA creado ("Hoy toca", por qué, Cansadísimo, ejercicios con pesos) y "Empezar entreno" fijo abajo; "Cambiar" abre las preguntas de la web. Sin cabecera de marca ni créditos en Inicio de la app (créditos en Perfil). Peso corporal bien clasificado (tijeras, sentadillas hindúes, pistol…: sin kg; también en la web). Tests 230/230. Jobs: SÍ.
- [x] Hacia el 10 (R-192): Perfil sin "Objetivo" (se elige en Inicio) y con la tarjeta de la web; "Hoy toca" sin nivel; filas "4 × 10 · 55 kg" (el descanso lo cuenta la sesión); "Otro entreno" como enlace; háptico de éxito al terminar.
- [x] R-193 rueda fluida: `PickerSheet` con `Animated.FlatList` + `Animated.event` nativo (escala, opacidad y giro 3D por fila sin re-render), filas memo, unidad fija, "clic" háptico por valor, inercia natural en iOS. Capturas 28–29.
- [x] Versión **1.1.0** (`app.json`) + ficha de tienda 1.1 en 4 idiomas (`listing.json`, `docs/store/*.md`: promo, descripción, novedades, descripción breve) + capturas de tienda nuevas (Apple y Google).
- [ ] ⛔ Usuario: probar 1.1 en iPhone (TestFlight), sobre todo la fluidez de la rueda y los hápticos; subir la versión en App Store Connect con el texto de "Novedades".
- [ ] Probar en iPhone real (usuario).


### Fase 27 — Variedad y cambiar ejercicio a mano (2026-11-26, R-184…R-186; app y web) — sin commit (petición del usuario)
- [x] R-184 variedad con sentido: semilla por sesión, rotación de las 4 últimas sesiones, multiarticular primero (`generateWorkout`).
- [x] R-185 hoja "Cambiar": recomendada + 3 opciones + "Ver más" + buscador en 4 idiomas con veredicto (sirve / otro grupo / material).
- [x] Tests 215/215, tsc 0, build web, capturas app y web revisadas (0 errores de consola). Jobs: SÍ, 85/100 → 88/100 tras la 2.ª vuelta.
- [x] R-188 "Cambiar" en la vista previa del descanso (app y web), sin parar el contador; la hoja muestra el descanso en vivo. Alternativas por familia de movimiento (curl ↔ curl).
- [ ] Commit: cuando el usuario lo pida (pidió no commitear). Falta regenerar el vídeo.
- [ ] ⛔ R-186 ejercicio propio fuera de la base: decisión del usuario.
- [x] R-189 manifiesto de privacidad iOS en `app.json`; export iOS OK. ⛔ Envío: usuario (ver Fase 26).
- [x] Sugerencias Jobs aplicadas (2.ª vuelta): "Orden" plegado en "Cambiar el orden"; alternativas del mismo tipo (press por multiarticular, no aperturas); ningún grupo abre con una variante de especialista (`VARIANT_RE`: agarre invertido, declive, déficit, Smith…; −3 en la web). Tests 217/217. Jobs: SÍ, 88/100.


### Fase 26 — Cambiar ejercicio / orden, contador y tiendas (2026-11-22, R-176…R-181) ✅
- [x] R-178 contador de la sesión en la app: la tarjeta actual avanza sola, "Ejercicio n de m · Serie n de m", "Siguiente" = próximo pendiente, Finalizar cuando no queda nada; descanso sin el segundo de más (app y web).
- [x] R-176/R-177 hoja "Cambiar" en app y web: 3 parecidos ("Usar"), "Hacerlo más tarde", Orden (Subir/Bajar). Quitado "¿Máquina ocupada?" de "Más opciones" (lo cubre "Cambiar").
- [x] R-179 Goggins: se quedan como "inspirados en" (sin citas literales: regla de oro y derechos).
- [x] R-182 (decisión del usuario, 2026-11-22): sin el nombre "David Goggins" en app y web; 8 mensajes con frases suyas reescritos; `GogginsCard` → `MotivationCard`.
- [x] R-183 mancuernas: 9 ejercicios pasan a `equipment: dumbbell`; los de una sola mancuerna sin "2 ×" ni "por mano".
- [x] R-180 capturas de tienda regeneradas; build numbers automáticos en EAS.
- [x] R-181 guía TestFlight en `docs/store/README.md`.
- [ ] ⛔ Usuario: crear la app en App Store Connect, rellenar `appleId`/`ascAppId` y lanzar `eas build --auto-submit` (pasos en la guía); probar en iPhone (R-128).
- Pendiente de datos: varios ejercicios con barra (peso muerto sumo, good mornings, cargada…) y máquinas/poleas siguen con `equipment: other` (sin desglose de discos); el material solo tiene 4 valores.

### Fase 11c — Inicio, estilo coche y paleta uniforme (2026-11-15, commit con la 11d)
- [x] Inicio sin título con estado, foto, un botón y calendario; sin volumen.
- [x] Sesión con estado arriba, accesos rápidos en círculo y filas planas.
- [x] Calendario uniforme; harness con `tapLabel`.
- (Su paleta gris/naranja y la barra flotante fueron sustituidas en la 11d
  por el estilo X monocromo a petición del usuario.)

### Fase 12 — Añadir datos (2026-11-15, commit 4616f3b)
- [x] Cardio, valoración al terminar, Perfil con datos fijos y calorías.

### Fase 11b — Simplificación (2026-11-15, commit efda236)

## En espera

### Fase 7 — Sync en la nube (Supabase) ⏸
Decisión 2026-11-08: la v1 se publica solo con datos locales.
- [ ] Proyecto Supabase free + login magic link
- [ ] Tabla `sessions` + `user_id` con RLS
- [ ] Sync offline-first en app y web; export/import JSON como puente

### Deuda técnica
- [x] `SafeAreaView` obsoleto → `react-native-safe-area-context` (hecho, 11j).
- [ ] `npm audit`: 4 avisos moderados en `app/`.
- [ ] Hoja de valores: "+/−" fino para pesos fuera de la rejilla.
- [ ] Limpiar código muerto del tema crema (`DEFAULT` ya no se usa) y estilos
      sin uso (`hero*` en SessionScreen, `PauseGlyph`/`PlayGlyph`).

## Hecho (resumen)

- Fase 0 — Repo, docs, git.
- Fase 1 — 226 ejercicios reales de wger (CC-BY-SA) + imágenes placeholder +
  scripts de sync/generación.
- Fase 2 — Web Astro: 231 páginas, diseño apple.com, nav responsive.
- Fase 3 — App Expo (ahora SDK 58), AsyncStorage, tipos y bundle OK.
- Fase 4 — i18n NL/ES/EN/FR con cambio instantáneo sin red.
- Fase 5 — QA: `tests/run.js` y `tests/runtime.js`.
- Fase 6 — Datos reales vía PyPI. ⛔ Fotos reales: `static.wger.de` ya no
  existe.
- Fase 7b/7c — Icono y splash, iconos dibujados, sistema de diseño,
  feedback de guardado, exportar/borrar datos.
- Fase 8 — Benchmarks (1RM), generador de entrenos, material ocupado con
  aplazamiento y alternativas, modos de material, tema navy de entreno
  activo, persistencia del entreno.
- Fase 9c — Paridad web con la app (tema premium, asistente, sesión).
- Fase 10 — Sesión con "Detalles" plegados, pestaña Perfil (peso/altura),
  degradados premium.
- Fase 11 — Flujo "ejercicio actual" + barra fija + vídeo mp4.
- Fase 11b — Simplificación (impeccable) + tema negro.
- Fase 12 — Cardio, valoración al terminar, Perfil con datos fijos y calorías.
- Fase 11c — Inicio, estilo app de coche, paleta uniforme (sustituida en 11d).
- Fase 11d — Estilo X monocromo, descanso, hoja de inicio, marcas, temas y banderas, idioma completo, iconos por grupo (Jobs SÍ como 2.0).

## Probar en el host (guía en README.md)
- Web: `cd web && npm ci && npm run build && npm run preview -- --host`
- App: `cd app && npm ci && npx expo start` + Expo Go (QR) en Android/iPhone
