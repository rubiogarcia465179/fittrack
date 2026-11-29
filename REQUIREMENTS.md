# FitTrack — Requisitos (trackable)

Documento de seguimiento de TODOS los requisitos dados por el usuario.
Estado: `[DONE]` = cumplido y verificado · `[TODO]` = pendiente.

Leyenda de verificación:
- **repo**: `tests/run.js` (paridad app↔web) — objetivo 0 fallos.
- **engine**: `node /tmp/qa/workout-test.js` — objetivo 0 fallos.
- **device**: harness Chromium (`flow-v3.js`, `devices.js`, `geometry.js`, …) — objetivo 0 fallos.
- **visual**: inspección por Playwright (overflow, colores) o screenshots.
- **manual**: pasos que puede repetir cualquier persona/agente en `http://localhost:8095/`.

Resumen rápido:
- **Entregado y verificado: R-01 … R-26.**
- **R-27 … R-35 (Fases 11b y 12)**: entregados.
- **R-37 … R-53 (Fases 11c/11d)**: la mayoría hechos, sin commit (prueba Jobs en NO); pendientes R-47…R-51.
- Pendiente: R-36 (fotos, Fase 13), paridad web; Fase 7 (Supabase) en espera.

---

## ENTREGADO (Fase 8 — commit `69d637b`, empujado a origin)

### R-01 [DONE] Task 1 — UI responsiveness y feedback
- Feedback inmediato en clics, selecciones, navegación, acciones de workout (press-scale + transiciones rápidas).
- Estados: pressed, selected, active, loading, success, disabled, error (toasts, no popups; nada dispara al hacer scroll).
- Confirmación clara al registrar series; guardado con estado de carga; doble-clic repetido no duplica.
- Verificación: `flow-v3.js` 0 fallos; `dup-verify.js` 0 fallos (re-tap de ejercicio = scroll al card, sin duplicar).

### R-02 [DONE] Task 2 — Sesión Benchmark
- Tipo de workout "Benchmark": elegir grupos → ejercicios sugeridos → registrar peso/reps.
- 1RM estimado (Epley) del mejor set o 1RM manual por ejercicio.
- Guardado en el perfil (`profile.benchmarks`), visible en dashboard ("Marcas") e historial; actualizable.
- Verificación: `flow-v3.js` sección B (1RM estimado ≈ 117, badge en historial, card "Marcas").

### R-03 [DONE] Task 3A — Generación inteligente
- Motor puro `lib/workout.ts`: pesos desde benchmarks → historial → conservador (nunca máximos),
  escalados por reps/intensidad; siempre sobrescribibles por el usuario.
- Cada ejercicio: nombre, grupo, peso recomendado, series×reps, descanso, duración estimada.
- Verificación: `workout-test.js` 32/32; `flow-v3.js` sección A (plan, modo mancuernas respeta el material).

### R-04 [DONE] Task 3B — Sustitución dinámica de ejercicio
- Alternativa mismo grupo/patrón, respeta modo de material, peso RECALCULADO (no copiado).
- El original se APLAZA (no se borra); series y progreso se conservan; se puede aceptar o pedir otra.
- Verificación: `flow-v3.js` sección C (alternativa ≠ original, entra al draft, progreso intacto).

### R-05 [DONE] Task 4 — Material (disponible / ocupado / fuera de servicio)
- Chips de estado por ejercicio; modos Full gym / Solo mancuernas / Solo peso corporal;
  0 kg para peso corporal. Verificación: `flow-v3.js` A+C; `workout-test.js` (filtrado por modo).

### R-06 [DONE] Task 5 — Doble tema + estado de workout activo
- Por defecto crema `#F3EEE3`; al iniciar: navy `#0E1730` con tipografía de alto contraste;
  banner "Workout active" persistente, pausa (ámbar), reanudar, descartar; al guardar/descartar → crema.
- Estado NO es solo color (texto + punto + indicador en tabbar).
- Verificación: `flow-v3.js` A (navy, pausa, reanudar); `refresh-v3.js` 0 fallos.

### R-07 [DONE] Persistencia del workout activo
- Sobrevive navegación entre pestañas Y recarga de página (AsyncStorage).
- Verificación: `refresh-v3.js` (refresh → sigue navy → guardar → crema).

### R-08 [DONE] Feedback a nivel de app
- Toasts de guardado/descarte que sobreviven al desmontar la pantalla; confirmaciones con modal
  propio (`ConfirmDialog`) — `Alert.alert` es no-op en este RN-web.

### R-09 [DONE] i18n (ES/EN/FR/NL)
- 203 claves por idioma; cambio instantáneo sin red; sync `i18n/` → `app/src/i18n-data/` vía `scripts/sync_data.py`.

### R-10 [DONE] Matriz de dispositivos (sin desbordes)
- iPhone 16/17/18/SE, Galaxy S24/S25, vertical + horizontal. Verificación: `devices.js` 0 fallos.

---

## ENTREGADO (pase actual — cambios en working tree, pendientes de commit)

### R-11 [DONE] Aplazado: SIN cuenta atrás, el usuario decide
- Quitada la cuenta de 10 min. Al marcar "Ocupado": el ejercicio se mueve a "Aplazados" y
  aparece al instante la primera sugerencia con "Usar". El usuario avanza con "Otra sugerencia"
  a su ritmo (intento 1, 2, 3…). Tras ~5 intentos, el ejercicio ORIGINAL vuelve a aparecer como
  opción con "Hacerlo ahora" (el usuario decide si lo hace). Sin temporizadores.
- Verificación: `flow-v3.js` sección C (0 fallos): aplaza → intento 1 → uso → intento 2 →
  original vuelve → "Hacerlo ahora" → vuelve al draft → progreso intacto.

### R-12 [DONE] Progreso real: solo cuenta lo completado
- Los valores prellenados (sugeridos) NO cuentan como "hechas". Cada serie tiene un círculo
  verde "Hecha" (tap para marcar/desmarcar) y las cajas de reps/peso pasan a verde al completarse.
- La barra y el "N/M sets done" del banner reflejan solo series marcadas (antes mostraba
  "9/15 hechas" al abrir, sin haber hecho nada).
- Verificación: `tsc --noEmit` 0; `flow-v3.js` 0 fallos. (Re-visual con screenshots en R-26.)

### R-13 [DONE] Fix interpolación i18n
- Los placeholders son `{{n}}` (delimitador por defecto de i18next); "intento {{n}}" ahora
  interpola. Verificado con el módulo i18next real.

---

## PENDIENTE (nuevos requisitos del pase actual)

### Flujo de sesión

### R-14 [DONE] Inicio de sesión: dos opciones claras
- Al abrir "Sesión" (sin workout activo), pantalla de arranque con DOS tarjetas grandes:
  "Recomiéndame un entreno" (abre el wizard R-17) y "Añado mis datos yo" (sesión en blanco
  con estructura de fecha/duración/notas). Sin asunciones; sin scroll.

### R-15 [DONE] Botón "Sugerir ejercicio" dentro de la sesión
- En cualquier sesión (manual o recomendada), un botón visible "Sugerir ejercicio" propone el
  siguiente ejercicio (según benchmarks/historial/material) con peso recomendado; se puede
  aceptar o descartar. Alternativa al buscar.

### R-16 [DONE] Borrar la sección redundante de "Elige un ejercicio"
- Hoy la sesión muestra SIEMPRE la búsqueda + lista completa de 226 ejercicios (causa del
  scroll excesivo). Quitarla: la búsqueda pasa a una hoja inferior (bottom sheet) que se abre
  bajo demanda (causada por el botón "Añadir ejercicio"/"Sugerir ejercicio").

### Generación paso a paso

### R-17 [DONE] Wizard paso a paso (pestaña nueva)
- En vez de un formulario largo, un asistente con UNO por pantalla (puntos de progreso,
  botón "Atrás", objetivos grandes, sin scroll):
  1) Entrenamiento / Benchmark
  2) **OBJETIVO**: crear músculo / perder grasa / definir / perder peso / fuerza / resistencia.
     Cada objetivo define su esquema series×reps (p. ej. músculo 3-4×8-12, grasa 3×15-20,
     fuerza 4-5×5, definición 3×10-12, perder peso 3×12-20 + más grupos, resistencia 2-3×20).
  3) Grupos musculares
  4) Duración + experiencia + intensidad
  5) Material
  6) Revisión del plan → Empezar

### R-18 [DONE] Motor: objetivo → esquema
- `generateWorkout()` acepta `goal` y usa su esquema de series/reps/descanso (hoy solo usa
  intensidad). Tests unitarios nuevos en `workout-test.js`.

### Visual "como si Apple lo hubiera hecho"

### R-19 [DONE] Montserrat
- Fuente Montserrat (Regular/Medium/SemiBold/Bold) empaquetada en el app (TTF oficiales vía
  relay SSH, offline), cargada en native (`expo-font`) y web (`@font-face`), aplicada a todo
  el texto. En el sandbox no hay acceso a Google Fonts; se valida con el build web.

