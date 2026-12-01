# Conceptos para la defensa – v0.2

Referencia: repositorio Comp-Grafica-UNI, semanas 10–12; presentaciones OpenGL Parte 2 y Parte 3. Adaptación propia a WebGL, no copia literal de los ejercicios.

| Concepto | Código propio / demostración | Alcance |
|---|---|---|
| Vértices, normales, UV, índices | python/geometry.py | Cubo y cilindro |
| Triangle Fan y Strip | cylinder() | Conversión a lista de triángulos indexados, no llamadas GL_TRIANGLE_FAN/STRIP |
| Sistemas L | python/lsystem.py | Reescritura F → F[+F]F[-F]F; planta exterior con líneas |
| Matrices homogéneas | python/transformations.py | M=T R S, exportación column-major y consumo en building.js |
| Normales | normal_matrix y phong.vert | Inversa transpuesta para escala no uniforme |
| Cámara y perspectiva | web/src/main.js | PerspectiveCamera, seguimiento y prevención de oclusión |
| Vertex shader | web/src/shaders/phong.vert | P V M p, instancing y UV |
| Fragment shader | web/src/shaders/phong.frag | Phong: ambiente + difusa + especular; tecla 1/2/3 |
| Profundidad y normales | T cambia modo | gl_FragCoord.z no lineal, normales en espacio de vista |
| Rasterización, Z-buffer, culling | WebGL/Three.js | Pipeline de biblioteca, no rasterizador propio |
| Alpha blending | academic.js, building.js | Cristal transparente, sin escritura de profundidad |
| OpenCV | python/extract_frames.py, perspective.py | Fotogramas y homografía; selección manual de esquinas |
| Textura real | web/public/textures/brick.jpg | Recorte de referencia original de la facultad |
| Colisiones y animación | collision.js, player.js | AABB y articulaciones |
| AR | python/ar/, web/src/ar/, ar.html | ORB, Hamming, RANSAC, PnP con pruebas; integración MindAR pendiente de prueba con cámara |

## Defensa
Integrante 1: explicar cubo, cilindro, matrices, UV, L-system y homografía. Integrante 2: cámara, shaders, iluminación, colisiones y modos gráficos. Ambos: integración y despliegue.

M = T R S. p_clip = P V M p_local. N = (M_3x3^-1)^T. Difusa = max(N·L,0); especular = max(R·V,0)^24 si la superficie recibe luz.

## Pendientes explícitos
La arquitectura aún es aproximada y no está medida. No se ha implementado AR registrada, cámara ortográfica, MediaPipe ni integrado el modelo Gaussian Splatting. La prueba de COLMAP/Splatfacto es independiente, realizada en Colab. No afirmar que todo el temario está implementado. La compilación GLSL y la experiencia visual deben comprobarse en el navegador.
