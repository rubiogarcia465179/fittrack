# SPEC — FitTrack

App de gimnasio para el iPhone: empiezas a entrenar en dos toques, haces el
entreno ejercicio a ejercicio con descansos guiados y ves tu progreso. Sin
cuenta y sin servidor: todo se guarda en el teléfono.

Este documento dice **qué** debe ser el producto (la visión del usuario). El
**cómo** está en el código; el **estado** en `PROGRESS.md`; lo **pendiente**
y el orden de trabajo en `TASKS.md`; las reglas de trabajo en `CLAUDE.md` y
`AGENTS.md`.

## 1. Visión y principios (del usuario)

- **"En la intersección entre la alta tecnología y el arte."** Simple y
  elegante; la primera pantalla tiene que ser increíble.
- **Lo mínimo de toques.** Una pantalla, un trabajo, una acción principal;
  lo demás discreto o plegado.
- **Versión "Foco a 10"** (2026-11-15, rama `SteveJobs` → `main`): 3
  pestañas, Inicio que dice qué toca hoy, lo raro plegado. La versión
  anterior (5 pestañas, asistente) queda en la rama `v1`. Detalle en
  `docs/FOCO-1.0.md`. La prueba Jobs se pasa como producto completo (2.0).
- **Referencias de diseño:** la app de X (Twitter) en iOS para el estilo
  (negro puro, blanco, gris, separadores finos, barra inferior), y Apple /
  Tesla para la composición (estado arriba, foco, cero ruido).
- **Monocromo por defecto (tema Noche):** fondo negro, texto blanco,
  secundario gris. **Botones blancos con texto negro.** Otros temas
  elegibles en Perfil (ver Perfil). Lo marcado (días entrenados, series hechas,
  selección, marcas) en blanco con texto negro. Sin naranja; **el verde solo
  para récords** (día de récord, serie récord, punto en el resumen); el rojo
  solo en confirmaciones destructivas.
- **Guía de UX reutilizable**: `docs/UX-PLAYBOOK.md` (principios, sistema
  de diseño, patrones, lista del "no" y un prompt único para otra app).
- **Sin reloj ni batería** en ninguna pantalla.
- **Durante el entreno, solo el ejercicio actual**; el resto en una línea.
- **Prueba "Steve Jobs"** antes de cada versión (ver `CLAUDE.md §2`).
- **Nada inventado se presenta como real** (datos de wger con atribución;
  lo generado localmente o con IA, declarado).
- **Offline y privado.**

- **Icono** (R-141): círculo blanco con check negro sobre negro (el botón de
  "serie hecha"), a sangre; mismo disco en la pantalla de carga, el favicon y
  la cabecera de la web. Fuente y tamaños: `docs/icon/`.

## 2. Pantallas (app Expo)

> **R-190 (2026-11-26, manda sobre lo de abajo):** la app copia la web.
> **2 pestañas** (Inicio · Perfil). **Inicio** = la pantalla de la web
> (`WebPlanner` en modo app: qué entrenas — con lo que toca hoy según el
> historial ya marcado y una frase que lo dice —, objetivo, duración, material,
> Cansadísimo → "Crear entreno" → lista → "Empezar entreno"), **sin** la
> pregunta de la banca: los pesos salen del historial (progresión +2,5 kg si
> completaste las reps; para lo no hecho, una estimación desde tus marcas
> reales; nivel igual). Debajo: calendario (con el primer entreno), filas
> Historial · Ejercicios · Establecer marcas. **La sesión es la de la web**
> (`WebSession`, mismo componente) a pantalla completa, sin barra; se guarda en
> el historial al terminar (sin WhatsApp) y sobrevive a cerrar la app. El test
> de marcas usa la misma pantalla. **Historial**: "Importar de la web" (pegar
> WhatsApp/JSON; se añade, nunca se borra, sin duplicados) y "Eliminar" por
> entreno con confirmación. Perfil sin cambios. La pantalla de sesión vieja
> (`SessionScreen`) ya no se usa en la app (queda por sus utilidades).

Barra inferior estilo X: ancho completo, negra, línea fina arriba, **solo
iconos** (nombre en accesibilidad). **3 pestañas**:

| Pestaña | Trabajo | Acción principal |
|---|---|---|
| **Inicio** | Saber qué toca hoy y empezar | "Empezar sesión" |
| **Entrenar** | Hacer el entreno | "Siguiente ejercicio" → "Terminar y guardar" |
| **Perfil** | Tus datos y ajustes | Registrar peso / altura |

