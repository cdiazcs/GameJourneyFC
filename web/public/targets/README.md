# Imágenes objetivo (orden obligatorio)
1. fachada.jpg: IMG_20261130_161020.jpg del ZIP fotos, redimensionada.
2. salon_r.jpg: fotograma ~15% del video WhatsApp 5.07.46 PM, redimensionado.

## Archivo compilado real — Fase II

Se incluye `targets.mind` (1.152.680 bytes), compilado con MindAR 1.2.5 y
TensorFlow.js 4.16.0 sobre CPU. `targets.manifest.json` conserva el orden, tamaños,
características y SHA-256 de los originales y del resultado. Los JPEG no cambiaron.

Desde `web/tools/ar-targets/`:

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run compile
npm.cmd run verify
npm.cmd run check-reproducible
```

Publicar el `.mind` y el manifiesto juntos. La página AR verifica el hash y usa
este archivo sin recompilar al activar la cámara. Las rutas admiten localhost y
subcarpetas de GitHub Pages.

La verificación con CompilerBase y el reconocimiento de las dos fotos deformadas
sintéticamente aprobaron. No constituyen una prueba de seguimiento con cámara
física. Ver `docs/REALIDAD_AUMENTADA.md` desde la raíz del repositorio para el
procedimiento completo, figuras y validaciones pendientes.
