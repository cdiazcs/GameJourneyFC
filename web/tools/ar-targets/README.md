# Herramienta local de targets MindAR 1.2.5

Esta carpeta tiene su propio package.json y lockfile. No cambia las dependencias
del recorrido. Requiere Node.js compatible con Vite (ver README principal).

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run compile
npm.cmd run verify
npm.cmd run check-reproducible
```

`compile` decodifica los JPEG originales y ejecuta CompilerBase, sus kernels CPU
y la extracción de tracking oficiales. El adaptador RGBA sustituye únicamente
la copia sin escalado que el compilador realiza mediante canvas. No se usa el
módulo nativo canvas incluido entre las dependencias de MindAR; por eso se
instala con `--ignore-scripts`.

Los archivos se escriben en `web/public/targets/` solo después de reimportar el
resultado. `verify` compara el binario y el manifiesto con ambos JPEG.
`check-reproducible` vuelve a compilar y compara los bytes, sin sobrescribirlos.

Para probar el reconocimiento sobre fotos con perspectiva sintética, primero
ejecutar desde la raíz del repositorio:

```powershell
.\.venv\Scripts\python.exe -m python.ar.analyze_targets
```

Después, desde esta carpeta:

```powershell
npm.cmd run recognize
```

Ese ensayo usa el detector y matcher MindAR sobre CPU y escribe el resultado en
`docs/ar-analysis/mindar-recognition.json`. No prueba cámara, vídeo continuo,
renderizado WebGL ni calibración visual.