Historial y Ejercicios **no son pestañas**: se abren desde filas de Inicio,
con barra "‹ Inicio" arriba (Inicio sigue marcado en la barra).

### Inicio (portada, sin título)
1. **Tu foto**, solo si la eliges en Perfil → "Apariencia" (auténtico o nada:
   sin foto de stock).
2. **"Hoy toca: <grupos>"** (p. ej. "Piernas y core"): el bloque de grupos
   (empuje / tirón / pierna) que hace más tiempo que no entrenas — el mismo
   que generará la hoja. Debajo, el objetivo y la duración que se usarán
   ("Crear músculo · 45 min"). Si ya entrenaste hoy, la etiqueta dice
   **"Próxima"** en vez de "Hoy toca". **"Cambiar"** pasa al siguiente bloque con un
   toque (por defecto no hay que decidir nada: cero fatiga de decisión).
   **Lunes**: el empuje (pecho) va al final, porque en muchos gimnasios es "el
   día de pecho" y los bancos se llenan (convención popular, explicada en una
   línea solo cuando cambia la propuesta y ya hay historial; nunca en el
   primer arranque). Con un entreno en curso: "Entreno
   en curso".
3. **"Empezar sesión"** (blanco) → **hoja "Tu entreno de hoy"**: duración
   (30/45/60/75 min), intensidad (suave/moderada/fuerte), **energía de hoy**
   (baja/normal/alta; baja = intensidad un nivel menos) y objetivo (crear
   músculo, perder peso, fuerza, perder grasa, definición, resistencia) →
   **"Continuar al entreno"** genera el plan. Recuerda la última elección.
   Con un entreno en curso: "Continuar entreno". **Un solo camino para
   empezar** (sin asistente ni "Personalizar entreno").
4. **Marcas personales**: las 3 mejores (1RM estimado) en tarjetas blancas;
   "Ver todo" despliega el resto. **Salen siempre de datos**: la mejor serie
   guardada (Epley) o el test "Establecer marcas"; gana el mayor.
   **Primer arranque** (sin marcas): tarjeta "Empieza por tus marcas" con
   **"Establecer marcas"** (test con los 5 clásicos: press de banca,
   sentadilla, peso muerto, press militar, curl con barra; calentamiento al
   60 % + serie de test, máx. 12 reps; el 1RM estimado fija los pesos).
5. **Calendario** del mes (lunes primero, círculos): días entrenados con el
   acento, **días de récord en verde llamativo** (`#00E676`, texto negro),
   hoy con anillo; leyenda "Día entrenado · N · Récord · N". Un día de récord
   = una sesión que supera la marca previa (la primera vez no cuenta).
   **Tocar un día entrenado abre el Historial de ese día** (con "Ver todas").
   **Sin sesiones (primer arranque) no hay calendario ni fila Historial**:
   la primera pantalla tiene un solo paso; aparecen con la primera sesión.
6. Filas: **Historial** (sin subtítulo: la leyenda del calendario ya da el
   número) y **Ejercicios** ("205 ejercicios, con cómo se hacen"; tocar uno
   abre la hoja "¿Cómo se hace?", la única vista de un ejercicio).
- Sin fecha, sin racha, sin volumen (decisiones del usuario).
- **Sin cuerpo 3D** (2026-11-15): la prueba Jobs lo suspendió (cadáver sin
  piel en la portada, choca con el estilo, quita foco). Vive en la rama
  `cuerpo-3d` (modelo anatómico Z-Anatomy) para retomarlo si se rediseña.

### Entrenar (sesión)
- **Fase 24 (R-163/R-164/R-170/R-172)**: bajo las series, cómo cargar el
  peso (discos por lado con barra de 20 kg / mancuernas por mano + total); la
  rueda de peso solo ofrece pesos estándar; en el descanso (barra inferior),
  consejo o vista previa del siguiente ejercicio; "Bien hecho" con mensaje
  motivador (propio, sin nombre de nadie) y "Extra mile" (con el plan cumplido; racha para
  compartir). Hoja de inicio: energía "Cansadísimo" y varios objetivos
  (incl. Abdominales).
- **Cabecera**: cerrar (descartar con confirmación) · **lo que entrenas**
  ("Espalda y brazos", como "Hoy toca"; 1–2 grupos sin cardio; si no,
  "Sesión"; en el test, "Marcas") + "x/y series hechas" · línea fina de
  progreso debajo. Lista: nombres hasta 2 líneas (nunca dos nombres
  truncados iguales).
