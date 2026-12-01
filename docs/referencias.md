# Referencias y decisiones iniciales

- `WhatsApp Image 2026-11-30 at 5.05.42 PM.jpeg`: recorte de ladrillo de la foto real, sin rectificación de perspectiva todavía. Script reproducible: `python3 python/texture_processor.py RUTA_AL_ZIP` (instalar Pillow con requirements.txt).
- Lámina de fotos: fachada de concreto blanco, paños de ladrillo rojo, terrazas y pisos rojizos; laboratorio con mesas de madera y monitores. Estos rasgos orientan el prototipo. No hay medidas verificadas.
- Distribución comunicada: 1 Física; 2 baños y Estadística; 3 cómputo y Sala 5; 4 salones R. El número y posición de puertas, corredores y escaleras del modelo son provisionales.
- OpenGL Parte 2: transformaciones de modelo, vista y proyección; normales. Parte 3: rasterización, profundidad, texturas e iluminación. La malla Python y las instancias WebGL son implementación propia inspirada en esos conceptos, no copia del código de clase. Three.js realiza el pipeline y la iluminación estándar en esta versión; shader propio pendiente.
- No hay levantamiento métrico, alineación de COLMAP ni integración de gaussianas. No presentar el prototipo como gemelo digital exacto.
