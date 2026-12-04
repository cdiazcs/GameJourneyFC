# Realidad aumentada — Fases I, II y III

## Fase III-E: fuentes de entrada, implementación incremental

Fecha: 4 de diciembre de 2026. Rama `feature/realidad-aumentada`.
Cristian confirmó que la cámara física ya reconoce el salón R en su navegador.
Esa versión funcional se conservó como línea base. Las verificaciones nuevas del
agente usaron cámara simulada nativa; no sustituyen la comprobación física del usuario.

### 1. Diagnóstico y línea base

Antes de editar: 69/69 JavaScript AR y 9/9 Python AR aprobadas, estado Git local
conservado y SHA-256 de 188 archivos registrados. Se inspeccionaron el controlador
y el cargador de píxeles de MindAR 1.2.5. El proyecto ya tiene un adaptador propio
que entrega un HTMLVideoElement al Controller; no es necesario modificar MindAR,
Three, main.js ni Vite para añadir entradas.

El método real `processVideo(input)` pasa los fotogramas a InputLoader; el adaptador
conserva `dummyRun`, `processVideo`, proyección, seguimiento y anclajes existentes.
Fuentes primarias: [Controller 1.2.5](https://github.com/hiukim/mind-ar-js/blob/v1.2.5/src/image-target/controller.js),
[captura nativa de pantalla](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia)
y [canvas.captureStream](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/captureStream).

### 2. Fuentes implementadas

| Entrada | Implementación / comportamiento |
|---|---|
| Cámara de la computadora | Mantiene `audio:false`, `facingMode:environment` predeterminado; permite preferir frontal. |
| USB / cámara virtual | Enumera todos los `videoinput`; el dispositivo elegido se solicita con `deviceId.exact`. |
| Fotografía local | Valida bytes JPEG/PNG/WebP, decodifica localmente y genera vídeo desde canvas; MindAR reconoce los píxeles. |
| Pantalla / ventana / pestaña | `getDisplayMedia` nativo, sin audio; vídeo de captura → canvas de tamaño estable → vídeo para el Controller existente. |

No se clasifica una cámara como USB/OBS por su nombre. Se muestran las etiquetas
que devuelve el navegador y se permite elegir cualquier cámara disponible.
Los nombres pueden aparecer solo después de conceder permiso. `devicechange`
actualiza la lista sin abrir otra cámara ni pedir micrófono.

### 3. Compatibilidad y límites

Las fuentes alternativas implementadas resultaron compatibles con el adaptador
actual de MindAR 1.2.5. No se editó ni interceptó código de terceros ni se
sobrescribieron APIs del navegador en la aplicación.
Si falta `canvas.captureStream`, se deshabilitan fotografía y pantalla; si falta
`getDisplayMedia`, se deshabilita solo pantalla. La cámara original sigue disponible.
WebGL y contexto seguro mantienen el diagnóstico anterior.

La selección real de pantalla, ventana o pestaña depende del diálogo del navegador;
la automatización comprobó captura nativa de una pestaña controlada. OBS y USB
reales, selector manual de ventanas/pantallas y dispositivos móviles físicos siguen
pendientes. Emular móvil en Chrome no certifica Android, iOS ni Safari.
No hubo publicación remota: HTTPS se verificó con preview y certificado local de
prueba, aceptado únicamente por el contexto de automatización. No se instalaron
certificados ni se cambió la confianza del sistema.

### 4. Arquitectura y ciclo de vida

`source_selector` produce la selección; `input_sources` crea un único adaptador
por sesión. Cada adaptador implementa `attach(video)` y `dispose()`. `session.js`
es dueño de la cancelación y libera la entrada incluso si fallan WebGL, modelos
o targets antes de montar el tracker. `runtime.js` reutiliza el mismo vídeo,
Controller, anclajes y renderer de AR para todas las fuentes.

Al cambiar la selección se detiene la entrada, se espera su limpieza y el panel
queda en estado preparado. La nueva entrada arranca únicamente con su botón.
Durante ese cambio el recorrido sigue suspendido. Cerrar AR restaura el recorrido
mediante el contrato previo; no se escribe posición, orientación ni cámaras del juego.
Al volver a abrir el panel se recupera la cámara original y se limpia el selector de archivos.

La solicitud de pantalla se inicia durante la acción del usuario, antes del primer
await de carga, porque exige activación transitoria. Una concesión tardía después
de cerrar se detiene. Cerrar la pestaña capturada o finalizar la captura detiene
también el vídeo derivado y muestra un mensaje para reintentar o elegir cámara.
El canvas estable adapta cambios de resolución/aspecto sin reconstruir MindAR ni
modificar su proyección internamente. La pantalla tiene una captura nativa y un
stream derivado, ambos pertenecientes a la misma fuente y liberados juntos.

Los Blob URL de fotografías se revocan tras dibujarlas o ante error; al liberar se
detienen tracks, vídeo auxiliar, canvas y temporizador de pantalla. No se usa
MediaRecorder ni se envían imágenes o capturas a servidores.

### 5. Archivos modificados y referencias

| Archivo | Punto principal |
|---|---|
| `web/src/ar/camera_source.js:3` (nuevo) | Constraints, catálogo y ciclo de cámara. |
| `web/src/ar/image_source.js:23` (nuevo) | Validación, decodificación, canvas y Blob URL. |
| `web/src/ar/screen_source.js:5` (nuevo) | Solicitud nativa y normalización de fotogramas. |
| `web/src/ar/input_sources.js:5` (nuevo) | Selección central del adaptador. |
| `web/src/ar/source_selector.js:3` (nuevo) | Controles propios de las fuentes y capacidades. |
| `web/src/ar/warmup.js:3` (nuevo) | Scope síncrono del calentamiento. |
| `web/src/ar/camera.js` | Reutiliza la conexión del stream; conserva constraints por defecto. |
| `web/src/ar/runtime.js:66` | Entrada seleccionada y calentamiento, sin otro tracker. |
| `web/src/ar/session.js:30` | Preparación/cancelación y propiedad de la entrada. |
| `web/src/ar/browser_session.js:8` | Composición compartida por los dos accesos AR. |
| `web/src/ar/game_ar.js:65` | Cambio preparado/activación, conservando pausa y restauración. |
| `web/src/ar/game_ar_browser.js` | Proveedor de selección y actualización de cámaras. |
| `web/src/ar/ar_overlay.js`, `ar_overlay.css`, `status.js` | Selector, estilos aislados y estado preparado. |
| `web/src/ar.js:22`, `web/ar.html:15` | Controles y espera de limpieza en AR independiente. |
| Cuatro pruebas nuevas `*_source.test.js`, `sources.test.js`, `warmup.test.js` | 21 casos; ninguna prueba previa editada. |
| `web/scripts/check-ar-inputs.mjs`, `check-ar-standalone-sources.mjs` | Navegador real y evidencias. |
| `docs/AR_PHASE_III_E_AUDIT.json`, `docs/ar-sources/` | Línea base, etapas, hashes, salidas y capturas. |

### 6. APIs utilizadas

`enumerateDevices`, `getUserMedia`, `deviceId`, `facingMode`, `devicechange`,
`getDisplayMedia`, eventos `ended`, `HTMLVideoElement`, canvas 2D,
`captureStream`, Blob URL y AbortController. Las preferencias no solicitan audio.
La lectura de archivos ocurre localmente. El nombre se usa solo en el control
nativo de archivos, nunca para elegir un target/modelo.

### 7. Reconocimiento auténtico

- Fachada y salón JPEG se cargaron con el mismo nombre neutro; activaron sus
  respectivos modelos por el resultado del Controller real.
- Versiones PNG y WebP del salón también se reconocieron en Chrome y Edge.
- Una imagen uniforme ajena, llamada `salon_r.jpg`, permaneció buscando sin activar modelos.
- Una pestaña capturada mediante getDisplayMedia mostró fachada y luego salón;
  ambos fueron reconocidos. Se verificaron resize y fin externo de captura.
- El vídeo simulado de la cámara original sigue produciendo fachada → pérdida →
  salón, tanto en `/ar.html` como dentro del recorrido.

El archivo `.mind`, los dos JPG, GLB, índices 0/1 y wrappers no se modificaron.
La foto es una demostración estática; no equivale a seguimiento físico de un objeto móvil.

### 8. Etapas y resultados de pruebas

| Etapa | Resultado antes de avanzar |
|---|---|
| III-E.1 | 76/76 JS AR, selector nativo, 7 escenarios originales y build; protegidos intactos. |
| III-E.2 | 80/80 JS AR, 4 escenarios de fuentes incluyendo negativo y regreso a cámara; build y núcleo Three único; protegidos intactos. |
| III-E.3 | 86/86 JS AR, captura nativa de pestaña con ambos targets, resize, fin externo y regreso a cámara; build; protegidos intactos. |
| III-E.4 | 90/90 JS AR, 9/9 Python AR y validaciones finales de recursos/navegadores; protegidos intactos. |

Se conservaron sin editar los 69 casos JS anteriores y los 9 Python. Se añadieron
21 casos: 8 de cámaras/sesiones, 4 de fotografías, 7 de pantalla y 2 del calentamiento.
Las suites generales mantienen sus fallos previos: **93 aprobadas y 1 fallo JS**
(`collision.test.js:6`, escaleras); **15 aprobadas y 2 fallos Python** de geometría.
No se corrigieron implementaciones ni pruebas ajenas.

Evidencias finales:

- [JavaScript AR](ar-sources/javascript-ar.txt), [JavaScript completo](ar-sources/javascript-full.txt),
  [Python AR](ar-sources/python-ar.txt), [Python completo](ar-sources/python-full.txt).
- [Chrome / producción HTTP](ar-sources/e4-production/report.json): 6 escenarios.
- [Edge 158.0.4370.45](ar-sources/e4-edge/report.json): 7 escenarios, incluyendo PNG/WebP.
- [Chrome 158.0.8127.108 / HTTPS local](ar-sources/e4-https/report.json): 7 escenarios.
- [Chrome móvil emulado / localhost](ar-sources/e4-mobile-emulation/report.json): 4 escenarios.
- [Regresión original](ar-sources/e4-original-regression/report.json): 7/7 escenarios conservados.
- [Cámara original y targets](ar-sources/e4-camera-recognition/report.json),
  [cancelación nativa de pantalla](ar-sources/e4-screen-cancel/report.json),
  [página independiente](ar-sources/standalone.json).

Los tests unitarios inyectan dobles donde corresponde; las pruebas de navegador
utilizan MindAR, Three y WebGL reales. La cámara es simulada nativa de Chromium.
La captura de pestaña es nativa y su selección se automatiza con un flag oficial
de pruebas de Chromium, sin capturar el escritorio personal.
La primera tentativa `e3/report.json` falló por `fake-ui`, que no seleccionaba la
pestaña prevista; se conserva como evidencia intermedia. Se corrigió el harness
usando permiso de cámara explícito y selección nativa de pestaña (`e3-screen`).
Una aserción intermedia que suponía ausencia de deviceId en canvas también se
retiró: ese dato no identifica de manera fiable el tipo de stream.

### 9. Compilación y recursos/rendimiento

Vite compila ambas páginas con base relativa, assets idénticos e import maps
verificados. `check-game-ar-proposal.mjs` confirma que main/Vite coinciden con
la integración previamente autorizada. Se conserva el aviso de chunk Three >500 kB.

La prueba de recursos detectó 4 tensores adicionales por arranque de MindAR:
su creación de descriptores FREAK deja temporales fuera de sus cachés. La solución
está solo en `warmup.js`: envolver el `dummyRun` síncrono con `tf.tidy`; las cachés
que MindAR marca con `tf.keep` sobreviven. No se edita la dependencia ni se dispone
el backend global. Fuente: [Detector 1.2.5](https://github.com/hiukim/mind-ar-js/blob/v1.2.5/src/image-target/detector/detector.js).

Antes, un ciclo de prueba acumuló 32/40/48 tensores; después, los ciclos
fotografía/cámara terminan con **0/0/0**, también en Edge y HTTPS. Los tracks
observados terminan al cambiar/cerrar. El temporizador de pantalla se cancela.
Las fotos limitan su lado mayor a 960 px; pantalla a 1280 px y productor a 15 fps.
Se conserva un Controller y un bucle de render AR. Son comprobaciones de límites
y ausencia de acumulación, no una certificación de FPS/rendimiento en hardware físico.

### 10. Auditoría de responsabilidades

[AR_PHASE_III_E_AUDIT.json](AR_PHASE_III_E_AUDIT.json) compara con el estado local
anterior a III-E, incluyendo archivos no rastreados y comprobaciones por etapa.
Los 58 componentes protegidos de la auditoría anterior conservan sus hashes;
también `index.html`, los wrappers AR y todas las pruebas previas. **Ningún archivo
compartido fue editado en III-E**. Main, Vite, package/lockfiles, estilos globales,
modelos, avatar, shaders, cámaras, geometría, colisiones, Python, JPG y targets permanecen intactos.
Los cambios Git generales de fases anteriores se conservan; no son cambios nuevos de III-E.

### 11. Instrucciones de uso y ejecución

Desde `GameJourneyFC/web`, ejecutar `npm.cmd run dev` y abrir la URL indicada.
V → primera persona → F o Escáner AR mantiene el inicio original de cámara.
Dentro del panel:

1. Elegir la fuente; el flujo anterior se detiene.
2. Cámara externa/virtual: elegir un dispositivo y pulsar Usar esta cámara.
   Para OBS, activar su cámara virtual previamente en OBS.
3. Fotografía: elegir JPEG/PNG/WebP y pulsar Reconocer fotografía.
4. Pantalla: pulsar Elegir pantalla o ventana y escoger la fuente en el diálogo.
   Evitar compartir la propia ventana AR por el efecto recursivo.
5. Elegir Cámara de la computadora para regresar sin abandonar el juego.
6. Escape o Cerrar AR libera la entrada y recupera el recorrido.

`/ar.html` conserva el modo original y permite las mismas selecciones usando
su botón Activar/Reconocer. Para compilar: `npm.cmd run build`; preview:
`npm.cmd run preview`. Se requiere localhost, 127.0.0.1 o HTTPS e Internet para jsDelivr.

Pruebas desde `web`:

```powershell
node --test src/ar/*.test.js
npm.cmd test
npm.cmd run build
node scripts/check-ar-build.mjs
node scripts/check-game-ar-proposal.mjs
node scripts/check-ar-inputs.mjs --stage 4
node scripts/check-ar-inputs.mjs --stage 4 --channel msedge --out ../docs/ar-sources/e4-edge
node scripts/check-ar-standalone-sources.mjs
```

Los scripts de navegador usan Playwright 1.65.2 instalado de forma aislada en
`../.ar-browser-tools`, sin agregar dependencias a web. Necesitan Vite en 5187;
`--base` permite probar otra URL. Las opciones TLS de pruebas solo se utilizan con
un certificado local de prueba, nunca configuran la aplicación de producción.

### 12. Limitaciones y aceptación

Implementación incremental y pruebas automatizadas aprobadas. La cámara física
previa confirmada por Cristian se conserva y su ruta pasa la regresión simulada.
Pendiente comprobar físicamente webcam integrada/USB/OBS, frontal/posterior móvil,
diálogos manuales de pantalla/ventana, rendimiento del equipo y HTTPS remoto.
DRM, ventanas protegidas o permisos del sistema pueden impedir capturar contenido;
en tal caso permanecen cámara y fotografía según las capacidades del navegador.
No se avanzó a misiones/multijugador, no hubo commits ni push.

---

## Fase III-C: diagnóstico real, WebGL e interfaz (4 de diciembre de 2026)

### 1. Diagnóstico inicial

Rama `feature/realidad-aumentada`, HEAD `6bcc06b`; se conservaron los cambios
locales de I–III-B. Antes de editar se registraron estado Git, historial y SHA-256
de 112 archivos. Línea base ejecutada: **55/55 JavaScript AR y 9/9 Python AR**.
No se hicieron commits, staging ni push. La integración previa de `main.js` y
`vite.config.js` se conserva exactamente.

### 2. Causa demostrada y alcance de la conclusión

Chrome 158.0.8127.108, MindAR 1.2.5 y Three 0.160.0 funcionaron inicialmente con
WebGL, tanto en desarrollo como en producción. El fallo comunicado por Cristian
**no apareció espontáneamente** en ese entorno.

Una reproducción controlada, seleccionando el backend CPU de la instancia real
de TensorFlow que expone MindAR, produjo exactamente el mensaje `.get()` en ambas
páginas. `InputLoader` intenta usar `backend.texData.get(...)`; `texData` no existe
en CPU. Ocurre al construir el controlador, después de obtener vídeo, antes de
importar los targets y de comenzar el seguimiento. La cámara se detenía por la
limpieza de la sesión, dejando vacío el contenedor.

Esto demuestra un requisito omitido por nuestro cargador AR: seleccionar y
verificar WebGL antes de construir MindAR. **No demuestra que el navegador del
usuario hubiese seleccionado CPU**. Falta su stack original y su backend para
confirmar que el incidente reportado tenga este mismo origen.

Fuentes primarias: [InputLoader de MindAR 1.2.5](https://github.com/hiukim/mind-ar-js/blob/v1.2.5/src/image-target/input-loader.js)
y [selección del backend en TensorFlow.js](https://www.tensorflow.org/js/guide/platform_environment).

### 3. Stack y referencias de origen

Stack real capturado **antes de la corrección, con CPU forzada por el test**:

```text
TypeError: Cannot read properties of undefined (reading 'get')
    at new FY (https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/controller-mGt1s8dJ.js:55128:82)
    at new QQ (https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/controller-mGt1s8dJ.js:55188:317)
    at ARTracker.start (http://127.0.0.1:5187/src/ar/runtime.js:38:22)
    at async Object.start (http://127.0.0.1:5187/src/ar/session.js:45:7)
    at async begin (http://127.0.0.1:5187/src/ar/game_ar.js:23:7)
```

La última entrada corresponde al acceso integrado. La página independiente tiene
las primeras cuatro. Las líneas locales son las de la versión anterior al arreglo.
Evidencia completa, URLs/HTTP, errores originales y dimensiones:
[reproducción CPU](ar-browser/before-dev-forced-cpu/report.json).

### 4. Comparación independiente / integrada / producción

Ambos accesos usan `createBrowserARSession`, el mismo cargador y el mismo
controlador. El error controlado fue idéntico en los dos; no era exclusivo del
panel ni de un contenedor sin dimensiones. El panel limita la densidad de píxeles
a 1.25 y desactiva antialias; `/ar.html` conserva sus controles de diagnóstico.
Se verificaron import maps comunes y un único núcleo Three en ambas entradas.

### 5. Solución y arquitectura de inicialización

`backend.js` espera `tf.ready()`, activa `webgl` si procede, y comprueba el contrato
que utiliza la versión fijada de MindAR. Usa su namespace existente: no carga otra
copia de TensorFlow. Si WebGL no está disponible, rechaza con `ARWebGLError` y causa
original **antes de solicitar cámara**. No instala un backend ficticio ni oculta
el acceso con optional chaining. Las comprobaciones de capacidades son explícitas.

Flujo: dependencias → backend WebGL → targets verificados → renderer/modelos →
permiso/vídeo → controlador → importación `.mind` → calentamiento → seguimiento →
renderizado. `runtime.js` comunica la etapa; `session.js` registra el Error original
con stack/cause, etapa, estado, backend y contexto seguro. La UI conserva mensajes
en español y el botón Reintentar. Los fallos de CDN y WebGL son diferenciados.
Los mensajes de carga, targets, modelos, cámara, MindAR y render tienen etapas
separadas en el diagnóstico; no todos corresponden a clases de error diferentes.

La inspección de capturas detectó otro problema propio de AR: el avatar se medía
antes de actualizar el esqueleto y su caja deformada. Se corrige la secuencia de
llamadas desde `ar_scene.js`, y `model.js` mide la pose actual en coordenadas del
soporte AR. Conserva instancias, líneas y sprites de la maqueta. El avatar se
centra verticalmente en la fotografía para que entre en el panel. El ajuste se
calcula una vez, sin sustituir ni editar animaciones. El GLB real conserva una
altura AR de 0.75 después de 100 actualizaciones; la maqueta conserva 0.9 en su
dimensión principal. Véase [medición real](ar-browser/model-check.json) y
[SkinnedMesh r160](https://github.com/mrdoob/three.js/blob/r160/src/objects/SkinnedMesh.js).

### 6. Archivos y puntos modificados en III-C

| Archivo / línea | Cambio |
|---|---|
| `web/src/ar/backend.js:3` (nuevo) | Precondición WebGL de MindAR. |
| `web/src/ar/tracker.js:10` | Prepara backend y conserva causas de carga. |
| `web/src/ar/runtime.js:31` | Expone etapas de arranque, conservando seguimiento y limpieza. |
| `web/src/ar/session.js:59` | Error original y contexto de diagnóstico. |
| `web/src/ar/status.js:3` | Mensajes de etapas y categorías WebGL/carga. |
| `web/src/ar/model.js:4` | Caja local actual del esqueleto y centrado opcional. |
| `web/src/ar/ar_scene.js:28` | Centrado del avatar y animación antes del ajuste. |
| `web/src/ar/ar_overlay.js:10` | Botón SVG, carga, foco y posición adaptable. |
| `web/src/ar/ar_overlay.css:2` | Estilos exclusivos de AR. |
| `web/index.html:21` | Solo enlace antiguo retirado e instrucciones V/F/Escape. |
| `web/src/ar/backend.test.js` (nuevo) | 7 casos del requisito WebGL. |
| `web/src/ar/diagnostics.test.js` (nuevo) | 3 casos de etapa/Error/limpieza. |
| `web/src/ar/model_mount.test.js` (nuevo) | 4 casos de encuadre. |
| `web/scripts/diagnose-ar-browser.mjs` (nuevo) | Consola, red, cámara simulada y seguimiento real. |
| `web/scripts/check-ar-browser.mjs` (nuevo) | Ciclos, permisos, fallos y tamaños en Chrome. |
| `web/scripts/check-ar-model.mjs` (nuevo) | GLB real con anclajes/GPU sustituidos; sin cámara. |
| `web/scripts/make-ar-test-camera.py` (nuevo) | Vídeo de prueba a partir de JPG originales, solo lectura. |
| Documentación/auditoría `docs/` | Este informe, hashes, resultados y capturas. |

### 7. Interfaz y controles

Botón «Escáner AR», icono SVG local y subtítulo «Activar cámara · F», fondo oscuro,
bordes redondeados, hover, foco y estado de inicialización accesible (`aria-busy`).
Permanece oculto en tercera persona. Lee las dimensiones del HUD sin cambiarlo;
se sitúa debajo si falta espacio. A 320 × 480 usa una columna compacta a la
izquierda del minimapa. Al cerrar durante carga, restaura el texto y estado del botón.
No se agregaron iconotecas ni estilos globales.

V cambia perspectiva mediante el sistema original; F abre AR en primera persona;
Escape cierra AR. El botón, Reintentar y Cerrar siguen siendo accesibles por teclado.
Se retiró solo el enlace redundante del HUD. La ayuda conserva los controles
anteriores de movimiento, cámara, carrera, modos, luces y reinicio.

### 8. Resultados reales de pruebas

| Comprobación | Resultado final |
|---|---|
| JavaScript AR | **69/69**, ninguna omitida. |
| JavaScript completo | **72 aprobadas, 1 fallo preexistente** de escaleras (`collision.test.js:6`). |
| Python AR | **9/9**. |
| Python completo | **15 aprobadas, 2 fallos preexistentes**: `test_building`, `test_stair_connection`. |
| Vite | Ambas páginas compiladas; aviso de chunk Three >500 kB, no error. |
| `check-ar-build.mjs` | Assets idénticos, import maps y núcleo Three único. |
| `check-game-ar-proposal.mjs` | Main/config coinciden con la integración III-B aprobada. |
| Prueba de modelos en Chrome | GLB y maqueta originales con encuadre previsto. |

[Salida AR JS](ar-browser/javascript-ar.txt) ·
[salida JS completa](ar-browser/javascript-full.txt).
Las pruebas unitarias usan dobles donde corresponde. El harness del `main.js`
real ejecuta el código con GPU/cámara/escenario sustituidos; comprueba pose exacta,
entradas, pointer lock/capture y una única cadena RAF. No se presenta como cámara
física ni como ejecución completa de todos los componentes del juego.

### 9. Comparación con la línea base

Se conservaron sin editar los 55 casos JS AR anteriores. Se sumaron **14**:
7 de backend, 3 de diagnóstico y 4 de montaje. Los 9 casos Python AR y los
algoritmos Python existentes conservan sus hashes. Ninguna prueba ajena fue editada.

### 10. Compilación y despliegue

`npm.cmd run build` produce `web/dist/index.html` y `web/dist/ar.html` con base
relativa `./`. Se mantienen Three 0.160.0, MindAR 1.2.5 y Vite 6.4.1. No cambian
package.json, lockfiles, import maps compartidos ni configuración de GitHub Pages.
Se verificó producción local; no se publicó ni se probó un despliegue remoto nuevo.

### 11. Navegador real

Chrome 158 mediante Playwright 1.65.2, aislado fuera del proyecto web en
`../.ar-browser-tools`; sin modificar las dependencias de la aplicación. La cámara
es el dispositivo simulado nativo de Chromium, no una cámara física. El vídeo Y4M
muestra fachada, fondo neutro y salón R; no modifica ni recompila los targets.

Se guardan consola original, stack, red, revisiones efectivas, contenedores y tracks:

- [Antes, desarrollo](ar-browser/before-dev-scan/report.json) y
  [antes, producción](ar-browser/before-production-scan/report.json), backend normal WebGL.
- [CPU antes](ar-browser/before-dev-forced-cpu/report.json) y
  [CPU después](ar-browser/after-dev-forced-cpu/report.json): mismo fallo controlado corregido.
- [Seguimiento final en desarrollo](ar-browser/after-dev-scan/report.json) y
  [seguimiento final en producción](ar-browser/after-production-scan/report.json).
- [Escenarios Chrome desarrollo](ar-browser/checks-dev/report.json) y
  [producción](ar-browser/checks-production/report.json), con capturas por resolución.

La matriz comprueba tres activaciones por acceso, cámara única, render del juego
suspendido/restaurado, F y V, cierre con entrega tardía de permiso, HTTP 503 de
targets y reintento, rechazo/concesión real del permiso de Chrome, WebGL deshabilitado
y 7 tamaños: 1280×800, 1024×768, 768×1024, 390×844, 360×640, 320×480, 844×390.
La entrega tardía se retiene en el test; no automatiza el diálogo físico del sistema.
El caso de permisos usa otro Chrome sin `fake-ui`, porque esa opción fuerza la
concesión. Las primeras tentativas del harness de permisos no eran válidas por
esa opción; se corrigió el test y se volvió a ejecutar, sin atribuirlo a la aplicación.

### 12. Cámara, reconocimiento y recursos

En el escenario final: vídeo nativo simulado 640×480, una sesión/stream vivo como
máximo; todos los tracks terminan al cerrar. Se observan fachada → pérdida →
salón → pérdida → fachada recuperada → pérdida → salón recuperado. Target 0 sigue
asociado a la maqueta y target 1 al avatar. No se añadió otro tracker.
El cierre y los errores liberan cámara y renderer propios de AR; el recorrido
reanuda sus llamadas de dibujo. La pose y ausencia de RAF duplicados se comprueban
con el harness existente, sin modificar main.js para añadir sondas de producción.

### 13. Auditoría de archivos protegidos

[AR_PHASE_III_C_AUDIT.json](AR_PHASE_III_C_AUDIT.json) compara el estado de comienzo
de III-C con el final, incluyendo archivos inicialmente no rastreados. Contiene
hashes protegidos iniciales/finales, cambios heredados, archivos nuevos y las cinco
salidas Git solicitadas. No usa HEAD como sustituto de la línea base local.
Se conservan player, academic, shaders, movimiento/cámaras, colisiones, geometría,
generador, NPCs, minimapa, GLB, Python validado, JPG, `.mind` y pruebas ajenas.

### 14. Cambios compartidos autorizados

El único archivo compartido cambiado **en III-C** es `web/index.html`: se elimina
el enlace antiguo y se añade texto V/F/Escape. `main.js` y `vite.config.js` figuran
en el diff general por III-B, pero sus hashes coinciden con el inicio de III-C.
No se aplica ningún parche adicional sobre ellos ni se altera el resto del HUD.

### 15. Pendientes y coordinación

- Falta contrastar el stack original del incidente de Cristian con la reproducción CPU.
- Pendiente cámara física, reflejos, distancias, estabilidad y rendimiento en su equipo/móvil.
- Escaleras y dos pruebas de geometría siguen fallando; coordinar con sus responsables.
- Chrome emite avisos X3595 de shaders académicos existentes; no se tocaron sus fuentes.
- La calibración visual fina en condiciones físicas permanece pendiente. En ventanas
  pequeñas el HUD/ayuda/minimapa originales pueden solaparse entre sí; el botón AR
  se mantiene separado y no se rediseñaron esos componentes protegidos.
- Se requiere Internet para jsDelivr. No se realizó aceptación física ni publicación remota.

### 16. Ejecución y comprobación personal

Desde `GameJourneyFC`, PowerShell:

```powershell
cd web
npm.cmd run dev
```

Abrir la URL que imprime Vite, presionar V, pulsar Escáner AR o F, permitir cámara
y mostrar cada JPG completo desde otro dispositivo. Retirar cada foto y volver
a mostrarla. Cerrar con Escape, caminar, volver a tercera persona con V y comprobar
que se oculta el botón. Repetir apertura/cierre y rechazo/reintento. Probar también
`/ar.html`. Para producción: `npm.cmd run build` y `npm.cmd run preview`.

Si reaparece `.get()`: F12 → Consola → activar «Preservar registro» → reproducir →
copiar el Error completo y todas sus líneas `at`, su causa y el objeto de contexto
`module: AR` (stage, state, backend, trackerStage). Anotar URL, navegador y si
también sucede en `/ar.html`. No copiar solo el texto visible del panel.

Repetir pruebas automatizadas desde `web`:

```powershell
node --test src/ar/*.test.js
npm.cmd test
npm.cmd run build
node scripts/check-ar-build.mjs
node scripts/check-game-ar-proposal.mjs
```

Python desde la raíz: `.\.venv\Scripts\python.exe -m unittest discover -s tests -p test_ar.py -v`
y `.\.venv\Scripts\python.exe -m unittest discover -s tests -v`.
Para repetir Chrome, instalar Playwright 1.65.2 en la carpeta hermana
`../.ar-browser-tools` (no en `web`) y tener Chrome instalado. Con Vite en 5187 y
preview en 5188, ejecutar desde `web`:

```powershell
..\.venv\Scripts\python.exe scripts/make-ar-test-camera.py ../../.ar-browser-tools/targets.y4m
node scripts/check-ar-browser.mjs
node scripts/check-ar-browser.mjs --base http://127.0.0.1:5188 --out ../docs/ar-browser/checks-production
node scripts/check-ar-model.mjs
node scripts/diagnose-ar-browser.mjs --force-cpu --scan --recover --camera ../../.ar-browser-tools/targets.y4m --out ../docs/ar-browser/after-dev-scan
```

Para fijar esos puertos: `npm.cmd run dev -- --port 5187 --strictPort` y, en otra
terminal, `npm.cmd run preview -- --host 127.0.0.1 --port 5188 --strictPort`.
Los scripts de diagnóstico registran cámaras simuladas explícitamente y guardan
datos de prueba locales; no envían mensajes ni publican artefactos.

### 17. Estado de aceptación III-C

Implementación y validación automatizada de AR aceptadas en los escenarios
registrados de Chrome/WebGL/cámara simulada. **Aceptación física provisional**:
requiere cámara real y confirmar el incidente original del usuario. El recorrido
conserva sus fallos previos documentados. No se avanzó a Fase IV ni se hizo commit/push.

---

## Fase III-B: integración final aplicada con autorización expresa

**Resultado:** el parche `web/src/ar/integration-proposal.patch` se aplicó
exclusivamente sobre `web/src/main.js` y `web/vite.config.js`, después de la
autorización expresa del usuario del 4 de diciembre de 2026. La implementación y
las simulaciones de integración aprueban. La aceptación funcional con
navegador/WebGL/cámara física sigue siendo **provisional**.

### Aplicación y conservación de cambios

Se revisaron el diff y las rutas del parche, se ejecutó `git apply --check` y se
contrastaron los hashes completos de ambos archivos con la propuesta aprobada.
Coincidían exactamente: no había modificaciones recientes fuera de los hunks que
pudieran sobrescribirse. Después se aplicó el parche sin staging, commit ni push.

La verificación posterior compara los archivos completos, normalizando finales
de línea, con `integration-proposal.json`. La auditoría distingue los cambios
nuevos de III-B de todos los cambios locales heredados de I–III.

Los únicos archivos compartidos cambiados en III-B son **main.js y
vite.config.js**. No se editaron index.html, estilos globales, dependencias,
implementación de cámaras, movimiento, avatar, shaders, colisiones, geometría,
escaleras, NPCs, minimapa, GLB, fotografías, targets ni pruebas de otros integrantes.

### Cambios exactos de integración

| Archivo / línea | Cambio aplicado |
|---|---|
| `web/src/main.js:8` | Importa el controlador AR previamente preparado. |
| `web/src/main.js:153` | Estado de suspensión, identificador RAF y referencia al controlador. |
| `web/src/main.js:175` | Ignora las entradas del recorrido durante AR; conserva V para cambiar de vista. |
| `web/src/main.js:191` | Notifica el resultado del cambio V existente, sin reemplazar su lógica. |
| `web/src/main.js:225` y `239` | Guardas para evitar arrastre/rotación mientras AR está abierto. |
| `web/src/main.js:284` | Inicializa AR con el canvas y el contrato onSuspend/restauración. Limpia keys/drag y cancela el frame pendiente. |
| `web/src/main.js:295` | Al restaurar consume el delta acumulado del reloj antes de programar un solo frame. |
| `web/src/main.js:310` | El tick se detiene si el recorrido está suspendido. |
| `web/src/main.js:503` | Guarda el identificador del siguiente frame para poder cancelarlo. |
| `web/vite.config.js:13` | El import map existente también se inyecta en index.html y la raíz. |

No se escribe la posición, velocidad ni yaw/pitch desde AR. El recorrido conserva
esos valores porque sus actualizaciones quedan suspendidas. La cámara virtual y
la cámara calibrada de MindAR siguen siendo objetos separados. Al pulsar V con AR
abierto, el cambio solicitado a tercera persona se conserva al cerrar.

Se mantienen Three 0.160.0, MindAR 1.2.5 y Vite 6.4.1. El build normal usa base
relativa `./`; también se comprobó un build en memoria bajo `/GameJourneyFC/`.
No se realizó despliegue a una URL pública.

### Flujo integrado

```mermaid
flowchart TD
    Start["Recorrido: tercera persona, botón oculto"] --> View["V: primera persona"]
    View --> Button["Botón AR visible"]
    Button --> Activate["Botón o F"]
    Activate --> Pause["Limpiar entradas y pausar RAF del recorrido"]
    Pause --> Session["Panel modal y sesión AR compartida"]
    Session --> Camera["Solicitar permiso y cámara física"]
    Camera --> Detect["Fachada: maqueta / salón R: avatar"]
    Detect --> Stop["Escape, Cerrar AR o V"]
    Session --> Stop
    Stop --> Cleanup["Detener tracks, loop y recursos AR"]
    Cleanup --> Resume["Restaurar una sola cadena RAF y la interacción"]
    Resume --> View
```

Los estados, anclajes, filtros y archivo compilado son los de Fases I–II. El panel
no navega a otra página. No hay permiso automático al cargar ni al pulsar V.
F abre AR solo en primera persona; Escape cierra; V mantiene su función original.
El panel modal administra el foco; la integración libera pointer lock/capturas
si existen. El juego original no solicitaba pointer lock.

### Pruebas nuevas sobre main.js

`main_harness.js` lee y ejecuta el cuerpo del **main real** junto al controlador
de navegador real. Inyecta una sonda únicamente en esa copia en memoria y
sustituye GPU, DOM, reloj, cámara y servicios de escena por dobles. No escribe
main.js ni cambia su API de producción. El movimiento de prueba es simulado;
las colisiones/cámaras físicas no se prueban con ese doble.

Cuatro casos nuevos verifican:

1. V → botón → activación → solicitud de permisos → reconocimiento simulado de
   las dos imágenes → cierre → retorno a la misma posición/orientación.
2. F repetida, cancelación durante permisos y V durante la sesión, con cierre de
   una concesión tardía de cámara.
3. Error de permisos, reintento y activaciones/cierres consecutivos sin duplicar
   sesiones ni cadenas requestAnimationFrame.
4. Juego suspendido hasta terminar la limpieza asíncrona, sin reabrir otro
   contexto mientras el anterior se libera.

Se comprueban frames pendientes, pose, entradas vacías, ausencia de updates de
movimiento/avatar/NPCs/minimapa, liberación de capturas/pointer lock simulados,
tracks detenidos, pixel ratio integrado 1,25 y antialias desactivado. Se preservan
las 51 pruebas de la etapa anterior y las 9 Python AR.

### Resultados reales

| Validación | Resultado de III-B |
|---|---|
| Parche previo | Check de aplicación y hashes correctos. |
| Pruebas AR JavaScript | **55/55 aprobadas**: 51 conservadas + 4 nuevas. |
| Suite JavaScript completa | **58 aprobadas y 1 fallo preexistente** de escaleras; no está completamente verde. |
| Pruebas AR Python | **9/9 aprobadas** en el entorno aislado de Fase II. |
| Suite Python completa | **15 aprobadas y 2 fallos preexistentes** de geometría. |
| Vite producción | index.html y ar.html generados sin errores; persiste aviso de chunk Three de unos 524 kB. |
| Import maps / módulos | Raíz, index.html y ar.html comprobados; ambas páginas usan el mismo núcleo Three. |
| Assets AR de producción | JPEG, manifiesto y .mind copiados sin alteraciones. |
| Subruta GitHub Pages | Build en memoria con base /GameJourneyFC/ aprobado. |
| Coincidencia con la propuesta | Los dos archivos aplicados coinciden con el parche aprobado. |
| Navegador / cámara física | No ejecutados: los hosts de navegador y automatización nativa siguen inaccesibles. |

El verificador de assets ahora identifica la definición del núcleo Three, en
lugar de depender del nombre del chunk que elige Rollup. Al compartir módulos
entre interfaces, ese nombre cambió; no se modificaron dependencias para resolverlo.

Los errores previos siguen en `collision.test.js:6`, `test_geometry.py:10` y
`test_geometry.py:12`. No se alteraron esos tests ni sus implementaciones. La
visualización nativa del dialog, permisos reales, reconocimiento de cámara,
rendimiento y exactitud de sombras siguen requiriendo una revisión manual.

### Archivos de III-B y auditoría

| Clasificación | Archivos modificados en esta integración |
|---|---|
| Compartidos y autorizados | web/src/main.js; web/vite.config.js. |
| AR: pruebas nuevas | web/src/ar/main_harness.js; web/src/ar/main_integration.test.js. |
| AR: verificadores | web/scripts/check-ar-build.mjs; check-game-ar.mjs; check-game-ar-proposal.mjs. |
| AR: documentación/auditoría | docs/REALIDAD_AUMENTADA.md; docs/AR_PHASE_III_AUDIT.json. |
| Protegidos de otros integrantes | Ninguno modificado. |

La auditoría JSON conserva el registro anterior a la autorización y añade el
registro III-B con hashes iniciales/finales, comparación exacta con la propuesta,
clasificación de todos los cambios locales (también nuevos no rastreados), staged
files y resultados de git status/diff. El diff contra HEAD incluye I–III; no debe
interpretarse como si todos esos cambios se hubieran hecho en III-B.

### Cómo probarlo manualmente

Desde la raíz del repositorio:

```powershell
cd web
npm.cmd run dev
```

1. Abrir la raíz de la URL indicada por Vite. En tercera persona no aparece el
   botón AR. Pulsar V: aparece en primera persona, sin solicitar cámara todavía.
2. Pulsar Activar realidad aumentada o F. Debe abrirse el panel, pausarse el
   recorrido y solicitarse permiso después de cargar recursos.
3. Permitir cámara y mostrar en el celular la foto completa de fachada. Debe
   aparecer la maqueta y el mensaje de fachada. Retirar y recuperar la foto.
4. Mostrar el salón R: debe aparecer el avatar existente. No deben duplicarse
   modelos ni activarse los del otro target.
5. Cerrar con Escape o Cerrar AR. Comprobar indicador físico de cámara apagado,
   foco/restauración de entradas y retorno a la misma pose. Pulsar V: tercera
   persona y botón oculto.
6. Repetir abriendo mientras se camina/salta/arrastra el ratón; cerrar durante
   permisos y concederlos tarde; denegar y reintentar; cambiar V con el panel
   abierto. Comprobar que no se acumulen contextos o bucles.
7. Probar también /ar.html, resize, cambio de pestaña, preview y HTTPS/Pages.
   Registrar navegador/dispositivo y medidas de rendimiento en gráficos integrados.

Para producción y verificadores, desde web:

```powershell
npm.cmd run build
node scripts/check-ar-build.mjs
node scripts/check-game-ar-proposal.mjs --pages
npm.cmd run preview
```

**Estado de aceptación de Fase III:** integración autorizada aplicada, compilación
y pruebas automatizadas aprobadas dentro del alcance AR. La aceptación funcional
física es **provisional** hasta completar las comprobaciones manuales. No se
realizaron commits, push ni trabajo de Fase IV.

---


## Registro histórico: preparación de Fase III antes de la autorización

Se conservó el trabajo de Fases I–II. El controlador integrado, panel, estilos y
pruebas están implementados dentro de AR. **La conexión real con el recorrido no
se ha aplicado**: el encargo exige autorización expresa antes de modificar
`main.js`, `index.html`, estilos globales, dependencias o configuración compartida.

Hay un parche concreto en
[`integration-proposal.patch`](../web/src/ar/integration-proposal.patch), limitado
a `web/src/main.js` y `web/vite.config.js`. Se verificó con `git apply --check` y
se compiló íntegramente **en memoria**, sin editar esos archivos. No se necesita
cambiar `index.html`, `style.css` ni dependencias. No se hicieron commits ni push
ni se avanzó a Fase IV.

### Diagnóstico inicial y controles

Rama: `feature/realidad-aumentada`, con los siete commits de `main` incorporados.
Los cambios de Fases I–II seguían sin commit. Se registraron sus hashes antes de
trabajar para distinguir modificaciones nuevas de las heredadas.

- El recorrido comienza en tercera persona (`cameraMode = 3`). `V` alterna 3/1.
- Movimiento: WASD/flechas y Shift; salto: Espacio; ratón arrastrado: orientación.
- R reinicia; T cambia shaders; 1/2/3 cambian componentes de iluminación.
- F y Escape no tenían asignaciones. El recorrido no usa pointer lock.
- `tick()` actualiza movimiento, avatar, NPCs, cámaras, render principal y minimapa,
  y programa otro requestAnimationFrame. No tenía una interfaz de suspensión.
- La cámara virtual es local al recorrido. La de MindAR pertenece al runtime AR.
- Línea base comprobada: **35/35 AR JavaScript y 9/9 AR Python**.

### Arquitectura y flujo

```mermaid
flowchart TD
    View["V: primera / tercera persona"] -. "hook pendiente de autorización" .-> GameAR["game_ar.js"]
    GameAR --> Overlay["ar_overlay.js + CSS aislado"]
    GameAR -. "onSuspend / restauración autorizada" .-> Loop["Bucle y controles originales"]
    Overlay --> Browser["browser_session.js"]
    Standalone["ar.html: interfaz independiente"] --> Browser
    Browser --> Session["session.js: sesión única y cancelación"]
    Session --> Runtime["runtime.js: cámara propia de MindAR"]
    Runtime --> Targets["targets.mind + manifiesto SHA-256"]
    Runtime --> Models["anclajes y componentes originales"]
    Session --> Cleanup["stop: tracks, loop y recursos AR"]
    Cleanup --> Resume["restaurar interacción después de cleanup"]
```

`game_ar.js` no importa Three, DOM ni la implementación del jugador. Recibe una
interfaz de panel, una fábrica de sesión y `onSuspend()`. Esto permite ensayar la
integración de manera aislada sin modificar las responsabilidades del equipo.

`game_ar_browser.js` compone ese controlador, el panel y la misma fábrica de
sesiones que usa `/ar.html`. Registra F/Escape, libera pointer lock si existiera,
retira capturas de puntero del canvas y cierra AR en pagehide. Mantiene una sola
integración por documento; una destrucción pendiente no permite crear otra.

### Contratos del controlador

| Interfaz | Comportamiento |
|---|---|
| `setCameraMode(1)` | Muestra el botón, sin solicitar cámara automáticamente. |
| `setCameraMode(3)` | Oculta el botón y cierra una sesión abierta. |
| `open()` | Solo abre desde primera persona y si no hay otra apertura/cierre. |
| `close()` | Detiene sesión y espera liberación antes de restaurar el recorrido. |
| `retry()` | Reintenta un error sin acumular sesiones ni volver a suspender el juego. |
| `handleKeyDown(event)` | F abre; Escape cierra. Respeta composición de texto y campos editables. |
| `dispose()` | Cierre idempotente, retirada de listeners y panel. |
| `onSuspend()` | El recorrido debe suspenderse y devolver una función de restauración. |

Un error de permisos mantiene visible el panel, con Reintentar y Cerrar AR; el
recorrido permanece suspendido mientras el usuario decide. Si falla la apertura
del propio panel, se restaura el recorrido. La cancelación de permisos concedidos
tarde sigue perteneciendo a la implementación validada de `camera.js`.

### Puntos mínimos de integración propuestos

**Ninguno de estos cambios compartidos está aplicado.** El parche contiene:

1. `main.js`: importar `createGameARIntegration` e inicializarlo con el canvas y
   el callback `onSuspend()`.
2. Mantener el cambio de vista V existente y notificar su resultado mediante
   `setCameraMode(cameraMode)`. F y Escape los maneja exclusivamente el módulo AR.
3. Añadir guardas a keydown, pointerdown y pointermove durante la suspensión. V
   permanece disponible para cerrar AR al volver a tercera persona.
4. Guardar/cancelar el identificador RAF y detener `tick()` mientras AR está
   abierto. Al restaurar, consumir el delta acumulado antes de programar un único
   frame nuevo, evitando saltos de tiempo y bucles duplicados.
5. Limpiar `keys` y `drag` al suspender y restaurar. No escribir `p`, `yaw`, `pitch`,
   cámara, animaciones, NPCs, colisiones ni geometrías.
6. `vite.config.js`: extender el import map existente a `index.html` y la ruta
   raíz, además de `ar.html`, para que MindAR también resuelva el Three local
   cuando se abra desde el juego.

Si no se solicita otro modo de cámara, el estado del jugador se conserva al
congelar el bucle y las entradas. Si se pulsa V con AR abierto, el cambio a tercera
persona es intencional y se conserva al cerrar. La función de restauración se
invoca una sola vez. No se pasa la cámara virtual del recorrido al runtime AR.

### Interfaz y foco

El botón se muestra exclusivamente en primera persona. El panel utiliza un
`dialog` modal nativo con título, Cerrar AR, indicador de estado, instrucciones,
contenedor de vídeo/render y Reintentar cuando corresponde. No navega a otra
página ni recarga el recorrido.

Los selectores CSS están limitados a `.gjar-root`. La ventana usa dimensiones
relativas al viewport y scroll; el modal gestiona el foco y el resto de la página
queda inerte según el comportamiento nativo del navegador. Se guarda el foco
previo y se intenta restaurarlo al cerrar. Las pruebas DOM usan un doble mínimo:
**no prueban la modalidad/foco reales de un navegador**.

### Sesiones compartidas y rendimiento

`browser_session.js` concentra loadTracker, resolveTargets, setupScene y ARTracker.
La página independiente conserva su selector/descarga y utiliza esa composición.
No hay otra implementación de seguimiento. Se mantienen los targets 0/1,
verificación SHA-256, caché, recuperación, filtros y cancelación de Fase II.

`session.stop()` ahora devuelve una Promise de limpieza, sin cambiar la parada
inmediata del loop ni de los tracks. El controlador integrado espera esa Promise
antes de restaurar o reabrir. Los llamadores anteriores pueden seguir usándolo
sin await, como antes.

El panel integrado utiliza pixel ratio máximo **1,25** y antialias desactivado.
La página independiente conserva su máximo **2** y antialias anterior. El runtime
solo se construye al activar AR. La propuesta suspende el render principal y el
minimapa; sus contextos y recursos se conservan para continuar después. AR añade
su renderizador temporal y MindAR puede mantener recursos de su backend TF.
No se destruyen globalmente los recursos compartidos ni la cámara del juego.
No hay mediciones reales de GPU/FPS: quedan pendientes en gráficos integrados.

### Archivos propios y referencias

| Archivo | Responsabilidad en Fase III |
|---|---|
| `web/src/ar/game_ar.js:3` | Estados, modo de vista, apertura, cierre, reintento y restauración. |
| `web/src/ar/ar_overlay.js:4` | Panel modal, foco, mensajes y enlaces con el controlador. |
| `web/src/ar/ar_overlay.css:1` | Estilos exclusivos del panel. |
| `web/src/ar/game_ar_browser.js:7` | Composición de navegador, F/Escape, pointer capture y pagehide. |
| `web/src/ar/browser_session.js:7` | Fábrica común para interfaz independiente e integrada. |
| `web/src/ar/session.js:6` | Promise de limpieza para serializar cierre/restauración. |
| `web/src/ar/runtime.js:15` | Opciones AR de pixel ratio/antialias, sin cambiar los valores independientes. |
| `web/src/ar.js:1` | Usa la fábrica común y conserva sus controles independientes. |
| `web/src/ar/game_ar.test.js:1` | Pruebas del contrato de integración y preservación de estado con mocks. |
| `web/src/ar/ar_overlay.test.js:1` | Doble DOM, foco, callbacks y aislamiento CSS. |
| `web/src/ar/session_cleanup.test.js:1` | Espera de liberación asíncrona. |
| `web/scripts/prepare-game-ar-integration.py:1` | Genera propuesta; no escribe archivos compartidos. |
| `web/src/ar/integration-proposal.patch:1` | Diff exacto solicitado para main.js y Vite, sin aplicar. |
| `web/src/ar/integration-proposal.json:1` | Textos propuestos y hashes de los archivos que requieren autorización. |
| `web/scripts/check-game-ar.mjs:1` | Compilación del módulo/CSS en memoria y carga de la fábrica común. |
| `web/scripts/check-game-ar-proposal.mjs:1` | Compilación completa virtual de la propuesta y de ambos import maps. |
| `docs/AR_PHASE_III_AUDIT.json:1` | Clasificación de cambios nuevos/heredados, hashes y componentes protegidos. |
| `docs/REALIDAD_AUMENTADA.md:1` | Arquitectura, propuesta y resultados de esta etapa. |

### Resultados de pruebas y comparación

| Comprobación | Resultado |
|---|---|
| AR JavaScript | **51/51**: las 35 de Fase II más 16 nuevas. |
| Suite JavaScript completa | **54 aprobadas, 1 fallo previo** en escaleras. |
| AR Python | **9/9**, conservadas sin cambios. |
| Suite Python completa | **15 aprobadas, 2 fallos previos** de geometría. |
| Compilación aislada de game_ar/CSS | Aprobada en memoria; no edita configuración compartida. |
| Propuesta completa main/Vite | Aprobada en memoria; no aplica el parche. |
| `git apply --check` | El parche es aplicable al estado inspeccionado. |
| Build actual del repositorio | Ambas páginas compilan; la integración aún no está conectada. Aviso previo de chunk Three grande. |
| Cámara y navegador | No probados: host de navegador y automatización nativa inaccesibles. |

Las pruebas nuevas cubren visibilidad por modo, apertura/cierre, duplicados,
cambio de vista, F/Escape sin conflicto con V, permisos tardíos, suspensión y
restauración, conservación de posición/orientación/velocidad simuladas,
reintento, cierres repetidos, foco con doble DOM y liberación. No sustituyen una
prueba del recorrido real una vez autorizado el parche.

Comandos, desde `web`:

```powershell
node --test src/ar/*.test.js
npm.cmd test
node scripts/check-game-ar.mjs
node scripts/check-game-ar-proposal.mjs
npm.cmd run build
node scripts/check-ar-build.mjs
```

Los verificadores con Vite pueden necesitar ejecución fuera del aislamiento de
este entorno por esbuild. Python se verifica desde la raíz con el entorno ya
validado de Fase II:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -p test_ar.py -v
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

### Auditoría de responsabilidades y aceptación

La auditoría incluye `git status --short`, diff de nombres/estadísticas, diff
staged, archivos nuevos no rastreados y `git diff --check`. Clasifica todos los
cambios actuales y distingue los heredados de los introducidos en Fase III.
`vite.config.js` ya tenía cambios autorizados de I–II; su hash no cambió en III.
`main.js`, `index.html`, `style.css`, dependencias y componentes protegidos no se
editaron en esta fase. Tampoco cambiaron `targets.mind`, manifiesto ni originales.

**Estado:** módulos propios preparados y comprobados; **conexión al recorrido
pendiente de autorización expresa** para aplicar exclusivamente el parche de
main.js y vite.config.js. No se declara completa la Fase III antes de esa conexión.

Después de autorizar/aplicar y recompilar, validar manualmente:

1. Tercera persona: botón oculto. V: primera persona y botón visible, sin permiso
   automático. F o botón: panel AR dentro del recorrido.
2. Fachada/salón: modelo correcto y recuperación tras perder la imagen, sin
   duplicados. Denegar permisos, reintentar y cerrar.
3. Abrir mientras se camina, salta o arrastra el ratón; comprobar que posición,
   yaw/pitch y estado no cambien mientras el panel está activo.
4. Escape/Cerrar AR: cámara apagada, foco restaurado y un solo bucle de recorrido.
   V con AR abierto: cierre seguro y tercera persona conservada.
5. Repetir activación/cierre, cerrar durante permisos, cambiar tamaño y abandonar
   la página. Revisar GPU, contextos y consumo de memoria en un equipo integrado.
6. Verificar `/ar.html`, preview y HTTPS, además del recorrido/NPCs/minimapa.
   Los fallos previos de escaleras/geometría siguen siendo coordinación del equipo.

---


## Fase II: resultado y alcance

Responsable: Cristian, integrante 4. Rama: `feature/realidad-aumentada`.
Se conserva la implementación de Fase I y sus 21 pruebas. No se implementó la
integración en primera persona ni se avanzó a Fase III. No se hicieron commits
ni push.

La Fase II incorpora un **targets.mind real**, compilación local reproducible,
verificación del archivo, reconocimiento sintético independiente con MindAR y
OpenCV, estados de interfaz y pruebas de anclajes/seguimiento. La cámara física,
el renderizado WebGL y la calibración visual siguen pendientes porque el host de
navegador/automatización nativa no está disponible en este entorno.

### Diagnóstico inicial

Al comenzar, los cambios de Fase I seguían presentes sin commit, la rama estaba
7 commits por delante de su referencia remota y no existía `targets.mind`.
Las 21 pruebas AR de JavaScript continuaban aprobadas. El cargador intentaba
compilar al no encontrar el archivo; la pérdida de seguimiento solo mostraba
«Buscando fotografía». Se mantenían dos fallos Python de geometría y un fallo
JavaScript de escaleras, además de los errores de importación de OpenCV del
entorno global.

### Archivo compilado y procedencia

| Índice | Fotografía original conservada | Resolución | Modelo |
|---|---|---|---|
| 0 | `fachada.jpg` | 1000 × 750 | Maqueta del pabellón |
| 1 | `salon_r.jpg` | 478 × 850 | Avatar GLB existente |

Archivos a versionar/publicar juntos:

- `web/public/targets/targets.mind`: **1.152.680 bytes**, formato MindAR v2.
- `web/public/targets/targets.manifest.json`: orden, dimensiones, huellas SHA-256,
  versiones y cantidades de características por fotografía.

SHA-256 de `targets.mind`:

```text
5cfe742a460dc8f07f8c21b3fba69dc5f066372763b5c5af795060d59243417c
```

Se utilizó MindAR **1.2.5**, TensorFlow.js **4.16.0**, backend CPU y jpeg-js
**0.4.4**, con lockfile propio en `web/tools/ar-targets/`. La herramienta también
fija Three **0.160.0**; no cambia `web/package.json` ni `web/package-lock.json`.

El compilador reutiliza `CompilerBase`, los kernels CPU, la pirámide de imágenes
y la extracción de características de tracking oficiales. Un adaptador entrega
los RGBA reales de los JPEG al acceso 2D que necesita CompilerBase; no modifica
ni redimensiona los originales. Así no necesita navegador, node-canvas nativo ni
un backend TensorFlow nativo. No se ejecutan los scripts de instalación nativos
del paquete MindAR que esta herramienta no usa.

`verify` reimportó el resultado con `CompilerBase.importData`, contrastó cada
entrada con el JPEG original y comprobó el hash y las características. Una
segunda compilación CPU, con las mismas versiones, produjo **exactamente los
mismos bytes**. Esto prueba la reproducción en el entorno ensayado, no promete
identidad numérica entre backends o versiones diferentes.

Procedimiento, desde la raíz del repositorio:

```powershell
cd web/tools/ar-targets
npm.cmd ci --ignore-scripts
npm.cmd run compile
npm.cmd run verify
npm.cmd run check-reproducible
```

Al cambiar cualquiera de las fotos se deben coordinar los cambios, recompilar
las dos en ese orden y actualizar el binario y el manifiesto juntos. No se
reemplazaron las fotografías originales.

### Evaluación de las fotografías

| Medida | Fachada | Salón R |
|---|---:|---:|
| Desviación de gris, contraste global | 42,65 | 56,17 |
| Varianza de Laplaciano | 1349,35 | 522,15 |
| Puntos ORB, con límite de 1800 | 1800 | 1800 |
| Celdas ocupadas en malla 6 × 6 | 24/36 | 24/36 |
| Características MindAR multiescala compiladas | 3102 | 1816 |
| Puntos de tracking MindAR, dos escalas | 49 / 32 | 45 / 33 |
| Inliers ORB en la deformación sintética | 77/83 | 85/110 |
| Correspondencias MindAR en esa deformación | 87 | 54 |

Las métricas de Laplaciano y contraste describen estas imágenes; no son una nota
universal de calidad ni son directamente comparables entre resoluciones. Ambos
ORB alcanzan su límite de puntos; eso tampoco significa igual calidad.

La fachada tiene zonas blancas y suelo con pocas características, ladrillos
repetitivos y bastante textura concentrada en la vegetación del sector superior
izquierdo. Evitar recortar esa zona o taparla en la demostración. El salón tiene
menor resolución horizontal y detalle más suave; las carpetas repetidas y los
reflejos de las luminarias pueden dificultar correspondencias. Sus puntos se
concentran especialmente en la parte inferior. El texto fino de la pizarra no
debe ser la única referencia visible. Son observaciones de las fotos y los mapas
de características, no resultados de una prueba de cámara.

Mostrar la **fotografía completa**, con brillo suficiente y sin reflejos. El
reconocimiento de una foto fija mostrada en pantalla no implica reconocer el
edificio real desde cualquier punto de vista ni condiciones de iluminación.

Figuras reproducibles, con perspectiva sintética y hasta 40 inliers dibujados:

- [Características de fachada](ar-analysis/fachada-features.jpg).
- [Correspondencias de fachada](ar-analysis/fachada-matches.jpg).
- [Características de salón R](ar-analysis/salon_r-features.jpg).
- [Correspondencias de salón R](ar-analysis/salon_r-matches.jpg).
- [Métricas completas ORB](ar-analysis/analysis.json).
- [Resultados de reconocimiento MindAR](ar-analysis/mindar-recognition.json).

### Carga, reconocimiento y seguimiento

`targets.mind` versionado es la fuente principal. El cargador descarga el archivo
y el manifiesto, verifica orden y SHA-256 y conserva el Blob validado en memoria.
Las sesiones posteriores lo reutilizan. Solicitantes concurrentes comparten la
descarga; cancelar una espera secundaria no cancela al propietario. Si este se
cancela, otro solicitante activo puede reintentar sin reutilizar datos parciales.
Se conserva la señal de cancelación y la protección frente a sesiones antiguas.

Las rutas dependen de `import.meta.env.BASE_URL`. Se ensayaron `/`,
`/GameJourneyFC/` y `./`; producción usa `./`, compatible con una subcarpeta de
GitHub Pages. El verificador de compilación comprueba que el binario, el
manifiesto y ambos JPEG se copien sin alteraciones a `dist/targets/`.

Ya no se compila automáticamente al activar la cámara ni ante un 404. Un archivo
ausente, una respuesta HTML, un manifiesto invertido o un hash incorrecto producen
un error comprensible. `compileTargets()` se conserva como alternativa explícita
de diagnóstico en el módulo, pero no se llama desde la interfaz normal. El
proceso reproducible recomendado es la herramienta local.

Se permite seleccionar un `.mind` alternativo. Ese archivo sustituye al incluido
solo mientras está seleccionado; se valida su estructura y cantidad de imágenes
al inicializar MindAR, pero no se puede certificar su orden por nombres sin el
manifiesto correspondiente. La interfaz lo advierte. Al quitar la selección se
vuelve al archivo principal, no al último archivo alternativo almacenado.

`targets.js` centraliza el contrato índice/fotografía/modelo. `bindTargets()`
asocia 0 con la maqueta y 1 con el avatar; los eventos no crean modelos nuevos.
`applyTrackingUpdate()` reinicia la matriz desde la pose recibida antes de aplicar
la corrección de MindAR. Se oculta el contenido al perder seguimiento y se
reutiliza al recuperarlo. Índices desconocidos o matrices no finitas no activan
el modelo equivocado.

La maqueta conserva la rotación X de +90° para que su altura salga del plano de
la fotografía. El avatar usa rotación X de 0° para conservar la vertical Y de la
imagen. Solo cambian los wrappers AR. La caja del avatar no se mide hasta que su
GLB haya cargado; no se acumulan giros, desplazamientos o escalas entre detecciones.
La orientación se verificó matemáticamente, **no se calibró visualmente en cámara**.

Configuración explícita de los valores nativos de MindAR 1.2.5:

```javascript
{maxTrack:1, filterMinCF:0.001, filterBeta:1000,
 warmupTolerance:5, missTolerance:5}
```

Se mantiene su filtro One Euro y sus tolerancias de detección/pérdida. No se
introdujo suavizado adicional. La estabilidad temporal real debe evaluarse en el
navegador antes de modificar estos parámetros.

La interfaz distingue cámara desactivada, carga de recursos, solicitud de
permiso, búsqueda, fachada reconocida, salón reconocido, pérdida de seguimiento,
error de cámara y sesión detenida. No solicita permisos al cargar la página.

### Python: entorno y algoritmos académicos

Los problemas de Fase I provenían del entorno: selección de intérpretes distinta,
DLLs de MSYS2 bloqueadas y paquetes globales que no importaban correctamente en
el otro Python. Se creó `.venv` con **CPython 3.14**, sin heredar esos paquetes:
**NumPy 2.5.5, OpenCV headless 4.14.0.94 y Pillow 12.3.0**. El import funciona y
`pip check` no encuentra incompatibilidades. No se alteraron instalaciones
Python globales ni las políticas de Windows.

Instalación utilizada, desde la raíz del repositorio:

```powershell
$pythonAR = Join-Path $env:LOCALAPPDATA 'Python/pythoncore-3.14-64/python.exe'
& $pythonAR -I -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-ar-verify.txt
.\.venv\Scripts\python.exe -m unittest discover -s tests -p test_ar.py -v
.\.venv\Scripts\python.exe -m python.ar.analyze_targets
```

Si CPython 3.14 está instalado en otra ruta, usar su ejecutable explícito; no
seleccionar accidentalmente MSYS2. `requirements-ar-verify.txt` fija el entorno
ensayado. Para la demo con ventana, usar otro entorno con
`requirements-ar-desktop.txt`, no instalar ambos paquetes OpenCV en `.venv`.

Se inspeccionaron y conservaron los algoritmos existentes:

- ORB y descriptores binarios uint8 de 32 bytes.
- Matching Hamming con ratio de Lowe 0,75 y observaciones únicas.
- Homografía RANSAC, mínimo 12 inliers y proporción mínima 0,45.
- Pose plana mediante `solvePnP`/IPPE y control del error de reproyección.

Son integraciones de OpenCV. **MindAR realiza el reconocimiento y seguimiento web
sin ejecutar este código Python**. El ensayo MindAR usa su propio detector y
matching, no los descriptores ORB.

Después de generar las figuras con Python:

```powershell
cd web/tools/ar-targets
npm.cmd run recognize
```

Este ensayo decodifica los JPEG deformados, detecta características con MindAR
sobre CPU y las compara con las entradas reales del `.mind`. Resultado: fachada
→ target 0 con 87 correspondencias; salón → target 1 con 54; la entrada sin
características se rechaza. No ejecuta vídeo, pose continua ni un renderizador.

### Pruebas y comparación con Fase I

| Comprobación | Resultado de Fase II |
|---|---|
| Pruebas AR JavaScript | **35/35**, conservando las 21 anteriores y agregando 14. |
| Suite JavaScript completa | **38 aprobadas, 1 fallo preexistente** en escaleras. |
| Pruebas específicas AR Python | **9/9**: las 5 anteriores más 4 nuevas. |
| Suite Python completa, entorno aislado | **15 aprobadas, 2 fallos preexistentes** de geometría; sin errores de importación. |
| `npm ci --ignore-scripts`, herramienta local | Instalación desde lockfile comprobada; dependencias web principales sin cambios. |
| `verify` | Archivo real, orden, dimensiones, hashes y características verificados con MindAR. |
| `check-reproducible` | Segunda compilación idéntica byte a byte en este entorno. |
| `recognize` | Clasificación sintética correcta de las dos fotos con MindAR; entrada vacía rechazada. |
| Vite | `index.html` y `ar.html` generados sin errores. Permanece el aviso de chunk Three mayor de 500 kB. |
| `check-ar-build.mjs` | Import maps, módulos, núcleo Three compartido y copia exacta de assets AR verificados. |
| Componentes protegidos/fotos originales | Sin cambios. |
| Navegador/cámara física | No ejecutados; no se afirma validación física. |

Las pruebas nuevas cubren el archivo real, hash y orden, rutas Pages, caché,
cancelación concurrente, asociación modelo/target, reconocimientos repetidos,
pérdida/recuperación, matrices sin acumulación, orientación de wrappers y estados
de interfaz. En Python cubren descriptores binarios, Hamming, imagen vacía y
reconocimiento repetido tras pérdida. Los eventos y la cámara de las pruebas de
sesión son simulados.

### Archivos de Fase II y referencias

| Archivo | Cambio |
|---|---|
| `web/tools/ar-targets/compile.mjs:10` | Compilación CPU con algoritmos oficiales y modo de reproducción byte a byte. |
| `web/tools/ar-targets/common.mjs:16` | Reimportación y contraste con los JPEG originales. |
| `web/tools/ar-targets/verify.mjs:1` | Verificación de archivo/manifiesto/originales. |
| `web/tools/ar-targets/recognize.mjs:10` | Reconocimiento MindAR independiente con perspectiva sintética. |
| `web/tools/ar-targets/package.json:1` y `package-lock.json:1` | Herramienta aislada con versiones fijadas. |
| `web/public/targets/targets.mind` y `targets.manifest.json:1` | Binario real y procedencia verificable. |
| `web/public/targets/README.md:1` | Orden, procedencia e instrucciones actualizadas. |
| `web/src/ar/targets.js:2` | Índices, modelos, montaje y parámetros nativos de seguimiento. |
| `web/src/ar/target_loader.js:25` | Carga principal verificada, caché, concurrencia y cancelación. |
| `web/src/ar/tracker.js:33` | El arranque usa el archivo versionado; no recompila ante un fallo. |
| `web/src/ar/anchors.js:10` y `tracking.js:1` | Asociación explícita y actualización estable de poses. |
| `web/src/ar/runtime.js:10` | Uso del filtro nativo y del actualizador de anclajes. |
| `web/src/ar/model.js:4` y `ar_scene.js:9` | Montaje propio de cada modelo, sin modificar geometrías/animaciones. |
| `web/src/ar/status.js:3`, `session.js:4`, `web/src/ar.js:1` | Estados visibles y protección de callbacks antiguos. |
| `web/ar.html:1` | Instrucciones y estado accesible, sin integración en primera persona. |
| `web/src/ar/target_loader.test.js:1`, `tracking.test.js:1`, `status.test.js:1` | 14 pruebas nuevas de AR JavaScript; pruebas de Fase I intactas. |
| `python/ar/analyze_targets.py:18` | Figuras y métricas reproducibles sin cámara. |
| `tests/test_ar.py:12` | Cuatro pruebas académicas nuevas; las cinco originales se conservan. |
| `requirements-ar-verify.txt:1` | Dependencias del entorno aislado verificado. |
| `docs/ar-analysis/` | Figuras, warps y resultados JSON reproducibles. |
| `web/scripts/check-ar-build.mjs:15` | Verificación de assets AR copiados a producción. |
| `docs/REALIDAD_AUMENTADA.md:1` | Informe y procedimientos de ambas fases. |

### Ejecución y aceptación manual pendiente

Desde `web`:

```powershell
npm.cmd ci
npm.cmd run dev
```

Abrir `/ar.html` en la dirección indicada por Vite. Para producción:

```powershell
npm.cmd run build
node scripts/check-ar-build.mjs
npm.cmd run preview
```

Validaciones pendientes:

1. Abrir la página y comprobar que no solicita cámara automáticamente. Activar,
   denegar permisos y reintentar tras habilitarlos. Revisar consola y red.
2. Mostrar la fachada completa en el celular: maqueta y estado de fachada.
   Mostrar salón R: avatar y estado de salón. Verificar orientación/escala reales.
3. Retirar y recuperar cada foto varias veces. No deben duplicarse modelos ni
   activarse los del target incorrecto; al perder seguimiento debe ocultarse el
   objeto y aparecer el estado de pérdida.
4. Desplazar y girar lentamente el celular, variar distancia y luz, revisar
   oclusiones/reflejos y observar el comportamiento del filtro nativo antes de
   ajustar parámetros. Registrar dispositivo, navegador y condiciones.
5. Detener durante descarga/permisos y después de detectar una foto. Confirmar
   apagado del indicador de cámara y reactivación. Repetir tras abandonar la página.
6. Probar preview y una URL HTTPS de GitHub Pages, verificar ambos assets de
   targets y el funcionamiento bajo la subcarpeta real. No se publicó una URL.
7. Abrir el recorrido principal y revisar controles, cámaras, NPCs, minimapa y
   renderizado; las pruebas automatizadas no sustituyen esa revisión visual.

Coordinación: persisten el fallo JavaScript de escaleras y los dos de geometría
Python ya registrados en Fase I. No se tocaron sus pruebas ni implementaciones.
El avatar sigue sin exponer una promesa de carga/error; revisar con su responsable
si se necesita ese contrato para una integración posterior. Cualquier cambio de
foto o calibración debe conservar el contrato de los targets y validarse con el
equipo.

**Aceptación de Fase II:** compilación real reproducible, reconocimiento sintético,
anclajes y verificaciones automatizadas aprobados. Aceptación funcional
**provisional**, pendiente de cámara física/WebGL, calibración visual y URL pública.
No se inició la Fase III.

Referencias técnicas para el trabajo de Fase II:

- [CompilerBase 1.2.5](https://github.com/hiukim/mind-ar-js/blob/v1.2.5/src/image-target/compiler-base.js).
- [Compilador offline oficial](https://github.com/hiukim/mind-ar-js/blob/v1.2.5/src/image-target/offline-compiler.js).
- [Controller y valores de filtrado 1.2.5](https://github.com/hiukim/mind-ar-js/blob/v1.2.5/src/image-target/controller.js).
- [Detector de MindAR](https://github.com/hiukim/mind-ar-js/blob/v1.2.5/src/image-target/detector/detector.js).
- [OpenCV: distribuciones y entornos](https://pypi.org/project/opencv-python-headless/).

---

## Registro histórico: entrega de Fase I

Responsable: Cristian, integrante 4. Rama: `feature/realidad-aumentada`.

La Fase I estabiliza la página independiente `ar.html`. Se reutilizan la maqueta,
el avatar GLB, sus animaciones y los shaders del recorrido. No incluye AR en
primera persona, multijugador, misiones ni calibración definitiva de fotografías.

### Diagnóstico y línea base

El trabajo comenzó en `6bcc06b`, con la rama limpia y los siete commits de `main`
ya incorporados. No se realizaron commits ni push.

- Recorrido: `main.js`, `building.js`, `player.js`, `academic.js`, `collision.js`,
  `npc.js` y shaders. Se inspeccionaron sus contratos; no se editaron.
- AR web: `ar.html`, `ar.js`, `src/ar/` y `public/targets/`.
- Visión académica: `python/ar/` y `tests/test_ar.py`; permanecen intactos.
- Configuración: Vite compila `index.html` y `ar.html`. El `.mind` definitivo no
  forma parte de esta fase y no se generó ningún binario de sustitución.

| Comprobación inicial | Resultado real |
|---|---|
| `npm.cmd test` | 4 aprobadas y 1 fallo en el recorrido de escaleras. |
| Python 3.12 de MSYS2 | 1 prueba de geometría aprobada, 2 fallos de geometría; los módulos académico y AR no importan por bloqueo de la DLL de OpenCV. |
| Vite fuera del entorno restringido | Compila ambas páginas; advertencia de chunk mayor de 500 kB. |
| Python fuera del entorno restringido | Selecciona otro Python, 3.14, con NumPy que no puede cargar sus extensiones y sin `cv2`. No valida la suite. |

La compilación dentro del entorno restringido falla al leer carpetas con esbuild;
la misma compilación autorizada fuera de él funciona. No es un fallo del código AR.

### Problemas, causas y soluciones

| Problema | Causa técnica | Corrección exclusiva de AR |
|---|---|---|
| Fallo al actualizar iluminación | `updateAcademic` requiere `sun` y AR omitía el quinto parámetro. | Se pasa la luz direccional de la escena AR. Se habilitan sus sombras y el uniform de tamaño que espera el shader existente. |
| Animación con paso fijo | AR pasaba `true` y omitía `dt`; el contrato es `animate(t, state, dt)`. | Se utiliza `'idle'` y el delta real de cada frame, limitado a 0,1 s tras interrupciones. |
| Posición o escala inválida del avatar | `makePlayer()` devuelve un grupo antes de terminar la carga del GLB. Una caja vacía produce límites infinitos. | El montaje espera a encontrar geometría antes de medir y ajustar el grupo. No se cambia el modelo ni su animación. |
| Dos copias de Three | Los módulos locales se empaquetaban con npm y el import map apuntaba a otro Three por CDN. | Un entry local exporta las clases que necesita MindAR. Vite genera un import map hacia su chunk real y deduplica `three`. |
| Permisos sin mensaje útil y arranques pendientes | El wrapper de MindAR 1.2.5 descarta el error de `getUserMedia` y usa un ejecutor async en una Promise de inicialización. | Un adaptador local conserva el Controller de MindAR, sus anclajes y su redimensionado, con inicialización async que propaga errores. |
| Detención incompleta y carreras | El código anterior solo permitía detener después de arrancar y no invalidaba las continuaciones asíncronas. | Cada sesión posee un AbortController y un contenedor. Una sesión cancelada no altera la siguiente. Un permiso concedido tarde cierra inmediatamente sus tracks. |
| Recursos retenidos | El wrapper no ofrece destrucción completa ni retira su listener de resize. | El adaptador registra y retira su listener; libera vídeo, loop, recursos propios Three, contexto, Controller, worker y tensores identificables de ese Controller. Revoca sus Blob URLs. |
| Vídeo oculto | MindAR coloca el vídeo con z-index negativo, detrás del fondo opaco del contenedor existente. | La capa de vídeo de AR usa z-index 0 y las capas gráficas se sitúan por encima. |

### Compatibilidad y versiones

Se mantienen **Three.js 0.160.0, MindAR 1.2.5 y Vite 6.4.1**. No se cambiaron
`package.json`, `package-lock.json` ni las dependencias Python.

Three r160 todavía exporta `sRGBEncoding`, aunque está obsoleto. No se identificó
su ausencia en esta versión. El código nuevo configura `outputColorSpace` con
`SRGBColorSpace`. El bridge conserva el nombre legacy requerido por el módulo
original de MindAR, sin inventar constantes ni modificar Three.

El import map se inyecta solo en `ar.html` y resuelve `three` y las dos rutas
conocidas de `CSS3DRenderer` hacia el entry local. Los loaders GLTF continúan
resolviéndose desde la dependencia npm. La compilación preserva las exportaciones
del bridge porque el módulo remoto se carga dinámicamente y Rollup no puede
inferir sus imports. Los imports CDN permanecen fijados a MindAR 1.2.5.

El adaptador usa `Controller` para reconocimiento y las implementaciones de
`addAnchor` y `resize` de MindAR 1.2.5. Depende de esa interfaz concreta; cambiar
MindAR requiere volver a verificarlo. No implementa un algoritmo de seguimiento
nuevo ni reemplaza las cámaras del recorrido.

Fuentes verificadas:

- [Wrapper Three de MindAR 1.2.5](https://github.com/hiukim/mind-ar-js/blob/v1.2.5/src/image-target/three.js).
- [Controller de MindAR 1.2.5](https://github.com/hiukim/mind-ar-js/blob/v1.2.5/src/image-target/controller.js).
- [Configuración de módulos externos de MindAR](https://github.com/hiukim/mind-ar-js/blob/v1.2.5/vite.config.prod.js).
- [Constantes de Three r160](https://github.com/mrdoob/three.js/blob/r160/src/constants.js).
- [Compatibilidad outputEncoding de Three r160](https://github.com/mrdoob/three.js/blob/r160/src/renderers/WebGLRenderer.js).

### Archivos y lógica implementada

Las referencias corresponden a la primera línea relevante del archivo.

| Archivo | Cambio y responsabilidad |
|---|---|
| `web/ar.html:1` | Se retira el import map que cargaba otra copia de Three; Vite lo genera. |
| `web/vite.config.js:7` | Entry del bridge, preservación de exports, import map para desarrollo/producción y deduplicación. Normaliza rutas Windows. |
| `web/src/ar/three-bridge.js:3` | Reexporta los constructores locales y CSS3DRenderer que consume el CDN. |
| `web/src/ar.js:1` | Conecta los botones, mensajes, descarga y `pagehide` con una sola sesión. Detener también está disponible durante el arranque. |
| `web/src/ar/session.js:4` | Propiedad de la sesión, cancelación, protección frente a callbacks antiguos, URLs y delta time. Captura errores del loop. |
| `web/src/ar/camera.js:4` | Permisos, cierre de streams tardíos, metadata, reproducción y mensajes de error. |
| `web/src/ar/runtime.js:8` | Adaptación de la inicialización de MindAR y destrucción de recursos propios de AR. |
| `web/src/ar/ar_scene.js:8` | Reutiliza luz, shaders, edificio y avatar; corrige exclusivamente sus llamadas y parámetros de sesión AR. |
| `web/src/ar/model.js:4` | Montaje seguro del GLB asíncrono y del edificio sobre la imagen. |
| `web/src/ar/resources.js:2` | Liberación sin duplicados de materiales, geometrías, texturas, sombras y tensores propios. No destruye el backend global TF. |
| `web/src/ar/camera.test.js:1` | Cancelación y errores de permisos. |
| `web/src/ar/session.test.js:1` | Arranque único, reactivación, errores, delta y continuaciones tardías. |
| `web/src/ar/model.test.js:1` | Modelo tardío y recursos compartidos dentro de la sesión. |
| `web/src/ar/runtime.test.js:1` | Eventos, matrices, errores de archivo y limpieza con cámara/controlador simulados. |
| `web/src/ar/tracker.js:6` | Carga CDN con diagnóstico, señales de cancelación y errores HTTP/archivo. |
| `web/src/ar/tracker.test.js:1` | Orden de targets, archivos suministrados y señales de descarga. |
| `web/scripts/check-ar-build.mjs:1` | Verifica exportaciones, import maps, carga local con Vite y un solo núcleo Three en ambas páginas compiladas. |
| `docs/REALIDAD_AUMENTADA.md:1` | Diagnóstico, soluciones, resultados y aceptación de esta fase. |

`anchors.js` se conserva. Target **0 = fachada = maqueta**; target **1 = salón R =
avatar**. Found, lost y recuperación mantienen el contenido en su grupo de
anclaje y actualizan el mensaje. El archivo `.mind` debe respetar ese orden; el
código valida que tenga dos imágenes, pero no puede verificar sus nombres.

Se crean instancias propias mediante `makeBuilding()` y `makePlayer()` para esta
página. Se usa `updateAcademic()` sin editar su implementación. Se conservan los
GLB, las animaciones y los shaders originales. La limpieza recibe exclusivamente
la escena AR, no la escena del recorrido.

### Ejecución en Windows / PowerShell

Desde la carpeta del repositorio:

```powershell
cd web
npm.cmd ci
npm.cmd run dev
```

Abrir la URL indicada por Vite, normalmente
`http://127.0.0.1:5173/ar.html`. `npm.cmd` evita el bloqueo de `npm.ps1` de este
PowerShell. Para este código ya está versionado el JSON generado; no hace falta
regenerar la arquitectura para probar exclusivamente AR.

Para compilar y revisar el resultado:

```powershell
npm.cmd run build
node scripts/check-ar-build.mjs
npm.cmd run preview
```

Abrir `/ar.html` en la dirección de preview. Deben existir `dist/index.html` y
`dist/ar.html`. En despliegue se requiere HTTPS. Una dirección HTTP por IP de red
local no equivale a localhost y normalmente no permite cámara. MindAR necesita
acceso a Internet para los módulos de jsDelivr.

### Pruebas realizadas y límites

| Comprobación final | Resultado |
|---|---|
| `npm.cmd ci --no-audit --no-fund` con el lockfile existente | Instalación reproducible completada; 15 paquetes. npm avisa sobre el postinstall de esbuild pendiente de aprobación; Vite compila con el binario instalado. |
| `node --test src/ar/*.test.js` | 21 pruebas AR aprobadas, incluida la prueba existente de anclajes. |
| `npm.cmd test` | 24 aprobadas y 1 fallo preexistente en escaleras. La suite completa no está verde. |
| `npm.cmd run build` | Ambas páginas generadas, sin errores; persiste advertencia de tamaño del núcleo Three mayor de 500 kB. |
| `node scripts/check-ar-build.mjs` | Import maps dev/build, exports requeridos por CDN, imports locales con Vite y un núcleo Three compartido verificados. |
| Suite Python con Python 3.12 MSYS2 | Igual que la línea base: 2 fallos de geometría y 2 módulos que no importan OpenCV; `test_cube` aprueba. Se repitió fuera del aislamiento con ese intérprete exacto: siguen los errores de DLL (Control de aplicaciones / procedimiento no encontrado). |
| Archivos protegidos | Sin cambios en avatar, shaders, iluminación, edificio, cámaras, controles, colisiones, NPCs, minimapa ni algoritmos Python. |
| Navegador y cámara física | No ejecutados: el host de acceso al navegador y la automatización nativa no estaban disponibles. |

Las pruebas de runtime usan dobles de cámara y Controller. No demuestran la
precisión del reconocimiento, la compilación efectiva de fotografías, la
compilación GLSL, el rendimiento ni la liberación observada del indicador físico
de cámara. La comprobación Vite usa carga de módulos en Node; no ejecuta WebGL ni
el módulo CDN completo dentro de un navegador.

El compilador de fotografías de MindAR no expone cancelación. Detener impide que
su resultado reactive la cámara, pero una compilación ya empezada puede terminar
en segundo plano. La memoria del backend TF y sus cachés globales no se destruye
a la fuerza porque puede estar compartida por compilación y seguimiento.

### Coordinación con el equipo

1. `collision.test.js:6` sigue usando el recorrido de escaleras anterior. La prueba
   queda en x≈13,1, y=0 en la primera subida. Revisar con los responsables de
   geometría y colisiones si se debe corregir el escenario o actualizar el
   recorrido de prueba; no asumir que basta con cambiar expectativas.
2. `test_geometry.py` espera rótulos `PISO 1..4`, 60 escalones y último nivel 10,2.
   La geometría actual tiene 195 superficies de escalera, faltan los rótulos
   exactos esperados y el último valor de esa comprobación es 12,67. Coordinar
   la especificación antes de tocar tests.
3. El entorno Python tiene intérpretes distintos y bloqueo de DLLs. Resolverlo
   para ejecutar las pruebas académicas y AR completas; no se desactivó ninguna
   política de Windows.
4. `makePlayer()` informa fallos de carga por consola y no expone `ready`, error
   ni cancelación. AR evita medir un grupo vacío; una mejora futura de ese
   contrato requiere coordinación con su responsable. Verificar manualmente
   la llegada del GLB y los errores de red.
5. Los shaders compartidos se conservaron. La revisión GLSL y la fidelidad de las
   sombras requieren navegador; cualquier defecto interno se coordina con el
   responsable de iluminación académica.

### Validación manual de aceptación

1. Abrir `/` y comprobar el recorrido, GLB/NPCs, cámaras, controles, minimapa y
   visualización. No declarar ausencia total de regresiones solo por compilar.
2. Abrir `/ar.html` con consola y panel Network. La cámara no debe solicitarse al
   cargar la página. Verificar que Three se obtiene del bundle local y que no hay
   módulos sin resolver ni una segunda copia de Three por CDN.
3. Proporcionar un `.mind` real con fachada primero y salón R después, o probar
   el intento de compilación existente. La generación definitiva y calibración
   corresponden a la fase II; no se proporcionó un `.mind` ficticio en esta fase.
4. Pulsar Activar cámara. Denegar permiso y comprobar el mensaje. Reintentar tras
   habilitarlo en el navegador. Probar cámara ausente u ocupada si es posible.
5. Con permiso, mostrar las fotos originales desde el celular, sin recortar y
   evitando reflejos. Fachada: maqueta. Salón R: avatar en reposo. Retirar y volver
   a mostrar cada foto; comprobar found/lost/recuperación y movimiento del anclaje.
6. Pulsar Detener: debe desaparecer el vídeo, detenerse el loop y apagarse el
   indicador de cámara. Activar de nuevo y repetir varias veces.
7. Detener durante carga o solicitud de permiso; conceder el permiso después.
   No debe reactivarse la sesión. Repetir cerrando o abandonando la página.
8. Probar un `.mind` inválido y otro con una cantidad de imágenes incorrecta.
   Deben aparecer errores y poderse reintentar. Revisar consola, memoria y
   contextos WebGL al repetir activación/detención.
9. Repetir en preview y en HTTPS, con resize/cambio de orientación y después de
   dejar la pestaña en segundo plano. Registrar navegador y dispositivo.

**Estado de aceptación:** implementación de Fase I realizada y verificaciones
AR automatizadas aprobadas. La aceptación funcional es **provisional**, pendiente
de navegador/WebGL/cámara física, del archivo real de targets y de la coordinación
de fallos preexistentes de las suites generales. No se avanzó a la Fase II.

### Demo académica Python independiente

Se conservan ORB, matching Hamming, homografía RANSAC, pose PnP y proyección del
cubo en `python/ar/`. MindAR no ejecuta ese código Python. Se programó la
integración de algoritmos de OpenCV, no su implementación desde cero.

La demo GUI requiere un entorno separado de `opencv-python-headless`:

```bash
python3 -m venv .venv-ar
source .venv-ar/bin/activate
pip install -r requirements-ar-desktop.txt
python -m python.ar.demo_ar --camera 0
```

ESC o Q para salir. La precisión métrica depende de la calibración y del tamaño
real de la fotografía. Para una cámara calibrada usar `--calibration archivo.npz`
con K, distortion, width y height. Esta demo no transmite vídeo al navegador.

Pruebas Python, desde la raíz del repositorio, en un entorno que cargue OpenCV:

```powershell
python -m unittest discover -s tests
```