- **Ejercicio n de m · Serie n de m** bajo el nombre (app y web). Al hacer
  la última serie de un ejercicio, la tarjeta pasa sola al siguiente
  pendiente; con todo lo demás hecho, la acción principal es Finalizar.
- **Cambiar** (junto a "¿Cómo se hace?", app y web; R-176/R-177): hoja con
  3 ejercicios parecidos ("Usar": lo hecho del original se guarda y el nuevo
  hereda las series que faltan, con su propio peso), "Hacerlo más tarde" (al
  final) y **Orden** (Subir / Bajar los pendientes). Sustituye a "¿Máquina
  ocupada?" en "Más opciones".
- **Añadir ejercicio**: con la lista vacía, círculo arriba (y **Sugerir**);
  con ejercicios, una línea de texto "+ Añadir ejercicio" al final de la lista
  (el ejercicio actual manda). Los detalles (fecha, duración, peso, altura, notas) van al
  final, en la hoja "¿Cómo ha ido?".
- **Ejercicio actual** (tarjeta): título en minúsculas y negrita, grupo (+ material si
  no es "otro") y 1RM estimado **de las series hechas** (sin contador "1/3");
  **progresión**: si la última vez (≤ 21 días) completaste todas las reps con
  W, hoy propone W + 2,5 kg con una línea gris "+2,5 kg · la última vez 3 × 8
  con 50 kg · **Mantener 50 kg**" (un toque vuelve a W; desaparece al hacer la
  primera serie; con energía baja, W sin línea); **"¿Cómo se hace?"** (fotos —de ejemplo,
  marcadas, hasta la Fase 13—, qué entrena y 3 pasos para principiantes);
  filas `nº · reps · kg · Hecha` (tocar un valor abre la **rueda** tipo
  alarma del iPhone: sin "Usar", el botón blanco muestra el valor; "Escribir"
  para números grandes; altura con cm / m). **El peso elegido se copia a las
  series pendientes siguientes.** **Récord en directo**: si una serie hecha
  supera tu marca (1RM, misma regla que el calendario), su número pasa a un
  círculo verde, la cabecera dice "Récord · 1RM ≈ X kg" y vibra una vez.
  **Una serie se da por hecha sola al indicar reps y peso** (cardio: minutos);
  el ✓ solo se activa cuando la serie está completa. **Sin datos de peso**
  (ni marca ni histórico) se muestra **"—"**: la app no inventa pesos;
  añadir / quitar última serie; **"Más opciones"** plegado: Sugerir
  ejercicio (mismo grupo) · ¿Máquina ocupada? → Ocupado / Fuera de servicio
  (se **aplaza** y se ofrecen alternativas con su propio peso; sus series ya
  hechas **se guardan y cuentan**; "Usar" / "Hacerlo ahora" lo convierten en
  el ejercicio actual) · Quitar ejercicio (con series hechas pide
  confirmación: "Cancelar | Quitar"). "Quitar serie" solo quita series
  **pendientes**. Pesos en múltiplos reales de disco (2,5 / 5 kg). En el
  test de marcas la 2.ª serie se rotula **"Test"** y el 1RM es texto.
- **Cardio**: `nº · min · km · intensidad · Hecha` y kcal estimadas (METs).
- **Resto de ejercicios**: filas planas (icono de línea, título, resumen
  `3 × 10 · 20 kg` o `20 min · 3 km`, series hechas, chevron).
- **Descanso**: al marcar una serie de fuerza empieza la cuenta atrás del
  plan (`rest_after`, 90 s por defecto) en la barra fija, con "+15 s" y
  "Saltar" (tras la **última** serie del entreno no hay descanso); al terminar, **vibración clara** (dos pulsos + háptico).
  Sobrevive a cambiar de pestaña. Futuro (⛔): estado y cuenta atrás en la
  pantalla de bloqueo (Live Activity / notificación) con "Serie hecha".
- **Barra fija**: a mitad → "Finalizar" (contorno) + **"Siguiente
  ejercicio"** (blanco); en el último → **"Finalizar"** (en todos los modos,
  también en Marcas). **Sin leyenda "Siguiente: X"** (el siguiente ya es la
  fila de debajo). La × pide confirmación ("Cancelar | Descartar"; el
  fondo bloquea y tocarlo cancela) **solo si hay series hechas**; sin
  ninguna, cierra sin preguntar.
