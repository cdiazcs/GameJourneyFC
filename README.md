# UNI Ciencias Explorer 3D — PC4

Prototipo MAIN v2 (v0.2.1) del recorrido web del Pabellón R de la Facultad de Ciencias, UNI. Dos integrantes. La geometría y los interiores son aproximaciones iniciales, no una reconstrucción métrica. Los nombres de ambientes por piso se basan en la descripción del equipo. La textura de ladrillo procede de una fotografía aportada por el equipo (ver docs/referencias.md). Las demás superficies son materiales provisionales.

## Ejecutar en Ubuntu

Requisitos: Python 3.10+, Node.js 20.19+ o 22.12+ y npm, navegador con WebGL 2. No requiere GPU NVIDIA ni CUDA.

```bash
python3 python/building_generator.py
cd web
npm install
npm run dev
```

Abrir http://127.0.0.1:5173 (o el puerto indicado por Vite). WASD/flechas: caminar; Shift izquierdo: correr; arrastrar ratón: cámara; T: mallas; R: reiniciar. Desde el exterior, avanzar recto para entrar, recorrer el pasillo hacia el extremo derecho del edificio y acceder a la escalera por un descanso. Los tramos alternan entre dos carriles; al terminar cada tramo, cambiar de carril por el descanso para continuar subiendo. Para bajar, elegir el carril del tramo inferior. El avatar es procedural, no un modelo humano realista.

## Pruebas

Desde la raíz:

```bash
python3 -m unittest discover -s tests
cd web
npm test
npm run build
```

Las pruebas verifican malla, dimensiones, niveles, soportes, colisiones y subida/bajada de los tres tramos. La revisión visual interactiva y el rendimiento en Intel están pendientes. No se pudo instalar npm en el entorno de creación por falta de acceso al registro; ejecutar en Ubuntu antes de publicar.

## Contrato entre integrantes

`data/building.json` describe los niveles. `python/building_generator.py` genera `web/public/generated/building.json`. La malla de cubo unitario contiene posiciones, normales, UV e índices. Cada objeto tiene `position`, `size`, `material`, `solid` (bloqueo AABB) y `walk` (superficie de apoyo). Coordenadas en metros, Y hacia arriba. El navegador carga el JSON, genera BufferGeometry y usa instancias con matrices de modelo. No editar el JSON generado a mano; regenerarlo y versionarlo tras modificar Python/datos.

- Integrante 1: `python/`, `data/`, texturas y referencias. Rama `feature/arquitectura-3d`.
- Integrante 2: `web/src/`, interfaz, físicas, cámara, shaders. Rama `feature/motor-videojuego`.
- Ambos: integrar, probar, grabar demo y defender. Mantener `main` estable.

## Estado y pendientes

Incluye cuatro pisos, pasillos, escaleras, señalización, salón y cómputo esquemáticos, avatar con ciclo de marcha, cámara de seguimiento, iluminación básica, modo wireframe y textura fotográfica. Faltan ajustar las dimensiones y distribución contra los videos, completar fachada y demás ambientes, extraer texturas de piso y puertas, mejorar animación, cámara, minimapa y calidad visual de los shaders. El PLY experimental no está incluido y no es necesario para correr el prototipo. No se incluyen fotos/vídeos completos; revisar permisos de publicación de la textura.

## Publicar

Crear un repositorio vacío en GitHub, subir `main`, activar Settings > Pages > Build and deployment > GitHub Actions. El workflow incluido genera geometría, ejecuta pruebas y compila Vite. No se ha publicado todavía. Revisar el workflow y el resultado visual antes de entregar.

## Actualización v0.2 académica

Instalar dependencias antes de regenerar:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python python/building_generator.py
python -m unittest discover -s tests
cd web
npm install
npm test
npm run dev
```

T alterna Phong, wireframe, normales y profundidad no lineal. 1/2/3 alternan iluminación ambiental, difusa y especular. El enlace AR abre el módulo de reconocimiento de fotografías (localhost o HTTPS); requiere validar MindAR y la cámara. Ver docs/REALIDAD_AUMENTADA.md. Consultar `docs/CONCEPTOS_DEL_CURSO.md` para alcance académico y responsabilidades. El proyecto sigue siendo un prototipo con dimensiones aproximadas. Las pruebas no sustituyen una validación visual del navegador.

## MAIN v2 — reconocimiento de fotografías (v0.2.1)

- Dos imágenes reales en `web/public/targets/`, fachada y salón R. Fachada activa la maqueta, salón activa el avatar.
- `python/ar/`: implementación académica independiente de ORB, matching Hamming, homografía RANSAC y pose PnP; demo de webcam con cubo proyectado.
- `web/src/ar/`: integración MindAR 1.2.5 desde CDN, anclajes y reutilización de geometrías/personaje. Intenta compilar las imágenes en la primera sesión; alternativa: importar el `.mind` compilado externamente. No se incluye un `.mind` precompilado.
- 13 pruebas Python y 5 JavaScript ejecutadas con éxito; la cámara, compilación MindAR, compilación Vite y ejecución WebGL no han podido validarse aquí.
- Ver [guía AR](docs/REALIDAD_AUMENTADA.md). No publicar fotografías sin revisar permisos y privacidad.
