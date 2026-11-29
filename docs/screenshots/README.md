# FitTrack — Capturas y vídeo (iPhone 16, 393×852 @2x)

Capturas reales del build web de la app (`expo export --platform web`) en
Chrome headless con viewport de iPhone 16. Datos de ejemplo locales, sin red.
**Se regeneran en cada commit** (regla de `AGENTS.md`).

| # | Pantalla | Qué muestra |
|---|----------|-------------|
| 01 | Inicio | Exactamente la web; barra flotante translúcida (desenfoque, bordes redondos) con iconos propios: Entrenar · Progreso · Perfil (R-200) |
| 02 | Inicio · al bajar | La barra se encoge a una píldora con la pestaña actual; al subir vuelve a crecer |
| 03 | Progreso | Pestaña nueva (R-197): calendario + Historial (importar/eliminar), Ejercicios, Establecer marcas |
| 04 | Entreno creado | Igual que la web; "Empezar entreno" fijo encima de la barra (siempre visible) |
| 05 | Entreno · empezar | Consejo de pesos, Otro entreno, "Empezar entreno" |
| 06 | Otro bloque + Cansadísimo | Piernas y core, rampa ligera |
| 07 | Sesión (web) | Una serie: dibujo, ¿Cómo se hace? · Cambiar, reps y kg, línea de carga, "Serie hecha" |
| 08 | ¿Cómo se hace? | La misma hoja que en la web |
| 09 | Cambiar | Hoja "Cambiar ejercicio" de la web |
| 10 | Descanso | Cuenta atrás a pantalla completa, +15 s / Saltar, reps y peso de la próxima serie (− / +), consejo |
| 10b / 10c | Descanso | Tras la primera serie de trabajo / con el peso cambiado a mano (R-234) |
| 11 | Terminar | ¿Terminar el entreno? Seguir / Terminar |
| 12 | Bien hecho | Resumen de la web; debajo de las cifras: Añadir foto, comentario y "Guardar entreno" (el botón que cierra y guarda, R-206) |
| 12b | Guardar entreno | Comentario escrito (Intro = listo, cierra el teclado) antes de guardar |
| 13 | Progreso tras terminar | Hoy marcado en el calendario |
| 14 | Sesión reanudada | Al reabrir la app, la sesión sigue donde estaba |
| 15 | Historial | Tarjetas como la web con objetivos del día; comentarios justo debajo de la foto; "Eliminar" en píldora (importar está en Perfil) |
| 16 | Perfil · Importar | "Importar entrenos de la web" en Perfil: 3 pasos numerados y el texto pegado (R-207) |
| 17 | Perfil · Importado | "1 entreno importado"; nada se borra, repetidos se saltan |
| 18 | Eliminar | Confirmación Cancelar / Eliminar |
| 19 | Un día | Desde el calendario: solo ese día + "Ver todas" |
| 20 | Test de marcas | Misma pantalla de sesión; calentamiento + serie de test con peso |
| 21 | Test · descanso | Descanso de 2 min |
| 15b | Historial abierto | Acordeón (R-223): el resumen se abre con fotos, comentarios y series; abrir otro cierra este |
| 30 | Estiramientos · elegir | Puerta "Estirar" (R-224) → solo la duración (5–20 min) (R-210) |
| 31 | Estiramientos · lista | 10 estiramientos, tiempo por lado, sin material |
| 32 | Estiramientos · prepárate | 5 s para colocarse |
| 33 | Estiramientos · mantener | Cuenta atrás grande, "Lado 1 de 2", pasos, Pausa/Saltar, Ver cómo se hace ("Siguiente: …" en los últimos 5 s) |
| 34 | Inicio · Libre | Puerta "Libre" (R-224) con el tick "Sin material" (R-226): material y objetivo; eliges cada ejercicio sobre la marcha |
| 35 | Libre · primer paso | "Elegir ejercicio" (sin contador hasta la primera serie) |
| 36 | Libre · elegir en casa | Con "Sin material": solo peso corporal, sin barras ni discos (R-226) |
| 37 | Libre · serie en casa | Flexiones diamante (sin dibujo: la caja es ▶ "Ver vídeo", R-228) |
| 38 | Cómo se hace · vídeo | Pasos de FitTrack + "Ver vídeo" (YouTube comprobado) |
| 39 | Plan sin material | "Con plan" + "Sin material" → solo peso corporal |
| 38b | Vídeo en la caja | Al tocar ▶, el vídeo se ve en la propia sesión (nunca se reproduce solo) |
| 40 | Aguante · listo | Plancha: "30 s" y "Empezar · 30 s" (R-228) |
| 41 | Aguante · cuenta atrás | Cuenta atrás grande; "Hecho" guarda lo aguantado (solo esa serie) |
| 22 | Primer arranque | La pantalla de la web; Progreso dice "Tu primer entreno aparecerá aquí" |
| 23 | Primer entreno | "Aún no hay historial: empieza ligero…" |
| 24 | Perfil | Sin cambios |
| 25 | Ejercicios | Biblioteca desde Inicio |
| 26 | Perfil · más | Datos físicos, "Entrenos de la web" (importar) y copia; sin temas (colores de la web). La tarjeta "Salud" solo aparece en iPhone/Android |
| 27 | Inicio NL | Neerlandés |
| 28 | Rueda | Registrar peso: filas con giro 3D, escala y opacidad (hilo nativo), unidad fija, valor en el botón blanco (R-193) |
| 29 | Rueda · desplazada | Tres filas más: el botón sigue al valor centrado |