- **Al terminar**: hoja **"Bien hecho"** (título grande) dentro de la
  pantalla (no un Modal) con el **resumen**: minutos · series hechas · récords (si los hay, con una
  fila por récord "1RM 73 kg (antes 68)" y punto verde; **los minutos se
  tocan para corregirlos** con la rueda) + "Cómo te has
  sentido" (1–5, opcional) → un solo botón **"Finalizar"**. La energía no se
  repregunta (viene de la hoja de inicio). **Solo se guardan las series
  hechas**; sin ninguna hecha, "Finalizar" ofrece descartar. **Fecha,
  duración, peso y altura se rellenan solos**. Tras guardar (o descartar) la
  app **vuelve a Inicio**, donde se ve el día marcado y las marcas al día.
- **Sin entreno en curso**: "Recomiéndame un entreno" (abre la misma hoja
  rápida) o "Añado mis datos yo" (sesión en blanco).
- Pesos: con histórico reciente manda lo levantado (progresión); si no,
  marca efectiva (test + mejores series); sin datos, "—" (decisión del usuario
  2026-11-15: nada de pesos inventados). Series/reps/descanso según el **objetivo**
  (`GOAL_SCHEME`).

### Ejercicios (desde Inicio)
- Sin búsqueda, lista en **orden alfabético** del idioma elegido; con
  búsqueda, por relevancia.
- **Miniaturas en todas las listas** (Ejercicios, sesión, diario, web): el
  dibujo del ejercicio (posición inicial, teñido); sin dibujo, el icono de
  línea del grupo (R-137, `components/ExerciseThumb.tsx`).
- **Imágenes del ejercicio**: dibujos de línea reales de **Everkinetic**
  (CC BY-SA 3.0) cuando existen y se revisaron (posición inicial y final),
  teñidos con el color del texto (blancos en Noche, negros en Día) sobre la
  tarjeta, con "Posición inicial · Dibujo de Everkinetic (modificado) ·
  CC BY-SA 3.0" debajo; al tocarlo se abre el original en Wikimedia Commons
  (autor, fuente, licencia). En Perfil → Licencias y créditos: autor,
  licencia, cambios hechos y "se comparten con la misma licencia", con
  enlaces a la licencia y a `docs/CREDITOS-DIBUJOS.md`; igual en el pie de la
  web (R-139). **Los 205 ejercicios tienen 3 dibujos** (R-149: Everkinetic +
  generados con IA por el usuario, cada uno con su crédito en la hoja; la 3.ª
  se rotula "Técnica"); los que hay que rehacer están en
  `docs/fotos/DIBUJOS-A-ARREGLAR.md`. **Sin imagen propia en el código: no hay imagen** (ni la de
  ejemplo); la hoja va directa a "Qué entrena" (R-145). Estado:
  `docs/fotos/STATUS.md`.
- Hoja **"¿Cómo se hace?"** (la única vista de un ejercicio): imágenes, qué
  entrena, 3 pasos y **"Ver vídeo"** (R-133/R-134): una fila de texto; al
  tocarla, el reproductor oficial de YouTube se abre **dentro de la hoja**
  (modo de privacidad mejorada, nada se carga antes de tocar; la hoja baja
  hasta él). Un vídeo **en inglés** por ejercicio, elegido a mano y
  comprobado con el oEmbed de YouTube (existe y permite incrustarse):
  `data/exercises/videos.json` → `app/src/videos.ts`. Sin vídeo comprobado,
  no hay fila (203 de 205; "Upper Body" y "Upper External Oblique" no).
- 226 ejercicios (wger), búsqueda y filtros (grupo, material; fichas
  monocromo, la elegida en blanco); lista plana con icono de línea
  **distinto por grupo** y nombres en 2 líneas.
- Detalle ("‹ Ejercicios"): nombre, músculo principal y secundarios
  (traducidos), material, nivel y pasos en el idioma elegido; nada en otro
  idioma. Las
  licencias y autores van una sola vez al pie de Perfil.
- Futuro: por qué se usa y favoritos de atletas con cita verificable
  (Fase 14); 3 fotos por ejercicio (Fase 13).