### R-20 [DONE] Cajas estilo apple.com
- Radio 24px, borde hairline 1px, sombra suave, padding generoso, aplicado de forma UNIFORME a
  cards/chips/sheets. Corrige la fila de chips de 343px hardcoded del picker (desborda en 360px).

### R-21 [DONE] Picker de peso/valores (fix overflow)
- Ancho responsivo (sin overflow de contenido en cajas en ningún tamaño de pantalla), botón
  de confirmación siempre visible POR ENCIMA del teclado (el overflow inferior reportado),
  handle de arrastre, altura máx 85%.

### R-22 [DONE] Barra inferior estilo Instagram
- Sin etiquetas (solo iconos), hairline arriba, estados activos marcados con claridad
  (color + peso), espaciado uniforme, altura compacta.

### R-23 [DONE] Borrar la caja `gen_cta`
- El card naranja grande "Generate a personalized workout →" del dashboard se elimina
  (las entradas son: tile "Session" + pantalla de arranque R-14).

### R-24 [DONE] Mínimo scroll (regla de la abuela)
- Dashboard compacto: título + stats + actividad visibles sin deslizar; gráficos más bajos.
- Sesión compacta: filas de serie ajustadas, picker bajo demanda (R-16), registro sin scroll.
- Historial compacto. Verificado con midas de Playwright (contenidos visibles sin scroll
  en iPhone 16 y SE).
- Verificación: `fold.js`/`dash-scroll.js` — stats + actividad sin scroll (SE e iPhone 16);
  gráfico de grupos y marcas en segunda pantalla. Fix de barras que se subían al título del
  gráfico (BarChart: altura de plot reservada para valor + etiqueta).

### Verificación final

### R-25 [DONE] Batería completa + commit + push
- `tests/run.js` 78/78 · `workout-test.js` 43/43 (11 tests de objetivo) · `tsc --noEmit` 0 ·
  `expo export` OK.
- Chromium: `smoke-v1.js` 0 FALLOS (start→wizard→sesión→manual, 2 devices) + `refresh-v3` /
  `dup-verify` / `devices` / `geometry` / `dup-scroll2` / `wide-flow` → **0 FALLOS** (6 harnesses,
  6 dispositivos). Overflow horizontal: 0.
- Verificación: commit + push a origin/main.

### R-26 [DONE] Screenshots de iPhone en el repo
- `docs/screenshots/`: 7 capturas reales (build web en viewport iPhone 16 393×852) — dashboard
  con datos, arranque, wizard (objetivo + revisión con plan), sesión activa (tema navy), filas de
  serie con "Hecha", picker de valor — más README. Verificadas una a una.

## FASE 11b — Simplificación (2026-11-15)

Petición: "la pantalla al empezar la sesión estaba sobrecargada; quiero toda la funcionalidad
pero simple, como apple.com y las apps de iPhone".

### R-27 [DONE] Resumen con una sola acción principal
- "Empezar una sesión" / "Continuar entreno" siempre visible; "Esta semana" en una fila;
  una gráfica; últimas sesiones en lista; el resto tras "Más estadísticas".
- Verificación: repo ✔ · visual ✔ (capturas 01–02).

### R-28 [DONE] Ajustes en Perfil, sin cabecera global
- Idioma (nombres completos) y "Tus datos" en Perfil; cada pantalla con título grande.
- Verificación: repo ✔ · visual ✔.

### R-29 [DONE] Sesión centrada en el ejercicio actual
- Ejercicio actual completo; los demás en una línea; columnas únicas; sin X por serie;
  "¿Máquina ocupada?" plegado; añadir/sugerir/detalles al final.
- Verificación: repo ✔ · visual ✔ · iPhone real pendiente.

### R-30 [DONE] Una acción principal en la barra fija + iconos sin tofu
- "Siguiente ejercicio" → "Terminar y guardar"; "Terminar" secundaria; pausa/reanudar/cerrar
  dibujados.
- Verificación: repo ✔ · visual ✔.

## FASE 12 + tema negro (2026-11-15)

### R-31 [DONE] Tema de entreno negro con degradados
- Fondo carbón → negro y CTA con degradado naranja, en app y web. Verificación: visual ✔ (capturas 04–07).

### R-32 [DONE] Cardio: minutos + km + intensidad
- Registro, kcal estimadas, minutos en el Resumen, Historial. Verificación: repo ✔ (tests) · visual ✔ (06, 08).

### R-33 [DONE] Valoración opcional al terminar la sesión
- Energía y sensación 1–5; "Finalizar sin valorar". Verificación: repo ✔ · visual ✔ (07, 08).

### R-34 [DONE] Perfil con datos fijos + calorías diarias
- Sexo, año, nivel, objetivo, peso; Mifflin-St Jeor × actividad real. Verificación: repo ✔ (tests de fórmula) · visual ✔ (09, 10).

### R-35 [DONE] Capturas y vídeo en cada commit
- Harness `app/qa/shots/`; regla en `AGENTS.md`. Verificación: capturas 01–10 + mp4 de este commit.

### R-36 [TODO] Fotos de ejercicios (Fase 13)
- Prompts listos (`docs/fotos/PROMPTS.md`, 678). Pendiente: imágenes del usuario e integración.

## FASES 11c / 11d — Inicio, estilo X, prueba "Steve Jobs" (2026-11-15, sin commit)

### R-37 [DONE] Inicio sin volumen, sin título y con un botón directo
- "Empezar sesión" en la portada; nada de "RESUMEN" arriba; volumen fuera.
### R-38 [DONE] Calendario de días de entreno en Inicio
### R-39 [DONE] Marcas personales (PRs) resumidas en Inicio
- 3 mejores 1RM en tarjetas blancas + "Ver todo".
### R-40 [DONE] Hoja previa al entreno recomendado
- Duración, intensidad, energía de hoy, objetivo → "Continuar al entreno".
### R-41 [DONE] Estilo X monocromo en toda la app
- Negro puro, botones blancos con texto negro, calendario/marcas en blanco con texto negro.
### R-42 [DONE] Barra inferior como la de X
### R-43 [DONE] Sin hora ni batería en ninguna pantalla
### R-44 [DONE] Colores uniformes (sin mezcla verde/gris/naranja; sin texto naranja)
### R-45 [DONE] Temporizador de descanso entre series (feedback "Steve Jobs")
### R-46 [DONE] Detalles de confianza: nunca 0 kg, sin "Otro", pestaña localizada
### R-47 [TODO] Nombres de ejercicios en el idioma de la app (Fase 14)
### R-48 [TODO·⛔] Hápticos al marcar series (`expo-haptics`, aprobación)
### R-49 [DONE] Probar en iPhone real (usuario, 2026-11-15; ver R-68)
### R-50 [TODO] InstaGym: fotos y comentarios por sesión, feed tipo Instagram; calendario → sesión (Fase 15; ⛔ `expo-image-picker`)
### R-51 [TODO] Biblioteca: explicación, músculo, por qué se usa y favoritos de atletas con cita verificable (Fase 14)
### R-52 [DONE] Proceso: CLAUDE.md con prueba "Steve Jobs" antes de cada commit, capturas+vídeo, commits solo por fase y los 6 documentos actualizados en cada commit para traspaso a otro agente
### R-53 [DONE] `docs/EJERCICIOS.md` con los 226 nombres en inglés

## Pasada 2026-11-15 (noche, 2) — sin commit

### R-54 [DONE] Nombres de ejercicios traducidos (ES/FR) — cierra R-47
### R-55 [DONE] Inicio: foto + empezar arriba; sin fecha/semana/racha; calendario rediseñado; histograma de actividad al final
### R-56 [DONE·parcial] Foto propia en Inicio (web hecho; iPhone ⛔ `expo-image-picker`)
### R-57 [DONE] Temas en Perfil: inverso (Día) + 3 temas de dos colores opuestos (Ámbar, Neón, Rubí)
### R-58 [DONE] Nacionalidad (20 países) + opción aparte para usar los colores de la bandera como tema
### R-59 [DONE] Explicación sencilla de calorías diarias vs metabolismo basal
### R-60 [TODO] Explicación de cada ejercicio para principiantes (cómo se hace, músculos) — Fase 14
### R-61 [DONE] Skill `stevejobs` (`/stevejobs`, `/SteveJobs`): analyze · suggest · review · cut · keynote · ship

## Pasada 2026-11-15 (noche, 4) — sin commit

