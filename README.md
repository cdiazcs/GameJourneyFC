# UNI Ciencias Explorer 3D — GameJourneyFC · PC4

Proyecto de Computación Gráfica de la Universidad Nacional de Ingeniería (UNI). Recorrido virtual interactivo del Pabellón R de la Facultad de Ciencias, complementado con realidad aumentada basada en reconocimiento de fotografías.

**Base de desarrollo:** MAIN v2 (v0.2.1). Equipo de cuatro integrantes. La geometría y los interiores son aproximaciones basadas en referencias del equipo, no una reconstrucción métrica. La textura de ladrillo procede de una fotografía real (ver [referencias](docs/referencias.md)); las demás superficies pueden ser provisionales.

## 1. Objetivos y entrega

- Recrear los cuatro pisos del Pabellón R con una distribución reconocible, pasillos, escaleras e interiores representativos.
- Permitir la exploración mediante un personaje controlable y cámaras interactivas.
- Aplicar y explicar los conceptos de Computación Gráfica mediante código, fórmulas y demostraciones.
- Reconocer fotografías desde la cámara y mostrar modelos 3D anclados mediante MindAR.
- Entregar el código fuente en GitHub, una página desplegada y un video demo de ejecución.

**Presentación:** 4 de diciembre de 2026, de 12:00 a 15:00.

Repositorio: https://github.com/cdiazcs/GameJourneyFC

Página desplegada y video demo: pendientes de registrar y verificar sus enlaces.

## 2. Equipo y ramas

| Integrante | Nombre | Rama | Responsabilidad |
|---|---|---|---|
| 1 | Maurizio | `feature/arquitectura-3d` | Arquitectura, reconstrucción y texturas |
| 2 | Enoc | `feature/motor-videojuego` | Personaje, navegación, cámaras y colisiones |
| 3 | Alan | `feature/calidad-grafica` | Renderizado, shaders, materiales e iluminación |
| 4 | Cristian | `feature/realidad-aumentada` | Realidad aumentada, integración y despliegue |

`main` es la versión estable compartida. Cada integrante desarrolla en su rama y presenta Pull Requests (PR) hacia `main`. El minijuego adicional no forma parte del alcance de este proyecto.

## 3. Responsabilidades y criterios de aceptación

### Maurizio — Integrante 1: arquitectura 3D

Rama: `feature/arquitectura-3d`.

- [ ] Comparar fachada, pasillos, escaleras y terrazas con fotos y videos reales; corregir proporciones y distribución.
- [ ] Completar los cuatro pisos: Física (1), Estadística y baños (2), cómputo y Sala 5 (3), salones R (4).
- [ ] Mejorar puertas, ventanas, barandas, señalización y mobiliario representativo; evitar inventar detalles no documentados.
- [ ] Extraer texturas de piso, madera y concreto cuando existan referencias adecuadas; coordinar materiales con Alan.
- [ ] Regenerar `building.json` en UTF-8, respetar el contrato de datos y comprobar geometrías y superficies transitables.

**Archivos:** `python/geometry.py`, `python/building_generator.py`, `python/transformations.py`, `python/lsystem.py`, `python/extract_frames.py`, `python/perspective.py`, `python/texture_processor.py`, `data/`, `web/public/generated/`, `web/public/textures/`, pruebas de geometría.

**Aceptación:** edificio reconocible al compararlo con las referencias, cuatro niveles conectados, JSON válido y pruebas de geometría aprobadas.

**Defensa:** mallas, vértices, índices, normales, UV, transformaciones matriciales, generación procedural y sistemas L. Explicar cuáles se usan efectivamente en la escena.

### Enoc — Integrante 2: motor y navegación

Rama: `feature/motor-videojuego`.

- [ ] Validar y mejorar el avatar, animaciones de reposo, marcha y carrera.
- [ ] Refinar cámaras de primera y tercera persona, movimiento, salto y recuperación de caídas.
- [ ] Probar colisiones contra paredes, puertas y mobiliario; recorrer los cuatro pisos subiendo y bajando escaleras.
- [ ] Corregir el minimapa para visualizar el piso actual y mostrar ubicación/orientación.
- [ ] Actualizar controles, interfaz y pruebas de navegación; coordinar con Maurizio las superficies de apoyo.

**Archivos:** `web/index.html`, `web/src/main.js`, `web/src/player.js`, `web/src/collision.js`, `web/src/collision.test.js`, `web/src/style.css`; `camera.js` y `minimap.js` si se modularizan.