### Fase 30 (R-208…R-223, 2026-11-28)
- **Descanso**: según objetivo (fuerza 3 min base, hasta 4 en pesadas; músculo 2 min multiarticular / 1:30 aislado; definición y grasa
  60–75 s; resistencia 30 s), carga, movimiento, Cansadísimo, reps falladas y tiempo restante; motivo en una línea bajo la cuenta atrás.
- **Pesos**: de tus últimas sesiones de ese ejercicio (subir / igual / bajar / volver tras pausa / otras reps), motivo junto al peso.
- **Orden por puesto**: lo del mismo banco o mancuernas seguido si trabaja otro músculo; multiarticulares primero.
- **Peso entre series (R-232)**: se adapta solo, sin preguntar, con un margen estimado de las series de hoy; siempre editable.
- **Descansos (R-233)**: si el entreno no cabe, primero se quitan series; los descansos solo como último recurso y todos en proporción.
- **Pantalla de descanso (R-234)**: reps y peso de la próxima serie, editables sin parar el contador.
- **Reparto de series (R-237)**: un ejercicio grande nunca lleva menos series que uno pequeño.
- **Cambiar / más tarde / ordenar (R-237)**: se mantienen las series y reps del plan; las ligeras van con el primer ejercicio con peso que quede.
- **"Cansadísimo"** vale solo para hoy y no afecta a Libre (R-237).
- **Dos series ligeras** (8 × 50 % y 4 × 75 %) al principio del primer ejercicio con carga, desde 20 kg. En pantalla son series normales ("Serie 1 de 5", cuentan en 0/16) y nunca se llaman calentamiento (R-230). No se guardan en el historial ni cuentan para récords.
- **Estiramientos**: una opción más de "¿Qué entrenas?"; 5–20 min, sin material; sesión con cuenta atrás, cambio de lado, vídeo.
- **Entreno libre**: "Crear entrenamiento desde 0" bajo el plan: eliges cada ejercicio sobre la marcha (Otra serie · Siguiente · Terminar).
- **Progreso**: "Tus músculos" (fuerza vs hace 4 semanas, series de la semana frente a 10, aviso tras 10 días sin entrenar).
- **Semana de descarga** sugerida desde tus datos (aceptar / ahora no); **récords personales** al terminar.
- **Al terminar**: Hacer foto · De la galería. **Historial**: acordeón (resumen; abrir uno cierra los demás).
- **Aviso del descanso (iPhone)**: siguiente serie y peso, Sensible al tiempo, "+15 s" en la pantalla bloqueada.

### Historial = diario InstaGym (desde Inicio; Fase 15)
- Cada sesión es un **post** (estilo X, monocromo): fecha localizada
  ("dom 15 nov") + "Eliminar"; "N series · N min"; **fotos** (4:3,
  deslizables con puntos); ejercicios con sus series (cardio en
  min/km/intensidad); sensación; **comentarios** propios (tocar uno →
  "¿Borrar este comentario?").
- Acciones de texto (sin relleno): **Añadir foto · Comentar** (y "Quitar
  foto" si hay). El comentario se escribe en la propia tarjeta ("Publicar").
- En "Bien hecho" se puede añadir una foto opcional ("+ Añadir foto") que
  va al post de esa sesión.
- Fotos guardadas en el teléfono, cada una en su clave (no van en la
  exportación JSON); "Borrar todos los datos" las borra.
- Desde un día del calendario: solo ese día + "Ver todas".

### Perfil (4 tarjetas)
1. **Cuerpo**: peso y altura juntos (cada uno con "+ Registrar"), IMC,
   evolución del peso y **calorías diarias** (un número; "¿Qué es esto?"
   despliega el metabolismo basal, la explicación y el método: Mifflin-St
   Jeor × actividad de las últimas 4 semanas; estimación ±10 %, no médica).
2. **Sobre ti**: sexo, año de nacimiento, nivel y **objetivo principal**
   (crear músculo, fuerza, perder grasa, perder peso, definición,
   resistencia; decide series, reps y descanso — `GOAL_SCHEME` — y es el que
   muestra "Hoy toca").
3. **Apariencia**: **Noche** (por defecto) · **Día** (inverso); **Foto de
   Inicio** opcional (Elegir / Cambiar / Quitar).
4. **Ajustes**: idioma (NL/ES/EN/FR) y **tus datos**: "Guardar copia de
   seguridad" (UN archivo `fittrack-backup-AAAA-MM-DD.json` con sesiones,
   perfil, fotos del diario y foto de Inicio; iOS: hoja de compartir →
   Archivos/iCloud; Android: elegir carpeta; web: descarga), "Restaurar una
   copia" (elige el archivo → confirma "Copia del <fecha>: N sesiones.
   Sustituye todo…") y "Borrar todos los datos" (con confirmación).