### R-62 [DONE] Todo lo escrito en el idioma elegido, con un dataset por idioma y cambio instantáneo — cierra R-60 (pasos)
- Pasos "cómo se hace" NL/ES/EN/FR (226 × 3) en `data/exercises/howto/`; fechas y meses localizados.
- Verificación: tests 115/115 (cobertura 4 × 226 + espejos), capturas 07 (ES) y 21 (NL).
### R-63 [DONE·aparcado] "¿Qué harías para subir el foco a 10?" → propuesta guardada en `docs/FOCO-1.0.md`; el usuario la aparca ("ignorar por ahora")
### R-64 [DONE] Iconos distintos por grupo muscular en biblioteca/historial/sesión (punto Jobs)
### R-65 [DONE] Nunca 0 kg en sentadilla trasera (bug de clasificación peso corporal)
### R-66 [DONE] La prueba Steve Jobs evalúa FitTrack como **versión 2.0** (este nº de funciones es aceptable) — regla en `CLAUDE.md §2.5`
### R-67 [DONE] Commitear aunque falten las fotos reales (la de ejemplo va marcada; Fase 13 sigue pendiente)
### R-68 [DONE] Prueba en iPhone real — hecha por el usuario (2026-11-15); cierra R-49
### R-69 [DONE] Cambiar la foto de Inicio desde Perfil y quitar "Cambiar foto" de Inicio
- Perfil → "Foto de Inicio": miniatura, "Cambiar foto", "Restablecer". Verificación: capturas 01 y 15.
### R-70 [DONE·sin commit] Aplicar el recorte "Foco a 10" (`docs/FOCO-1.0.md`) como versión mejorada, para verla y que pase la prueba Jobs — Jobs SÍ; esperando visto bueno
### R-71 [DONE·sin commit] Simplificar Perfil (6 tarjetas) e Inicio ("Hoy toca", filas, un gráfico)
### R-72 [DONE·sin commit] "¿Quitar la foto de Inicio o ponerla de fondo?" → quitada la de stock (auténtico o nada; de fondo resta contraste); tu foto solo si la eliges en Perfil

## Pasada 2026-11-15 (noche, 8)

### R-73 [DONE] Ramas: commitear la versión "Foco a 10" en `SteveJobs`, dejar la anterior en `v1`, fusionar `SteveJobs` en `main` y actualizar SPEC y AGENTS
### R-74 [DONE] "¿Y si no quiero Piernas y core hoy?" → "Cambiar" (un toque); propuesta por defecto sin decisiones
### R-75 [DONE] Evitar las horas punta típicas: el lunes (día de pecho) el empuje va al final, con una línea que lo explica
### R-76 [DONE] Confirmar que el objetivo (perder peso / ganar músculo) cambia series y reps → sí (`GOAL_SCHEME`); ahora se ve en "Hoy toca"
### R-77 [DROPPED] Máquinas Matrix de Basic-Fit en la base — el usuario lo descartó
### R-78 [DONE] Marcas personales: por defecto desde datos (sesiones) y test "Establecer marcas" desde Perfil con ejercicios típicos para compararse (press de banca, sentadilla, peso muerto, press militar, curl de bíceps)
### R-79 [DONE] Día de récord = círculo verde llamativo en el calendario
### R-80 [DONE] Mapa del cuerpo en Inicio: negro con contorno blanco; grupos de la semana 1 verde · 2 naranja · 3 rojo; hombre/mujer según Perfil; forma según IMC (mejor cerca del IMC sano)
### R-81 [DONE] Siluetas mucho más suaves, como arte → `react-native-svg` (aprobado) y curvas Bézier

## Pasada 2026-11-15 (noche, 9)

### R-82 [DONE] "3+ veces" ya no en rojo (se leía como alarma) → violeta `#BF5AF2`
### R-83 [DONE·parcial] `npm ci` de la web aprobado y hecho; build OK. Paridad web en pausa por el usuario
### R-84 [DONE] Imagen 3D en Inicio que el usuario puede girar para ver frente y espalda y qué músculos ha trabajado, usando las SVG de referencia (front.svg / back.svg)
### R-85 [DONE] Vibración del móvil al acabar el descanso
### R-86 [TODO·⛔] Durante la sesión, ver estado y cuenta atrás del descanso con el móvil bloqueado y marcar "hecho" desde ahí u otra app (Live Activity / notificación) — requiere build propia y dependencia nueva; decide el usuario
### R-87 [DROPPED] Basic-Fit — el usuario pidió olvidarlo

## Pasada 2026-11-15 (noche, 10)

### R-88 [DONE] Figura 3D que se gira con el dedo en cualquier ángulo, sin botones delante/detrás, como una cámara exterior — three + @react-three/fiber + expo-gl (aprobados)
### R-89 [TODO·⏸] Live Activity completa como funcionalidad futura (pantalla de bloqueo con estado, cuenta atrás del descanso y "Serie hecha") — en espera por decisión del usuario; sustituye a R-86

## Pasada 2026-11-15 (noche, 11)

### R-90 [DONE·rama] Cuerpo 3D "exactamente como la lámina" con músculos trabajados en color → écorché de Z-Anatomy (CC BY-SA), en la rama `cuerpo-3d`
### R-91 [DONE] Quitar el cuerpo de main y guardarlo en una rama aparte (prueba Jobs: no)
### R-92 [TODO] "¿Qué más para llevarlo todo a un 10?" → propuesta en TASKS (Foco a 10, fase 2); decide el usuario

## Pasada 2026-11-15 (noche, 12)

### R-93 [DONE] Perfil más corto (marcas fuera; idioma + datos juntos) → 4 tarjetas
### R-94 [DONE] Sesión con una sola acción arriba; "Detalles" en la hoja final
### R-95 [DONE] Temas: solo Noche y Día (fuera Ámbar, Neón, Rubí y banderas)
### R-96 [DONE] Primer arranque que invita a establecer marcas
### R-97 [⏸] Foto de ejemplo en "¿Cómo se hace?": la resuelve el usuario; de momento, la de ejemplo
### R-98 [DONE] Skill stevejobs: modo para mejorar la app (simple, clara, minimalista, artística) → `refine`

## Pasada 2026-11-15 (noche, 13)

### R-99 [DONE] En el último ejercicio, poder terminar la sesión (hoja final sin Modal; error visible)
### R-100 [DONE] Serie completa al indicar peso y reps; "—" sin peso; ✓ activo solo con la serie completa
### R-101 [DONE] Peso recomendado solo desde los históricos (o la marca del test); si no hay, "—"
### R-102 [DONE] Peso, altura, duración y fecha por defecto: no se piden al terminar
### R-103 [DONE] Licencias al final de Perfil, no en cada ejercicio
### R-104 [DONE] Error en Expo Go "BVLinearGradient": degradado sin módulo nativo
### R-105 [DONE] SafeAreaView obsoleto → react-native-safe-area-context (aviso fuera)

### R-106 [DONE] Hoja final: solo "Finalizar"
### R-107 [DONE] Selector de números tipo ruleta (alarma del iPhone), sin "Usar"; números grandes con teclado; altura con cm/m
### R-108 [DONE] Iterar ≥ 3 veces con la prueba Jobs (refine + analyze)

## Pasada 2026-11-16

### R-109 [DONE] Documentación reutilizable: un solo prompt para otra app con la misma UX (`docs/UX-PLAYBOOK.md`)
### R-110 [DONE] Proponer funciones nuevas, convencer, revisarlas con 2 agentes UX y aplicar su feedback (`docs/PROPUESTAS-11k.md`: A resumen, B progresión, C récord en directo aplicadas; D discos descartada)

### R-111 [DONE] Bucle de 10 rondas: 2 agentes UX sugieren, solo se acepta lo perfecto, `/SteveJobs analyze` por ronda y la nota nunca baja (10 rondas, 77 → 87, ninguna nota bajó; `docs/LOOP-11l.md`)

## Pasada 2026-11-16 (tarde)

### R-115 [DONE] "Comprueba el progreso y continúa con las tareas": rondas 5–10 de la Fase 11l hechas con la misma receta, docs al día y commit (verificación: tsc 0 · tests 130/130 · export web OK · capturas 01–32 con 0 errores de consola · vídeo 324 fotogramas · prueba Jobs SÍ, 87)
### R-112 [DONE] Añadir al playbook todos los detalles aprendidos (`docs/UX-PLAYBOOK.md` §7 bucle y §8 lista de detalles)
### R-113 [DONE] Arreglar los pendientes salvo la vibración (ejercicios casi iguales; nombre del récord en 2 líneas)
### R-114 [DONE] Documentar estado y siguiente paso para otro agente (TASKS "Cómo continuar", PROGRESS, final de `docs/LOOP-11l.md`)

## Pasada 2026-11-16 (noche)

