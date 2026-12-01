# Realidad aumentada basada en imágenes

## Demo web (objetivo de aceptación)
1. Desde la raíz instala dependencias y genera arquitectura según README. `cd web && npm install && npm run dev`.
2. Abre `http://127.0.0.1:5173/ar.html` o el puerto indicado por Vite. Internet para el CDN y permiso de cámara son necesarios.
3. Descarga las dos fotografías desde la página o copia las de `web/public/targets/` al celular sin recortarlas. Evita reflejos y no gires la imagen con respecto al archivo original.
4. Pulsa Activar cámara; se intenta cargar `targets.mind` o compilar las dos fotos. Si falla el compilador, abre https://hiukim.github.io/mind-ar-js-doc/tools/compile/ y añade primero `fachada.jpg`, luego `salon_r.jpg`. Descarga el resultado y cárgalo con el selector de archivo de la página AR. Puedes guardarlo como `web/public/targets/targets.mind` para las siguientes sesiones y desplegarlo con GitHub Pages.
5. Muestra la fachada: debe aparecer la maqueta. Retírala: debe desaparecer. Muestra el salón: debe aparecer el personaje. Mueve y gira el celular y verifica que el anclaje siga la foto. Repite tras recuperar la detección.
6. Pulsa Detener para liberar la cámara. En GitHub Pages, usar HTTPS. La arquitectura aún es aproximada y el avatar procedural.

## Demo local Python (independiente del tracker web)
OpenCV con GUI requiere un entorno separado de opencv-python-headless:

```bash
python3 -m venv .venv-ar
source .venv-ar/bin/activate
pip install -r requirements-ar-desktop.txt
python -m python.ar.demo_ar --camera 0
```

ESC o Q para salir. La demo dibuja un cuadrilátero y, si la pose es válida, un cubo tridimensional proyectado. No renderiza el avatar ni transmite imágenes al navegador. Intrínsecos aproximados por defecto; para una cámara calibrada pasar `--calibration archivo.npz` con claves K (3x3), distortion, width y height. La precisión métrica depende de la calibración y el tamaño real del marcador; el ancho aquí es una unidad arbitraria.

## Fundamentos para exponer
| Concepto | Código propio | Explicación |
|---|---|---|
| ORB | feature_detector.py | Detectar puntos y descriptores binarios (algoritmo de OpenCV). |
| Hamming y razón de Lowe | image_matcher.py | Comparar descriptores, filtrar pares ambiguos y duplicados. |
| Homografía | homography.py | H transforma puntos de una imagen plana; RANSAC rechaza outliers. |
| Pose | pose_estimation.py | solvePnP/IPPE estima R y t; verifica error de reproyección. |
| Proyección | demo_ar.py | K[R|t] proyecta un cubo al fotograma; se omite al perder detección. |
| Anclaje | web/src/ar/anchors.js | Eventos found/lost controlan visibilidad. |
| Renderizado | web/src/ar/ar_scene.js | Reutiliza mallas, matrices, shaders y avatar; MindAR proporciona pose/proyección web. |

MindAR no ejecuta nuestro algoritmo Python; son dos implementaciones complementarias. No afirmar que se implementó ORB, RANSAC o PnP desde cero: se programó su integración y validación mediante OpenCV.

## Validación
`python -m unittest discover -s tests` y `cd web && npm test`. Pruebas de homografía con outliers, pose sintética, reconocimiento de dos fotografías deformadas y rechazo de fotograma vacío; prueba JS de eventos found/lost. No prueban iluminación real, reflejos, latencia, compilación MindAR ni renderizado WebGL. Pendiente de validar en laptop y URL pública.

## Reparto y Git
- Integrante 1: arquitectura, selección de imágenes, algoritmo Python y pruebas. Rama feature/arquitectura-3d.
- Integrante 2: cámara web, MindAR, anclajes y gráficos. Rama feature/motor-videojuego.
- Si ambos modifican AR, crear rama feature/realidad-aumentada y coordinar archivos; integrar por PR. Mantener JSON y orden de targets estables.

## Referencias técnicas
- https://hiukim.github.io/mind-ar-js-doc/installation/
- https://hiukim.github.io/mind-ar-js-doc/quick-start/compile/
- https://github.com/hiukim/mind-ar-js-doc/blob/master/docs/more-examples/threejs-image.md