- Al pie, plegado: **"Licencias y créditos"** (wger CC BY-SA / CC0 y sus
  autores; pasos y traducciones de FitTrack; dibujos de Everkinetic CC BY-SA
  3.0 modificados, con enlaces a la licencia y a la lista de originales).
- Las marcas viven en Inicio ("Ver todo"), no en Perfil. Sin nacionalidad ni
  temas extra (Ámbar, Neón, Rubí, banderas): quitados en la Fase 11i por foco
  (el código de temas sigue en `theme.ts` / `theme-flags.ts`, sin UI).

## 3. Datos

- `data/exercises/all.json` → 205 ejercicios: `id, name_en, name_nl,
  aliases, muscle_group, secondary_muscles, equipment, level, instructions,
  image, source, license, credit`. Lista legible: `docs/EJERCICIOS.md`.
- Sesión: `{ id, date, type: training|benchmark, exercises: [{ exercise_id,
  sets: [{ reps, weight_kg, done?, duration_min?, distance_km?,
  intensity? }] }], notes?, duration_min?, body_weight_kg?, height_cm?,
  energy?, feeling?, photos?: string[], comments?: [{ id, text, at }] }`.
- Fotos del diario: iOS/Android = archivos `<documentos>/photos/<id>.jpg`
  (`expo-file-system`); web = `fittrack.photo.<id>` en localStorage. La
  sesión guarda solo los ids.
- Copia de seguridad (versión 2): `{ app: 'fittrack', version, exported_at,
  sessions, profile, photos: { id: dataURL }, home_photo? }`; acepta la
  exportación vieja (versión 1, sin fotos).
- **Aviso del descanso con el móvil bloqueado**: notificación local a la
  hora exacta del fin del descanso (`expo-notifications`); el permiso se pide
  en el primer descanso; con la app abierta no hay banner (ya avisan la
  pantalla y la vibración). Web: no aplica.
- Entreno activo (`fittrack.active.v1`): borrador + aplazados + descanso en
  curso (`rest_until`, `rest_total`).
- Perfil: `benchmarks[]`, `height_entries[]`, `weight_entries[]`,
  `experience`, `sex?`, `birth_year?`, `goal?`.