### R-116 [DONE] Aplazados: "Hacerlo ahora" disponible desde el primer momento (sustituye la regla de ~5 intentos de R-11) (verificación: captura 33; `POSTPONE_RETURN_AT` eliminado)
### R-117 [DONE] Títulos de ejercicio en la sesión: "como lo haría Steve Jobs" (decide la prueba Jobs) → minúsculas en negrita, sin MAYÚSCULAS (estilo Apple; capturas 05–07)
### R-118 [DONE] El detalle de ejercicio pasa a ser la hoja "¿Cómo se hace?" (una sola vista del ejercicio) (`DetailScreen` eliminado; captura 31)
### R-119 [DONE] Quitar los duplicados del catálogo de ejercicios (21 fusionados, 226 → 205; `scripts/dedupe_catalog.js`, `data/exercises/merged-ids.json`, migración del historial; tests)
### R-120 [DONE] Quitar todo lo duplicado en la app (Inicio sin "N sesiones este mes"; Historial sin "N ejercicios"; una sola vista de ejercicio)
### R-121 [⏸] No probar todavía en iPhone (decisión del usuario)
### R-122 [DONE] Seguir después con la siguiente tarea (Fase 15 InstaGym) mientras la prueba Jobs lo apruebe (Fase 15 hecha; Jobs SÍ, 89; capturas 11–13 y 34)

### R-123 [DONE] Descartar la Fase 14 (por qué se usa + favoritos de atletas) tras el NO de la prueba Jobs al plan (2026-11-16; anotado en TASKS)