**Aceptación:** recorrido continuo de los cuatro pisos sin atravesar paredes, controles claros y cámaras funcionales; minimapa coherente con el nivel actual.

**Defensa:** transformaciones jerárquicas, matriz de vista, perspectiva, proyección ortográfica, vectores, AABB y delta time.

### Alan — Integrante 3: calidad gráfica y shaders

Rama: `feature/calidad-grafica`.

- [ ] Revisar shaders GLSL y separar correctamente las componentes ambiental, difusa y especular de Phong.
- [ ] Validar iluminación, sombras y filtrado PCF si se utiliza; mejorar materiales de ladrillo, madera, concreto y metal.
- [ ] Ajustar UV, transparencia de cristales y calidad de interiores/exteriores.
- [ ] Comprobar modos Phong, wireframe, normales y profundidad; explicar la profundidad no lineal si se mantiene.
- [ ] Optimizar instancias, llamadas de renderizado y rendimiento en GPU integrada; registrar FPS medidos, sin prometer una cifra no comprobada.

**Archivos:** `web/src/building.js`, `web/src/academic.js`, `web/src/shaders/`; `lighting.js` y `materials.js` si se modularizan. Coordinar con Enoc cualquier modificación de `main.js` y con Cristian la interfaz de `updateAcademic()`.

**Aceptación:** shaders sin errores en consola, componentes Phong controlables de forma independiente, modos técnicos funcionales y rendimiento medido.

**Defensa:** pipeline gráfico, vertex/fragment shader, iluminación Phong, rasterización, z-buffer, culling, alpha blending, shadow mapping e instancing. Distinguir implementación propia de funcionalidades provistas por WebGL/Three.js.

### Cristian — Integrante 4: realidad aumentada, integración y despliegue

Rama: `feature/realidad-aumentada`.

- [ ] Verificar compatibilidad entre Three.js y MindAR, incluyendo las referencias CDN de `ar.html`; resolver errores de inicialización y de `updateAcademic()` con Alan.
- [ ] Compilar las imágenes objetivo en orden fachada, salón R; guardar y versionar `web/public/targets/targets.mind`.
- [ ] Validar cámara real: mostrar la fotografía desde el celular, reconocerla, anclar el modelo 3D, ocultarlo al retirar la imagen y recuperar seguimiento.
- [ ] Reutilizar la maqueta del pabellón y el avatar; ajustar escala, orientación, estabilidad e instrucciones de AR.
- [ ] Validar y documentar los algoritmos Python de ORB, matching Hamming, homografía RANSAC y pose PnP.
- [ ] Configurar o completar GitHub Actions/Pages, ejecutar pruebas y compilación, verificar las dos páginas desplegadas por HTTPS.
- [ ] Coordinar integración, video demo y verificación final de enlaces con el equipo.

**Archivos:** `python/ar/`, `tests/test_ar.py`, `web/ar.html`, `web/src/ar.js`, `web/src/ar/`, `web/public/targets/`, `web/vite.config.js`, `docs/REALIDAD_AUMENTADA.md`, `.github/workflows/` (crear si no existe). Coordinar cambios de dependencias con el equipo.

**Aceptación:** las dos fotografías disparan sus modelos correctos en cámara real, el seguimiento se recupera, la web publicada funciona por HTTPS y los enlaces de entrega están disponibles.

**Defensa:** características ORB, distancia Hamming, correspondencias, RANSAC, homografía, pose PnP, cámara y anclajes 3D. OpenCV es una implementación académica independiente; MindAR realiza el seguimiento web y no llama directamente al código Python.

## 4. Arquitectura general

```mermaid
flowchart TD
    A[Fotografías y videos reales] --> B[Python: geometría y texturas]
    B --> C[building.json y recursos gráficos]
    C --> D[Three.js: recorrido virtual]
    C --> E[Shaders e iluminación]
    A --> F[Fotografías objetivo]
    F --> G[MindAR: seguimiento web]
    F --> H[OpenCV: validación académica independiente]
    C --> I[Modelos AR reutilizados]
    G --> I
    D --> J[Aplicación web]
    E --> J
    I --> J
    J --> K[GitHub Pages]
```

### Contrato entre integrantes

`data/building.json` describe los niveles. `python/building_generator.py` genera `web/public/generated/building.json`. La malla de cubo unitario contiene posiciones, normales, UV e índices. Cada objeto tiene `position`, `size`, `material`, `solid` (bloqueo AABB) y `walk` (superficie de apoyo). Coordenadas en metros, Y hacia arriba. El navegador carga el JSON, genera BufferGeometry y utiliza instancias con matrices de modelo.