**Vídeo** — `video-iphone16.mp4` (H.264, 786×1704, 30 fps): el mismo recorrido que las capturas.

## Regenerar

```bash
# 1. Build web de la app (WSL)
cd ~/fittrack/app && npx expo export --platform web --output-dir /tmp/ft-dist
# 2. Capturas + fotogramas (Windows, Node ≥ 22 + Chrome)
node app/qa/shots/shoot.js \\wsl.localhost\Ubuntu-24.04\tmp\ft-dist docs/screenshots --frames <dir-temporal>
# 3. Vídeo (WSL; ffmpeg temporal vía imageio-ffmpeg, ver make-video.js)
FFMPEG=<ruta-ffmpeg> node app/qa/shots/make-video.js <dir-temporal> docs/screenshots/video-iphone16.mp4
```
El recorrido está en `app/qa/shots/scenario.js` (añade pasos ahí cuando
cambie la UI).

## Web pública (`docs/screenshots/web/`, `bash web/qa.sh`)

`web-<ancho>-<paso>.png` a 393 (móvil), 834 (tableta) y 1440 (escritorio):
`1-inicio` (preguntas; en escritorio con el estado vacío a la derecha),
`2-sesion`, `2b-banca` (press de banca 60 kg → nivel y pesos, R-150), `2c-2h` (2 horas, R-153), `2d-cansado-abs` (varios objetivos + Cansadísimo, R-166/R-168), `6-serie` / `6-como` / `6-cambiar` (hoja Cambiar, R-176/R-177/R-184) / `6-cambiar-buscar` (buscador con veredicto, R-185) / `6-descanso` (consejo) / `6-descanso-sube` (sube el peso; depende del plan al azar, R-232) / `6-descanso-siguiente` (vista previa) / `6-descanso-cambiar` (cambiar el siguiente sin parar el descanso, R-188) / `6-terminar` / `6-resumen` / `6-extra` / `6-racha` (seguir la sesión, Extra mile, R-152/R-164/R-172), `7-historial` (importar de WhatsApp, R-169), `6-racha-fin` (final del resumen: WhatsApp / JSON / Nuevo entreno), `8-nl-serie` / `8-nl-descanso` (textos largos en NL), `3-ejercicio` (hoja "¿Cómo se hace?"; tarjeta centrada en
pantallas anchas), `4-es` / `4-nl` / `4-fr` (idiomas) y, en escritorio,
`5-pull`, `5-legs` (mancuernas), `5-full` (sin material, perder grasa).

## Prueba en pantalla (R-237)

`app/qa/shots/scenario-flow.js` no genera capturas para esta carpeta: hace entrenos enteros en la app o en la web y lanza un
error si algo no cuadra (ver `AGENTS.md`). El vídeo `video-iphone16.mp4` es anterior a R-230 y está pendiente de regenerar.