### R-124 [DONE] Copia de seguridad: exportar e importar TODOS los datos (sesiones, perfil, fotos) a un archivo (2026-11-16, Fase 16; Jobs SÍ 90, tests 151/151)
### R-125 [DONE] Probar ya el aviso del descanso con el móvil bloqueado (notificación local; aprueba `expo-notifications`) (2026-11-16, Fase 16; Jobs SÍ 90, tests 151/151)
### R-126 [DONE] Fotos del diario como archivos (aprueba `expo-file-system`) (2026-11-16, Fase 16; Jobs SÍ 90, tests 151/151)
### R-127 [DONE] Descartar la calculadora de discos (2026-11-16)
### R-128 [DONE] Prueba en iPhone real: la hizo el usuario — "I tested already on iphone and works well" (2026-11-17)
### R-129 [DONE] Manuales completos para que otra app, desde cero y de forma autónoma, llegue a la misma calidad (2026-11-16; Fase 17, `docs/kit/`)
### R-130 [DONE] Después: 5 vueltas del bucle /stevejobs analyze → suggest → aplicar, para pulir la app para producción (2026-11-16; Fase 18, 86 → 90, `docs/LOOP-18.md`)
### R-131 [DONE] Aprobado `cd web && npm ci` → paridad web. Decisión: la web = build web de la app; Astro en la rama `web-astro` (2026-11-16, Fase 19)
### R-132 [DONE] Generar o buscar en internet las fotos de PROMPTS.md y llevar la cuenta de cuáles están hechas y cuáles no (2026-11-16; sin generador de imágenes aquí → dibujos reales de Everkinetic: 78/205 revisados e instalados; cuenta en `docs/fotos/STATUS.md`)
### R-133 [DONE] Un vídeo de YouTube (en inglés) por ejercicio, con un acceso en la ficha; ¿lo aprobaría Steve Jobs? (2026-11-16; Fase 20: 203 vídeos comprobados; Jobs: sí como fila de texto)
### R-134 [DONE] Vídeo incrustado en la app (no salir de la app); aprobado `react-native-webview` (2026-11-16; Fase 20, captura 35)
### R-135 [⏸] El usuario se encarga del resto de imágenes (142 ejercicios sin dibujo); pide ejecutar `npx expo run:ios` (no posible aquí: necesita macOS + Xcode) y pregunta por Netlify/Vercel (2026-11-16)
### R-136 [DONE] Web (solo web): una pantalla que pide unos datos y crea un entreno; sin perfil ni guardado; idioma arriba a la derecha (ES/NL/EN/FR); se adapta al tamaño de pantalla; 10 vueltas Jobs hasta Foco 10 (2026-11-16; Fase 21: 68 → 86, Foco 10, `docs/LOOP-21.md`)
### R-137 [DONE] Mostrar el dibujo de Everkinetic de cada ejercicio en las listas; dibujos parecidos para los que no tienen (2026-11-16; miniaturas en todas las listas; 78 con dibujo real; para el resto, sin generador aquí: prompts de línea + `add_drawings.py`)
### R-138 [DONE] Trabajo autónomo 8 h: dibujos parecidos a Everkinetic para el resto (buscar o dibujar), 5 vueltas Jobs analyze → suggest → aplicar en la web, y commit al final (2026-11-16; +13 dibujos reales encontrados → 78; dibujar a mano no da la calidad: prompts de línea para el usuario; 10 vueltas Jobs en la web)
### R-139 [DONE] Atribuir bien a Everkinetic según su licencia (CC BY-SA 3.0) (2026-11-17; autor + fuente + licencia + cambios en la hoja, Perfil y web; docs/CREDITOS-DIBUJOS.md por archivo; versiones modificadas CC BY-SA 3.0)
### R-140 [RETIRADO por R-148] Prompt exacto para OpenAI (estilo Everkinetic) para cada ejercicio sin dibujo + lista de imágenes siempre al día; lo ejecutará el usuario con Codex (2026-11-17; 254 prompts con la carpeta de ejemplos `docs/fotos/referencias/` y los 4 ejemplos a adjuntar; guía `CODEX-DIBUJOS.md`; generador y lista que se actualizan solos)
### R-141 [DONE] Icono de app y web muy atractivo, aprobado por Steve Jobs (2026-11-17; círculo de "serie hecha" monocromo; 3 rondas de conceptos; `docs/icon/`)
### R-142 [DONE] Paquete para App Store / Google Play: textos 4 idiomas, capturas a los tamaños exigidos, privacidad, eas.json (2026-11-17; Fase 22, `docs/store/`)
### R-143 [DONE] Nombres en inglés y neerlandés naturales (frase, material primero, sin comas) (2026-11-17; Fase 23, 205 × 2, tests)
### R-144 [DONE] Descartados de la crítica Jobs: dos lenguajes visuales, imagen de ejemplo y recorte de funciones (2026-11-17)
### R-145 [DONE] Sin imagen propia en el código, no mostrar imagen (ni la de ejemplo) en "¿Cómo se hace?" (2026-11-17; Fase 23, captura 40)
### R-146 [RETIRADO por R-148] Generar los 459 huecos con fotografía fitness mediante la API de OpenAI, con piloto de 12, revisión y aprobación antes de las 447 restantes. Guardar las imágenes candidatas separadas de producción y verificar su asociación por ID y posición.
### R-147 [TODO] Prompt para el agente web: dibujos estilo Everkinetic (líneas negras, fondo transparente; la app las tiñe de blanco), 3 por ejercicio, 459 que faltan, nombre `<id>-<n>.png`, devuelve zip + `pendientes.txt` (2026-11-17; `docs/fotos/PROMPT-AGENTE-WEB.md`, `LISTA-FOTOS-AGENTE.md`, `lista-fotos.txt`)
### R-148 [DONE] Quitar la opción OPENAI_API_KEY (generador de fotografías por API de OpenAI y guía Codex); buscar alternativa con Claude (2026-11-20; borrados `scripts/generate_exercise_photos.py`, `scripts/generate_drawings_openai.py`, `docs/fotos/FOTOGRAFIAS-API.md`, `docs/fotos/CODEX-DIBUJOS.md`, `data/images/generated-photos/`)
### R-149 [DONE] Añadir a la app y la web los dibujos del agente (3 por ejercicio, `fittrack-dibujos/`), aunque no estén bien, y hacer la lista de los que hay que rehacer al estilo Everkinetic; commit y push (2026-11-21; 459 añadidos, 205/205 con 3; lista `docs/fotos/DIBUJOS-A-ARREGLAR.md`, 306)
### R-150 [DONE] Web sin historial: preguntar cuánto levanta en press de banca y recomendar pesos, series y repeticiones de toda la rutina según eso y el objetivo; solo en la web (2026-11-21; `lib/benchEstimate.ts`, 8 tests, captura `web-*-2b-banca`)
### R-151 [TODO] Rehacer los 306 dibujos de `docs/fotos/DIBUJOS-A-ARREGLAR.md` (agente web) (2026-11-21)
### R-152 [DONE] Web: botón "Empezar entreno" tras "Otro entreno" que sigue la sesión de verdad (tiempo, marcar series hechas, descanso con cuenta atrás…), solo en la web y minimalista (2026-11-21; `web/WebSession.tsx`, `lib/webSession.ts`, 8 tests, capturas `web-*-6-*`)
### R-153 [DONE] Web: ajustar series/repeticiones/ejercicios al tiempo elegido (con 1 h, como mucho 1 h) y añadir 1 h 30 y 2 h (2026-11-21; `lib/webFit.ts`, test de 60 combinaciones, captura `web-*-2c-2h`)
### R-154 [DONE] Web: aclarar bajo "Press de banca" que es solo una estimación para ajustar el entreno (2026-11-21)
### R-155 [DONE] Web: durante la sesión, ver cómo se hace el ejercicio (como en la explicación del ejercicio) para visualizarlo mientras se hace (2026-11-21; dibujo animado + "¿Cómo se hace?", captura `web-*-6-como`)
### R-156 [DONE] Feedback de uso del usuario tras probar la web: aplicarlo en la app y en la web (2026-11-21; Fase 24, R-157…R-172; futuros R-173/R-174 en `FUTURE_TASKS.md`)
### R-157 [DONE] Web: tocar el logo o el nombre vuelve al inicio (en la sesión, pide "¿Terminar?") (2026-11-21)
### R-158 [DONE] Web: el contador de series/ejercicios y "Siguiente" estaban mal (en el descanso decía "Serie 3 de 3" tras la 1.ª); ahora "Ejercicio n de m · Serie n de m", "x/y series" y lo siguiente correcto (2026-11-21; tests)
### R-159 [DONE] El móvil vibra al acabar el descanso: app ya vibraba (+ aviso bloqueado); web: vibración (Android), háptico de iOS 18+ (interruptor nativo) y pitido corto (Safari en iPhone no tiene API de vibración) (2026-11-21; probar en el iPhone del usuario)
### R-160 [DONE] Durante la sesión, sin créditos/copyright: pantalla entera para entrenar (pie de la web oculto; hoja "¿Cómo se hace?" sin crédito en la sesión; los créditos siguen en el inicio de la web, Perfil y Ejercicios) (2026-11-21)
### R-161 [DONE] Dibujos: mostrar 1 (inicio) y 2, alternando 1-2-1-2; el 3.º (final) está mal en muchos: ya no se muestra en ningún sitio (2026-11-21)
### R-162 [DONE] Logo nuevo: hombre fuerte levantando peso (dibujo de la app, sentadilla con barra, Everkinetic CC BY-SA), negro con líneas blancas sobre disco blanco, fondo negro; versión "mark" para tamaños pequeños (2026-11-21; `scripts/make_logo.py`)
### R-163 [DONE] Mostrar cómo cargar el peso: discos por lado con barra de 20 kg, o mancuernas por mano, y el total (app y web) (2026-11-21; `lib/plates.ts`, `components/LoadLine.tsx`; sustituye la decisión R-127 de 2026-11-16 por petición expresa)
### R-164 [DONE] En el descanso: si sigue el mismo ejercicio, consejo al azar (descansar, beber, comer); si cambia, vista previa del siguiente (dibujo en movimiento, series, carga, "¿Cómo se hace?") (app y web) (2026-11-21; `components/RestPreview.tsx`)
### R-165 [DONE] Objetivo "Abdominales" además de músculo, fuerza… (añade core: 3 ejercicios) (2026-11-21)
### R-166 [DONE] Elegir varios objetivos a la vez y diseñar el entreno con todos (media de series, reps y descanso) (app: hoja de inicio y asistente; web) (2026-11-21; `schemeFor`)
### R-167 [DONE] Entre series, consejos de qué comer y beber antes y después (comida, batido de proteína…) — dentro de los 16 consejos de R-164 (2026-11-21)
### R-168 [DONE] Opción "Cansadísimo" al definir el entreno: muy ligero (60 % → 85 % del peso, una serie menos), el peso sube en cada ejercicio (app: energía "Cansadísimo"; web: "¿Cómo estás hoy?") (2026-11-21; `applyTired`)
### R-169 [DONE] Web: guardar el entreno como texto de WhatsApp o JSON y enviarlo a tu chat; importar pegando la conversación entera para tener historial (se usa para los pesos) (2026-11-21; `lib/webLog.ts`, `web/WebHistory.tsx`; copia solo en el navegador)
### R-170 [DONE] Al terminar, un mensaje motivador al azar de David Goggins (30+) (2026-11-21; 32 mensajes **inspirados en** sus libros, sin comillas: regla de oro, no hay fuente verificable de citas literales)
### R-171 [DONE] Pesos de discos y mancuernas según los estándares: barra de 2,5 en 2,5 (mín. 20), mancuernas 1–10 de 1 en 1, 12–30 de 2 en 2, luego de 2,5 en 2,5; máquinas de 5 en 5; en recomendaciones, rueda de peso, botones − / + y progresión (2026-11-21; `lib/plates.ts`, tests)
### R-172 [DONE] "Extra mile": con el plan cumplido, un ejercicio más; racha de Extra mile para compartir con amigos (app y web) (2026-11-21)
### R-175 [DONE] 5 vueltas Jobs (analyze → suggest → aplicar) con nota tras cada una, sin contar dibujos ni la prueba en iPhone; commit al final (2026-11-21; Fase 25: 71 → 75 → 79 → 82 → 84 → 86)
### R-173 [FUTURO] Objetivo de calorías por entreno y, si no se cumple, sugerir ejercicio según la frecuencia cardiaca acumulada (`FUTURE_TASKS.md`)
### R-174 [FUTURO] Conectar con Google Health / Fitbit: iniciar ejercicio en segundo plano y calorías en tiempo real (`FUTURE_TASKS.md`)
### R-176 [DONE] Cambiar el orden de los ejercicios durante la sesión, en app y web (2026-11-22; hoja "Cambiar" → Orden con Subir/Bajar y "Hacerlo más tarde"; `components/ChangeSheet.tsx`, `lib/sessionFocus.ts`, `lib/webSession.ts`, tests)
### R-177 [DONE] Cambiar un ejercicio por otro parecido (máquina no disponible) sin perder lo hecho, en app y web (2026-11-22; 3 alternativas de `suggestAlternatives` con su propio peso; las series hechas se quedan con el original; capturas 33, 41, `web-*-6-cambiar`)
### R-178 [DONE] Contador de la sesión (ejercicio actual / hasta el final) revisado en app y web (2026-11-22; app: la tarjeta actual avanza sola al acabar un ejercicio, "Ejercicio n de m · Serie n de m", "Siguiente" = próximo pendiente, Finalizar cuando no queda nada; app y web: el descanso ya no empieza 1 s por encima del total; tests)
### R-179 [NO SE HACE] Mensajes de David Goggins como citas literales suyas: no hay fuente verificable de cada frase (regla de oro) y reproducir frases de sus libros con su nombre en una app comercial plantea problemas de derechos de autor y de imagen; por indicación del usuario ("si no, déjalo como está") siguen como "Inspirado en David Goggins". → nombre quitado en R-182
### R-180 [DONE] Lo necesario para subir la app a App Store y Google Play (2026-11-22; ya existía `docs/store/` (R-142); capturas de tienda regeneradas con el logo y las funciones nuevas; números de build automáticos en EAS (`appVersionSource: remote`, `autoIncrement`)). ⛔ Cuentas, `ascAppId`/`appleId` en `app/eas.json` y envío: usuario
### R-181 [DONE] Instrucciones para probar y publicar con TestFlight (el usuario ya tiene Apple Developer Program; sustituye a la petición de Sideloadly) (2026-11-22; `docs/store/README.md` → "Probar en tu iPhone con TestFlight")
### R-182 [DONE] Quitar el nombre "David Goggins" del mensaje final (app y web) para evitar el rechazo de Apple (2026-11-22; decisión del usuario; también se reescribieron 8 mensajes que eran frases características suyas; test que lo impide)
### R-183 [DONE] Arreglar las mancuernas: ejercicios con mancuernas que no decían "por mano" (2026-11-22; 9 ejercicios con `equipment: dumbbell`; los de una sola mancuerna dicen "Una mancuerna de X kg" y no "2 ×"; tests)
### R-184 [DONE, sin commit] Más variedad de ejercicios: que no salgan siempre los mismos aunque cambie; por grupo muscular y con sentido (2026-11-26, feedback del gimnasio). Causa: el generador era determinista (relevancia → nombre) y la web priorizaba siempre los mismos clásicos. Ahora `generateWorkout({ seed, variety, avoid_ids })`: azar reproducible, lo de las 4 últimas sesiones baja, el primero de cada grupo es multiarticular (app y web). Tests: 10 sesiones → 10 mezclas y 37 ejercicios distintos; sin semilla sigue determinista
### R-185 [DONE, sin commit] Al cambiar ejercicio: la app recomienda el siguiente o el usuario elige a mano buscando por nombre en cualquiera de los 4 idiomas, y la app dice si sirve (2026-11-26). Hoja "Cambiar" (app y web): "Te recomendamos" (1) + "Otras opciones" (3, "Ver N más", hasta 12; en brazos, tríceps por tríceps y bíceps por bíceps) + "O elígelo tú" (buscador sin tildes y por palabras; cada resultado: "Sirve · grupo", "Otro grupo · grupo" o "Necesita material que no tienes"). Tests de búsqueda ES/NL/FR/EN y del veredicto; capturas 33, 42, 43 y web `6-cambiar(-buscar)`
### R-186 [⛔ decisión del usuario] Crear un ejercicio propio que no esté en la base (nombre libre). La búsqueda ya cubre los 205 ejercicios en 4 idiomas; uno propio necesita decidir cómo se guarda (historial, marcas, dibujo, idiomas)
### R-187 [DONE, sin commit] Aplicar las sugerencias de la prueba Jobs sobre R-184/R-185 (2026-11-26): orden plegado, alternativas del mismo tipo, sin variantes raras al abrir un grupo. Tests 217/217; Jobs 88
### R-188 [DONE, sin commit] Durante el descanso, poder cambiar el ejercicio siguiente desde su vista previa sin que se pare el contador, en tiempo real (2026-11-26; app y web). Botón "Cambiar" junto a "¿Cómo se hace?" en "A continuación"; la hoja muestra "Descanso · m:ss" en vivo; el contador se basa en una hora de fin y cambiar no lo toca. También: alternativas de la misma familia de movimiento (un curl por otro curl; antes salía "Axe Hold"), "pullover" ya no cuenta como multiarticular. Tests 221/221 (aperturas por aperturas: "Narrow" ya no cuenta como remo); capturas 45, 46 y web `6-descanso-cambiar`
### R-189 [DONE, sin commit] Preparar la app para subirla al App Store (2026-11-26). El paquete ya existía (R-142, R-180, R-181: `docs/store/`, `eas.json`, capturas, fichas en 4 idiomas, privacidad/soporte). Añadido el manifiesto de privacidad iOS (`ios.privacyManifests` en `app/app.json`: sin rastreo, "Data Not Collected", motivos de UserDefaults/FileTimestamp/SystemBootTime/DiskSpace) para evitar el aviso ITMS-91053. Verificado: `expo config` OK, `expo export --platform ios` OK (2,9 MB hbc), tsc 0, tests 221/221. ⛔ Usuario: App Store Connect + `appleId`/`ascAppId`, web publicada (URLs de privacidad/soporte), `eas build --auto-submit`, prueba en iPhone (R-128)
### R-190 [DONE] La app de iPhone como la web (2026-11-26, por Discord): Inicio como la web pero con calendario y lo que toca hoy (cambiable, con Cansadísimo); pesos según el historial en vez de la pregunta de la banca; mantener el test de marcas y el Perfil; seguir la sesión, "cómo se hace", etc. exactamente como en la web; importar entrenos hechos con la web sin borrar el historial; borrar entrenos concretos; la web sin cambios. Hecho: `AppPlanner` (WebPlanner en modo app), `HomeBelow`, `WebSession` con `onState/onFinished/noExtra`, `lib/appSession.ts`, `benchmarksFromHistory/levelFromHistory`, `store.putSession/importSessions`, `ImportWebSheet`. Tests 229/229 (R-190: guardar, importar sin duplicados, borrar uno); capturas 01–27, vídeo, web 3 anchos sin cambios de comportamiento; Jobs SÍ
### R-191 [DONE] Aplicar las 3 sugerencias de la prueba Jobs y acercar primera impresión y foco al 10 (2026-11-26). Historial con la tarjeta de la web y "Eliminar" en píldora; primer arranque con "Establecer marcas" junto al consejo; con historial, Inicio = entreno de hoy ya creado + "Empezar entreno" fijo (Cambiar → preguntas de la web; Cansadísimo a un toque); sin cabecera/créditos en Inicio de la app; peso corporal bien clasificado (sin kg; app y web). Tests 230/230; capturas 01–27, vídeo, web 3 anchos; Jobs SÍ
### R-192 [DONE] Aplicar lo que falta para el 10 de la prueba Jobs (2026-11-26): Perfil más simple (sin "Objetivo"; tarjeta de la web), "Hoy toca" sin nivel, filas más cortas, "Otro entreno" discreto, háptico al terminar. Prueba en iPhone: la hace el usuario
### R-193 [DONE] La rueda para elegir peso y números, súper fluida (2026-11-26): animación en el hilo nativo sin re-render al deslizar, giro 3D como la del iPhone, unidad fija, clic háptico, inercia natural. Verificado: desplazamientos exactos por filas (web), capturas 28–29; fluidez real: iPhone (usuario)
### R-194 [DONE] Detalles para la App Store como versión 1.1 (2026-11-26): `app.json` 1.1.0; ficha en EN/ES/NL/FR con novedades 1.1 (≤ 500), promo (≤ 170) y descripción nueva; capturas de tienda 1–5 por idioma (Apple 1320×2868, Google 1080×2160) con titulares nuevos
### R-195 [DONE] Inicio de la app exactamente como la web + calendario (2026-11-26): cabecera con idiomas, preguntas, "Crear entreno", tarjeta del entreno y créditos como la web; fuera "Hoy toca" ya creado, botón fijo de empezar, frase de recomendación, enlace discreto y botón del primer arranque. Lo que toca hoy sigue marcado por defecto (sin texto). Calendario y filas debajo
### R-196 [DONE] Toda la app con los colores de la web (solo tema Noche; fuera temas y foto de Inicio de Perfil); créditos fuera de Inicio (en Perfil); guardar en cada entreno los objetivos elegidos (varios, se ven en Historial) y entrenar según ellos; Salud: Apple Salud (HealthKit, `@kingstinct/react-native-healthkit`) y Health Connect (`react-native-health-connect`), aprobado por el usuario: al terminar se guarda "Entrenamiento de fuerza" con inicio y fin reales y se leen pulso medio/máx. y calorías activas de ese intervalo (Fitbit en Android vía Health Connect); se reintenta al abrir la app (2 días). Política de privacidad actualizada (4 idiomas). Tests 231/231; export iOS y Android OK
### R-197 [DONE] Pestaña "Progreso" (pregunta Jobs, 2026-11-26): calendario, Historial, Ejercicios y Establecer marcas salen de Inicio a su propia pestaña; Inicio solo crea el entreno (igual que la web)
### R-198 [DONE → R-200] Barra de navegación: opciones presentadas; el usuario eligió D
### R-199 [⛔ decisión del usuario] Fitbit en iPhone: el app de Fitbit no escribe en Apple Salud; haría falta la Web API de Fitbit (registro de app en dev.fitbit.com, OAuth, dependencia expo-auth-session) y los datos llegan tras sincronizar la pulsera (no en vivo)
### R-200 [DONE] Barra flotante estilo iOS/Instagram (opción D, 2026-11-26): translúcida con desenfoque real (`expo-blur`, aprobado), bordes redondos, encima del contenido; al bajar se encoge a una píldora con la pestaña actual y al subir crece (`lib/navScroll.tsx`, muelle); iconos vectoriales propios (SVG: mancuerna, calendario, persona; rellenos al estar activos). Las figuras de Everkinetic como iconos se descartaron (ilegibles a 24 pt; criterio Jobs). Sonda: 216×64 → 52×52 al bajar → 216×64 al subir. + Resalte que se desliza entre pestañas (muelle). Sin commit por petición del usuario
### R-201 [DONE, sin probar en dispositivo] Pulsómetro Bluetooth estándar (servicio 0x180D, `react-native-ble-plx`, aprobado): conectar en Perfil → Salud; en la sesión se conecta solo, muestra el pulso en vivo junto al reloj y guarda media y máximo. No es el protocolo privado de Fitbit (no se hace ingeniería inversa)
### R-202 [DONE, sin commit] 20 vueltas Jobs (2026-11-26): código muerto de temas fuera; fundido tras la barra; tocar la pestaña activa = arriba / volver a la raíz (Instagram, X, Google); muelle al pulsar y salto al activar; punto "nuevo" en Progreso tras guardar; Inicio con zona sólida tras el botón; reloj y pulso centrados; un solo selector de idioma (Inicio); "Empezar entreno" fijo encima de la barra; estado vacío en Progreso; VoiceOver lee "nuevo"; "Reducir movimiento"; kg sin partir; "Importar" como píldora; pegado sin corrector; "↺" → "Usar la rueda". Tests 231/231, tsc 0