- Última elección de la hoja de inicio: `fittrack.quickstart.v1`.
- Foto de Inicio (opcional): `fittrack.homephoto.v1` (data URL).
- Persistencia: AsyncStorage (app) / localStorage (web). Sin backend.
- **Web pública = una pantalla que crea un entreno** (R-136, solo web): sin
  perfil ni datos guardados. Arriba: "FitTrack" e idioma a la derecha
  (ES · EN · NL · FR; por defecto el del navegador). Preguntas: qué entrenas
  (empuje / tirón / piernas y core / cuerpo completo), objetivo (4), tiempo
  (30/45/60 min, 1 h 30, 2 h), material (gimnasio / mancuernas / sin material) y, si hay
  carga, **press de banca** (peso para 8 repeticiones: No lo sé / 20–100 kg,
  R-150) → "Crear entreno". La web no tiene historial: la banca da el nivel
  (principiante / intermedio / avanzado: series ±1 e intensidad) y una marca
  estimada para cada ejercicio con carga, así cada fila lleva su peso
  ("42,5 kg"; mancuernas "17,5 kg por mano") según el objetivo. "No lo sé" =
  sin pesos y el consejo de siempre. Solo en la web (`lib/benchEstimate.ts`).
  Debajo de "Press de banca", una línea aclara que solo es una estimación
  para ajustar el entreno. **La sesión cabe en el tiempo elegido** (R-153,
  `lib/webFit.ts`): series × (trabajo + descanso) + 1 min por ejercicio; se
  quitan series/ejercicios si se pasa y se añaden series y ejercicios si
  sobra (nunca más del tiempo, como mucho 10 min menos).
  **"Empezar entreno"** (botón blanco, debajo de "Otro entreno", R-152,
  `web/WebSession.tsx` + `lib/webSession.ts`): la pantalla pasa a seguir la
  sesión, una serie cada vez — arriba cerrar · tiempo total · series hechas
  (y una línea de progreso); en medio el dibujo **en movimiento** (alterna
  sus 3 dibujos cada 1,2 s; quieto con "reducir movimiento") y el botón
  "¿Cómo se hace?" (la misma hoja: dibujos, qué entrena, pasos, vídeo),
  nombre, "Serie n de m", reps y kg con − / + y un único botón "Serie hecha";
  después, descanso a pantalla completa con cuenta atrás grande, "+15 s" y
  "Saltar" (vibra al acabar; la pestaña muestra la cuenta). Cerrar con series
  hechas pregunta "¿Terminar el entreno?" (Seguir / Terminar). Al final,
  "Bien hecho": min · series y lo hecho por ejercicio + "Nuevo entreno".
  **Fase 24 (feedback de uso, R-156…R-172)**: arriba "x/y series" y bajo el
  nombre "Ejercicio n de m · Serie n de m"; el dibujo alterna 1-2-1-2 (el 3.º
  no se usa); bajo el peso, **cómo cargarlo** (discos por lado con barra de
  20 kg, o "2 × 12 kg · 24 kg en total"); − / + saltan a **pesos estándar**;
  el descanso vibra/suena al acabar y enseña un **consejo** (mismo ejercicio)
  o la **vista previa del siguiente** (si cambia). Sin pie de créditos
  durante la sesión. "Bien hecho" muestra un **mensaje motivador**
  (propio, sin nombre de nadie), la **Extra mile** (un ejercicio más, solo con el plan cumplido;
  racha para compartir), **Enviar a WhatsApp** y **Copiar JSON**. En el
  inicio: **varios objetivos** (incl. Abdominales), "¿Cómo estás hoy?"
  (Normal / **Cansadísimo**) y "Historial · importar de WhatsApp" (pegar la
  conversación; se guarda solo en el navegador y da los pesos). El logo
  lleva al inicio. La sesión: ejercicios clásicos con dibujo real, multiarticular
  primero, brazos según el día; series y descanso una vez arriba; cada fila
  abre "¿Cómo se hace?" (dibujo + vídeo). Escritorio: dos columnas (la
  derecha con estado vacío antes; después se actualiza al cambiar una
  respuesta). Móvil: una columna; tras crear, las preguntas se pliegan y
  "Cambiar" va junto al título. Es el mismo código de `app/` con
  `EXPO_PUBLIC_WEB_MODE=planner` (`app/src/web/WebPlanner.tsx`); la app de
  iOS/Android y el build de capturas siguen siendo la app completa.

## 4. Idiomas

- **Nombres de ejercicio** (R-143): EN y NL con nombres de pantalla naturales
  (`data/exercises/names-display.json` → `display_en`/`display_nl`); ES/FR con
  `names-i18n.json`. Los nombres originales de wger (`name_en`/`name_nl`) solo
  los usa la lógica interna.


NL, ES, EN, FR. `i18n/` con espejo idéntico en `app/src/i18n-data/`; mismo
nº de claves en los 4.

**Todo lo escrito cambia al idioma elegido, al instante y sin red**: interfaz,
nombres de ejercicio, pasos "¿Cómo se hace?" (un dataset por idioma en
`data/exercises/howto/`), grupos y músculos, fechas y meses. Nada visible en
otro idioma salvo unidades (kg, min, km, reps).

## 5. Calidad (criterios de aceptación)

- `tsc` 0 errores, `node tests/run.js` 0 fallos, export web OK.
- Capturas (`docs/screenshots/`) y vídeo regenerados y revisados en cada
  commit; prueba "Steve Jobs" = **sí** antes de commitear.
- Accesibilidad: etiquetas y roles en todo control, objetivos ≥ 44 pt,
  contraste AA, iconos dibujados (nada de glifos "tofu").
- Sin desbordes de 360 a 440 px.

## 6. Hoja de ruta (orden en `TASKS.md`)

1. Prueba en iPhone real (usuario, R-128).
2. Fase 13 — Imágenes de ejercicios: dibujos reales de Everkinetic donde
   existen; el resto, fotos del usuario con `docs/fotos/PROMPTS.md`
   (estado en `docs/fotos/STATUS.md`).
3. Fase 7 — Sync en la nube (Supabase): en espera.
(Hechas: Steve Jobs 11d, InstaGym 15, copia de seguridad 16, web = app 19.
Descartada: Fase 14.)

## Fuera de alcance (por ahora)

Cuentas y backend, sincronización entre dispositivos, dieta, Apple Health /
Google Fit, notificaciones, Apple Watch.