- No editar manualmente el JSON generado: modificar Python/datos, regenerarlo y versionarlo.
- No cambiar campos, unidades, materiales o interfaces compartidas sin coordinar con los responsables de los módulos consumidores.
- Enoc controla `main.js`; Alan propone cambios de iluminación mediante módulos y coordina sus llamadas. Cristian coordina cualquier modificación de APIs compartidas con Alan y Enoc.

## 5. Flujo Git y Pull Requests

```mermaid
flowchart TD
    M[main actualizado] --> A[feature/arquitectura-3d - Maurizio]
    M --> B[feature/motor-videojuego - Enoc]
    M --> C[feature/calidad-grafica - Alan]
    M --> D[feature/realidad-aumentada - Cristian]
    A --> P[PR hacia main]
    B --> P
    C --> P
    D --> P
    P --> R[Revisión y pruebas]
    R --> S[Merge a main estable]
    S --> T[Actualizar ramas de trabajo]
```

### Obtener el repositorio y elegir rama

```bash
git clone https://github.com/cdiazcs/GameJourneyFC.git
cd GameJourneyFC
git fetch origin
# Ejecutar SOLO el comando de la rama asignada:
git switch feature/arquitectura-3d      # Maurizio
git switch feature/motor-videojuego    # Enoc
git switch feature/calidad-grafica     # Alan
git switch feature/realidad-aumentada # Cristian
```

Si una rama aún no existe en remoto, crearla desde `main` actualizado y publicarla con `git push -u origin nombre-de-rama`. No recrear las ramas existentes. Todos necesitan permisos de colaborador para hacer push al repositorio compartido.

### Ciclo de trabajo individual

```bash
git status
git fetch origin
git merge origin/main
# Implementar y probar el módulo asignado.
git add ruta/de/archivo-modificado
git commit -m "feat: describir mejora concreta"
git push -u origin HEAD
```

Ejecutar desde la propia rama y guardar los cambios locales antes de integrar `origin/main`. Agregar solo los archivos del módulo correspondiente. No versionar `.venv/`, `node_modules/`, `web/dist/`, secretos ni videos originales pesados. Sí versionar `package-lock.json`, recursos necesarios y JSON generado.

### Crear un Pull Request (PR)

1. Entrar a GitHub > Pull requests > New pull request.
2. Elegir `base: main` y `compare: feature/...` (la rama propia).
3. Indicar qué se cambió, cómo se prueba y qué limitaciones quedan; adjuntar capturas si corresponde.
4. Solicitar revisión de otro integrante. Revisar diferencias y resolver conflictos en la rama propia, no directamente en `main`.
5. Comprobar pruebas y compilación antes de hacer Merge pull request. No eliminar la rama si aún habrá más mejoras.
6. Tras cada integración, todos actualizan su rama con `git fetch origin` y `git merge origin/main`.

**Regla:** no hacer push directo a `main`, no utilizar `git push --force` en ramas compartidas y no integrar cambios que rompan el recorrido o AR. Hacer PR pequeños por funcionalidad. Cristian coordina la integración final, pero cada integrante es responsable de validar su aporte.

Ejemplos de commits: `feat(architecture): refine facade`, `fix(player): improve stair collisions`, `fix(shader): separate Phong components`, `fix(ar): stabilize image tracking`, `ci: configure pages deployment`.

## 6. Instalación y ejecución en Ubuntu

Requisitos: Python 3.10+, Node.js 20.19+ o 22.12+, npm y navegador con WebGL 2. No requiere NVIDIA ni CUDA.