### R-203 [DONE, sin commit] Barra: el cambio de tamaño al hacer scroll iba a tirones (2026-11-27). Causas: muelle con rebote (ζ≈0,74) que extrapolaba anchos/altos negativos; animación de ancho, alto y relleno en el hilo JS (re-layout y desenfoque redimensionado en cada fotograma); umbral de 6 px por evento (parpadeo con el rebote de iOS y el temblor del dedo); `active=null` en el detalle de ejercicio dejaba la barra a 0 de ancho; el último `y` se compartía entre pantallas. Ahora: solo escala 0,84 + bajar 8 px + atenuar las otras pestañas, en el hilo nativo (`timing` 240 ms, sin rebote); histéresis de 28 px seguidos, el rebote no cuenta, páginas con < 140 px de recorrido no encogen, cada pantalla empieza grande. Sonda en Chrome (Perfil e Inicio con plan, 9 pruebas cada una: lento, < histéresis, temblor ±8, lanzamientos, final + rebote, giro a mitad): ancho siempre entre 241,92 (=288×0,84) y 288, sin pasarse, sin parpadeos; tocar la pestaña activa → arriba y grande; cambiar de pestaña → grande
### R-204 [DONE, sin commit] "¿Cómo se hace?" en la app: los dibujos se alternan solos 1, 2, 1, 2… (1,2 s, como la miniatura de la sesión web); tocar la imagen pausa/reanuda (WCAG 2.2.2, "En pausa" en la línea de posición). Comprobado en Chrome: alterna cada 1,2 s y la pausa lo detiene
### R-205 [DONE, sin commit] Versión 1.2 (2026-11-27, prueba en iPhone): añadir una foto tardaba demasiado. Causa: permiso de fototeca + pantalla de recorte + la foto entera en base64 por el puente JS. Ahora: selector del sistema sin permiso (iOS 14+), sin recorte, URI del archivo comprimido (calidad 0,7) y copia a documentos al guardar; la foto se ve al instante. La foto de Inicio sigue en data URL (`pickPhoto({ dataUrl: true })`). `app.json` 1.2.0
### R-206 [DONE, sin commit] Final del entreno: antes solo "Nuevo entreno" (confuso). Ahora, bajo las cifras: Añadir foto, comentario (justo debajo de la foto) y "Guardar entreno" (`SaveWorkout`), que adjunta foto y comentario al entreno guardado, avisa "Guardado en tu historial" y vuelve a Inicio. Teclado: Intro = listo (`submitBehavior="blurAndSubmit"`), se cierra al tocar fuera o al arrastrar y el campo sube sobre el teclado (`automaticallyAdjustKeyboardInsets`). Historial: comentarios justo debajo de la foto; Intro = publicar y cerrar el teclado. Comprobado en Chrome: el comentario aparece en Historial
### R-207 [DONE, sin commit] Importar entrenos de la web: de Historial a Perfil (tarjeta "Entrenos de la web" con botón "Importar entrenos de la web"); la hoja explica 3 pasos numerados, sube con el teclado (KeyboardAvoidingView) y cierra el teclado al importar. La fila Historial de Progreso ya no dice "importar de la web"
### R-208 [HECHO · sin commit] Usuario (2026-11-28, Discord): "adapta el tiempo de descanso a los pesos, tiempo de sesión, objetivo, etc." → `lib/rest.ts`: planRest (objetivo + carga ≥ 85 %/≤ 5 reps +45 s, ≥ 75 % +15 s, multiarticular +15, aislado −15, Cansadísimo +15; 30–240 s en pasos de 15), fitRests (el entreno cabe en el tiempo elegido), liveRest (reps falladas +15 s; si vas tarde hasta −30 %, suelo 45 s en pesadas); motivo en una línea bajo la cuenta atrás. Tests +10
### R-209 [HECHO · sin commit] Usuario (2026-11-28): "adapta los pesos a usar en base a los datos históricos" → `progression.historyWeight`: hasta 6 sesiones en 8 semanas; todas las reps → siguiente peso estándar; falladas → igual; falladas dos veces → un escalón menos (−5 %); > 3 semanas → −10 %; > 8 semanas → sin propuesta; otras reps → desde el 1RM de las 3 últimas (la reciente ×2). Motivo junto al peso ("sube desde 60 kg"). Tests +8
### R-210 [HECHO · sin commit] Usuario (2026-11-28): "crea un nuevo tipo de sesión que sea solo estiramientos, que puedas hacer en casa o sin equipamiento"
### R-211 [HECHO · sin commit] Usuario (2026-11-28): "¿un dashboard que muestre el progreso de cada músculo? ¿Lo recomendaría Steve Jobs?" → propuesta: en Progreso, una fila por músculo (fuerza estimada ahora vs hace 4 semanas, series esta semana, aviso si lleva días sin entrenarse); "Sí. Añádelo, siguiendo siempre a Steve Jobs y sin que la app pierda el foco". **"No commitees los cambios hasta que te lo diga. Cambios para web y apps."**
### R-212 [HECHO · sin commit · ⛔ iPhone] Usuario (2026-11-28): "mejora el estilo y diseño de las notificaciones de la app iOS. ¡Que sean excelentes!"
### R-213 [HECHO · sin commit] Usuario (2026-11-28): "que los ejercicios que usan el mismo material (banco, mancuernas…) vayan seguidos, para moverse lo menos posible" + "la prioridad no es entrenar el mismo músculo 3 veces seguidas aunque sea el mismo banco" → `lib/station.ts`: se encadena el mismo puesto solo si cambia el músculo; multiarticulares primero; nunca el mismo músculo 3 veces seguidas. Tests +6
### R-214 [HECHO · sin commit] Series de calentamiento automáticas en el primer ejercicio del día (idea propuesta, aceptada 2026-11-28)
### R-215 [⛔ build iPhone] Cuenta atrás del descanso en la pantalla bloqueada / Dynamic Island (Live Activity: extensión nativa + dependencia → aprobación y build)
### R-216 [HECHO · sin commit] Semana de descarga sugerida desde tus datos (idea aceptada)
### R-217 [HECHO · sin commit] Momentos de récord personal al terminar (idea aceptada)
### R-218 [HECHO · sin commit] Usuario: "que el descanso sea científicamente el mejor para el objetivo" → `GOAL_REST` con fuentes (NSCA; Schoenfeld 2016; Grgic 2017; Singer 2024). "¿Vídeos para los estiramientos?" → 16 vídeos comprobados con oEmbed (`data/exercises/videos.json`, clave `stretch:<id>`)
### R-219 [HECHO · sin commit] Usuario: "en el curl predicador, añade peso total y el peso que necesitas con la barra típica y discos al lado (no sé lo que pesa la barra)" → barra Z / predicador: "20 kg en total · barra Z típica de 10 kg + 5 por lado" con los discos dibujados; nunca por debajo de la barra (`plates.ezBar`, `EZ_BAR_KG`)
### R-220 [HECHO · sin commit] Usuario: "al recomendar entreno, una opción abajo para crear entrenamiento desde 0" + "en tiempo real: eliges ejercicio, reps, peso y al acabar eliges el siguiente; para quien no planea" → entreno libre (`startFree`, `addFree`, `addSet`; hoja `AddExerciseSheet`): Otra serie · Siguiente ejercicio · Terminar, con descanso, calentamiento y pesos del historial
### R-221 [HECHO · sin commit] Usuario: "al acabar, la foto: elegir de la galería o hacerla en el momento" → Hacer foto · De la galería (`takePhoto`); arreglado `cameraPermission: false` en app.json (borraba el texto de cámara de iOS) y añadido CAMERA en Android
### R-222 [YA EXISTÍA] Usuario: "si una sesión incluye récords, el día en verde en el calendario" → ya lo hacía (`recordDays`, RECORD_GREEN); el resumen "Nuevo récord personal" usa la misma regla
### R-215 [EN CURSO · ⛔ instalación] Usuario: "implementa 2 (Live Activity) y lo pruebo yo en el iPhone; añade todo lo necesario" → expo-widgets + @expo/ui (SDK 58); pedido al usuario que lo instale (`npx expo install expo-widgets @expo/ui`)
### R-224 [HECHO · sin commit] Usuario (2026-11-28, Discord): "que el calentamiento se haga junto con el primer ejercicio. Y aplica los cambios de Steve Jobs; quiero ver capturas de Inicio antes y después" → calentamiento siempre en el primer ejercicio con peso (nunca en uno posterior; si es < 10 kg, sin calentamiento) y se ve en el plan bajo ese ejercicio ("Antes, calentamiento: 35 · 50 kg"); Jobs: tres puertas en Inicio (Con plan · Libre · Estirar; fuera el chip Estiramientos), filas del plan sin descanso, motivo del peso solo si cambia algo (fuera "igual que la última vez"), contador y barra de la sesión solo con series de trabajo, Tus músculos solo con los entrenados (+ "Aún sin entrenar: …"), "Siguiente: …" en los últimos 5 s de cada estiramiento

### R-225 [EN PAUSA: el usuario aprobó las puertas ("¡se ve genial!")] Usuario (2026-11-28, Discord): "en cualquier caso, estiramientos debería estar en la misma categoría que abdominales, crear músculo, etc." → propuesto: chip "Estiramientos" bajo OBJETIVO (puertas: Con plan · Libre); al elegirlo, las demás preguntas se cambian por los minutos. Esperando confirmación
### R-226 [HECHO · sin commit] Usuario (2026-11-28): "¿estirar puede ser más largo o no merece la pena? ¿Una sección 'En casa' solo sin peso? ¿O sería demasiado? Brainstorm" → propuesto: estirar 5–20 min (lo que cuenta es el total semanal; con 16 estiramientos, 30 min repetiría) + "5 min de estiramientos de lo entrenado" al terminar un entreno; "En casa" ya existe ("Sin material") pero escondido → subir "¿Dónde entrenas?: Gimnasio · Casa con mancuernas · Casa sin nada" a la primera pregunta de "Con plan", recordando la última; más adelante ~40 ejercicios sin material. Descartado: 4.ª puerta, renombrar Estirar. Esperando sí → Usuario: "¿Puedes añadir C + D? Usa vídeos de YouTube para explicar los ejercicios" y luego "para el en casa, solo añade un tick de sin material o no. Por defecto, asume gimnasio" → C: fuera la pregunta de material (3 opciones); un solo tick "Sin material" en Con plan y Libre, gimnasio por defecto al abrir (no se recuerda); "Sin material" quita barra y paralelas (fondos en silla sí). D: 15 ejercicios sin material curados (`source: "curated"`, 220 en total): sentadilla sin peso, zancada atrás y lateral, búlgara con silla, puente a una pierna, talones sin peso, bird dog, ángeles boca abajo, Y-T-W, plancha con toques, gusano, flexiones diamante, fondos en silla, escaladores, saltos de patinador; nombres y pasos en 4 idiomas; vídeo de YouTube comprobado con oEmbed en cada uno (Born Fitness, Horton Barbell, Back2Basics, Nottingham Physio…); sin dibujo todavía (la miniatura usa el icono del grupo)
### R-227 [HECHO · sin commit] Usuario (2026-11-28): "Dale la misma prioridad a todos. A los que no tengan un dibujo válido, ponles la caja vacía, ya que aún se puede ver el vídeo. ¿Puedes pasar el check de Steve Jobs?" → `PREFER` ya no exige dibujo (solo movimiento y básicos); `ExerciseThumb` sin dibujo = caja vacía (sin icono de grupo); Jobs analyze tras las capturas
### R-228 [HECHO · sin commit] Usuario (2026-11-28): "¿Puedes aplicar esos consejos? Cuando no haya foto, que se vea el vídeo. Y si hay foto, que se quede como ahora." → aguantes en segundos (`HOLD_IDS`: plancha, plancha lateral e invertida, hollow hold, L-sit, sentadilla en pared, pino en pared, colgarse, aguantes con mancuerna/polea): plan "3 × 30 s" (45 s con resistencia), sesión "Empezar · 30 s" + cuenta atrás grande (vibra y marca la serie; "Hecho" guarda lo aguantado), historial "30 s", sin 1RM ni récords; en la sesión, sin dibujo la caja muestra ▶ "Ver vídeo" y al tocarla el vídeo se ve ahí (no se reproduce solo: sonaría en cada serie); con dibujo, como antes
### R-229 [HECHO · sin commit] Usuario (2026-11-28): "Cuando acabes, pasa el test de Steve Jobs 10 veces corrigiendo errores menores que vayas encontrando. Plantea múltiples tests, y corrige los fallos que encuentres" → 10 rondas (detalle en PROGRESS): 5 fallos reales arreglados (resumen e historial web contaban el calentamiento, aguante parado antes cambiaba las series siguientes, promesa falsa en el escritorio, calentamiento en 15 kg) + pulido; +27 tests (323)
### R-230 [HECHO] Usuario (2026-11-29, Discord): "Eso del calentamiento no está claro. Simplemente, no menciones que es calentamiento y al primer ejercicio, añádele dos series con pesos bajos para calentar" → las 2 series ligeras son series normales en el plan ("1 × 8 · 35 kg", "1 × 4 · 52,5 kg", "4 × 10 · 70 kg"), la sesión ("Serie 1 de 5", 0/16), el descanso (1 min, sin motivo) y el resumen; fuera los 3 textos de calentamiento (4 idiomas). Siguen sin guardarse en el historial (no bajan los pesos recomendados ni cuentan como récord)
### R-231 [HECHO · ⛔ probar en móvil] Usuario (2026-11-29, Discord): "Las vibraciones de las notificaciones, cuando la notificación salta, no cuando abro la aplicación. Y que al leer las notificaciones, se borren del teléfono. ¿Es posible?" → la app solo vibra si estaba abierta al acabar el descanso (`buzzOnRestEnd`); en segundo plano avisa la notificación (la vibración la pone el sistema) y el descanso no se quita hasta volver (quitarlo cancelaba el aviso si aún no había salido); al abrir la app se borran los avisos ya mostrados (`clearAlertsOnOpen`). Leerlos en la pantalla bloqueada sin abrir la app no se puede detectar
### R-232 [HECHO] Usuario (2026-11-29, Discord): "entre serie y serie, aumentar y adaptar peso si el objetivo se ha conseguido […] lo más cerca posible del fallo, pero sin alcanzarlo" + "No hagas la pregunta cuántas más podías hacer. Eso estímalo tú en real time en base a cómo progresas" → `lib/autoLoad.ts`: margen estimado con las series de hoy (reps cumplidas, de más o falladas, y lo que cuesta cada salto, Epley). Cumplida y con margen → un escalón más; falta 1 o no hay margen → igual; faltan 2+ → un escalón menos; nunca vuelve a un peso fallado hoy. Cansado o semana ligera: nunca sube. Fuera: series ligeras, aguantes, peso corporal, cardio y test de marcas. Resumen e historial web: una línea por peso; la próxima sesión empieza en el peso más alto cumplido. Límite: la app solo sabe las reps que apuntas antes de "Serie hecha"
### R-233 [HECHO] Usuario (2026-11-29, Discord): "los tiempos de descanso siguen siendo 1:30" + "arregla lo de los descansos" → dos causas: (1) el plan se llenaba con los descansos viejos y luego se recortaba siempre el más largo; (2) la sesión contaba el tiempo distinto que el plan, así que un plan justo podía parecer ir tarde desde el principio y acortaba los descansos. Ahora: descansos buenos primero, sitio para las series ligeras, menos series si no cabe (`trimSets`) y, solo como último recurso, todos los descansos en proporción; plan y sesión comparten la cuenta (`workSec`, `LIGHT_REST`)
### R-234 [HECHO] Usuario (2026-11-29, Discord): "En la pantalla de descanso, ver el peso y repeticiones del ejercicio, y ser capaz de cambiarlo" → − / + de la próxima serie (o del ejercicio siguiente) sin parar el contador (`setNext`: las reps son el nuevo objetivo); el aviso de la pantalla bloqueada usa los valores nuevos y no se duplica con cambios seguidos (`turn`)
### R-235 [HECHO] Usuario (2026-11-29, Discord): "En los descansos no enseña la serie siguiente. Es confuso… al enseñar las series, siempre enseña la siguiente. En el descanso antes de la última se debería ver 21/21" → el contador de arriba es la serie que toca (`setNumber`: 1/21 en la primera, 2/21 ya en su descanso, 21/21 en el descanso antes de la última); la barra sigue siendo lo hecho; en el descanso, "Siguiente: Serie 4 de 5" destacado y, si cambia de ejercicio, su nombre y su serie
### R-236 [HECHO] Usuario (2026-11-29, Discord): "Lo de siguiente serie también quítalo. Solo que se vea el total arriba" → fuera "Siguiente: Serie n de m" en el descanso y en la serie (sustituye al "Siguiente" destacado de R-235); queda el contador de arriba. Si cambia el ejercicio, se sigue diciendo su nombre
### R-237 [HECHO · ⛔ probar en móvil] Usuario (2026-11-29, terminal): "¿Puedes añadir estos cambios a la web y ambas apps, y confirmar que se han introducido sin ningún bug? Mientras compruebas esto, corrige los bugs que veas y a la vez mejora la UX" + "también haz update a la versión" → versión **1.3.0**. Bugs: (1) "Cambiar" tras una serie ligera daba 5 × 4 con el peso de 4 reps (`pendingWork`); (2) al cambiar, posponer u ordenar, las series ligeras no iban con el primero (`rewarm`); (3) el ejercicio cambiado no respetaba Cansadísimo / semana ligera ni su descanso; (4) "Cansadísimo" seguía puesto otros días y afectaba a Libre sin verse; (5) en Libre, elegir 8 reps contaba como fallar 2; (6) un aguante acabado con la app fuera vibraba al volver; (7) un doble toque podía dar por hechas dos series; (8) "Extra mile" acortaba descansos por "ir tarde"; (9) con 0 kg, las reps falladas pasaban a ser el objetivo; (10) los números pisaban el botón + en pantallas estrechas (visto a 320 px); (11) 36 % de los planes daban menos series a un ejercicio grande que a uno pequeño (`setToCut`, `balanceSets`: 0 %). UX: "A continuación" y el nombre una vez sobre sus botones; el peso solo se comenta si cambia; números alineados y botones fijos; consejo del plan al día; buscador sin texto cortado; "2 × 13" sin partir; Libre sin barra siempre llena; "Extra mile" en su línea