Desde la raíz del repositorio:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python python/building_generator.py
cd web
npm ci
npm run dev
```

Si no existe `package-lock.json`, usar `npm install` y versionar el lockfile. No actualizar dependencias forzadamente sin revisar compatibilidad.

- Recorrido: http://127.0.0.1:5173/
- Realidad aumentada: http://127.0.0.1:5173/ar.html

Usar el puerto que indique Vite si cambia. La cámara requiere localhost o HTTPS y permiso del navegador.

### Controles

WASD/flechas: caminar; Shift izquierdo: correr; arrastrar ratón: cámara; R: reiniciar; T: alternar modos gráficos. Los controles 1/2/3 están destinados a las componentes ambiental, difusa y especular; validar su implementación. Consultar la interfaz actual para controles adicionales.

Desde el exterior, avanzar recto para entrar, recorrer el pasillo hacia el extremo derecho y acceder a la escalera por un descanso. Los tramos alternan entre dos carriles; cambiar de carril en los descansos para continuar subiendo. Para bajar, elegir el carril del tramo inferior. Estas indicaciones corresponden a la geometría inicial y deben revisarse si cambia la arquitectura.

### Realidad aumentada

Las fotografías `fachada.jpg` y `salon_r.jpg` están en `web/public/targets/`. La fachada activa la maqueta; el salón activa el avatar. La primera sesión intenta compilar las imágenes; alternativamente, usar el [compilador de MindAR](https://hiukim.github.io/mind-ar-js-doc/tools/compile/) en ese orden e importar el archivo `.mind`. No asumir que el archivo precompilado existe en la base inicial.

Mostrar las fotografías exactas desde el celular ante la webcam, retirar y volver a mostrar cada imagen. Ver [guía AR](docs/REALIDAD_AUMENTADA.md).

## 7. Pruebas y compilación

Desde la raíz, con el entorno Python activado:

```bash
python -m unittest discover -s tests -v
cd web
npm test
npm run build
npm run preview
```

La base v0.2.1 registra 13 pruebas Python y 5 JavaScript superadas. Volver a ejecutarlas tras cada modificación. Las pruebas cubren geometría, transformaciones, niveles, colisiones, escaleras y algoritmos AR; no sustituyen la ejecución real del navegador.

- [ ] Probar el recorrido completo de los cuatro pisos.
- [ ] Validar colisiones, cámaras, minimapa y controles.
- [ ] Comprobar texturas, shaders y errores de consola.
- [ ] Probar ambas fotografías con cámara física y pérdida/recuperación del seguimiento.
- [ ] Ejecutar compilación de producción sin errores y comprobar rendimiento.

## 8. Publicación y entrega

Cristian coordina la configuración de GitHub Pages. Verificar que exista un workflow en `.github/workflows/`; si no existe, añadir uno que instale dependencias, genere geometría, ejecute pruebas, compile Vite y publique `web/dist/`. Comprobar que la configuración de Vite incluye ambas páginas y rutas de recursos compatibles con el subdirectorio del repositorio.

Activar Settings > Pages > Build and deployment > GitHub Actions. Después de desplegar, comprobar desde otro navegador el enlace real, la navegación y el acceso a la cámara por HTTPS. No dar por publicado el proyecto hasta verificarlo.

## 9. Plan final de trabajo

| Fecha | Maurizio | Enoc | Alan | Cristian |
|---|---|---|---|---|
| 3 dic., mañana | Fachada, pisos y escaleras | Cámaras, colisiones y navegación | Corregir Phong y materiales | Cámara, dependencias y targets |
| 3 dic., tarde | Interiores y texturas | Minimapa y recorrido completo | Sombras, modos técnicos y FPS | Anclajes AR y despliegue |
| 3 dic., tarde/noche | PR y pruebas | PR y pruebas | PR y pruebas | Integrar, validar web y coordinar video |
| 4 dic., mañana | Correcciones esenciales y ensayo | Correcciones esenciales y ensayo | Correcciones esenciales y ensayo | Verificar enlaces y demostración AR |

Plan propuesto sujeto a disponibilidad. Priorizar funcionalidades críticas y congelar mejoras secundarias antes de grabar el video.

## 10. Defensa técnica y checklist final

Cada integrante explica su contribución, muestra código propio, un fundamento matemático y una demostración. Maurizio: mallas y matrices; Enoc: cámaras y movimiento; Alan: pipeline y Phong; Cristian: homografía, pose y seguimiento AR. Ver [conceptos del curso](docs/CONCEPTOS_DEL_CURSO.md).

- [ ] Cuatro PR revisados e integrados; `main` estable.
- [ ] Recorrido reconocible, cuatro pisos transitables y calidad gráfica validada.
- [ ] AR demostrable con las dos fotografías.
- [ ] Pruebas y compilación exitosas.
- [ ] Repositorio y página desplegada accesibles.
- [ ] Video demo publicado y enlaces verificados.
- [ ] Exposición ensayada por los cuatro integrantes.

## 11. Alcance y limitaciones

El prototipo incluye geometría procedural, interiores esquemáticos, avatar, texturas, iluminación, shaders y una base AR. La fidelidad arquitectónica, el rendimiento, la ejecución WebGL, la cámara real y el despliegue requieren validación actualizada. El PLY experimental no es necesario para ejecutar el proyecto. No se incluyen videos completos; revisar permisos y privacidad de fotografías y texturas antes de publicarlas. La consigna no detalla una ponderación por algoritmo: estas tareas son metas internas para fortalecer la entrega, no una garantía de nota.
