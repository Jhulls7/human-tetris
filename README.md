# Human Tetris

Human Tetris transforma la imitación de siluetas corporales en una experiencia interactiva: el usuario reproduce figuras geométricas y recibe una puntuación basada en la similitud de sus articulaciones con una plantilla.

## Valor técnico

- Normalización de pose por centro corporal y escala, tolerancia de orientación y control de confianza.
- Comparación de proporciones y ángulos articulares con desglose por grupo corporal.
- Dificultad progresiva, gestión de rondas y feedback visual.
- Separación entre inferencia en Worker, lógica de puntuación y renderizado Canvas 2D.

**Stack:** TypeScript, MediaPipe Pose Landmarker, Vite y Vitest.

## Ejecutar

Requisitos: Node.js 20+ y un navegador moderno con soporte para módulos ES, `getUserMedia`, Web Workers y Canvas 2D.

```bash
npm install
npm run dev
```

Abre la URL local que muestra Vite. Para probar la cámara, usa `localhost` o `127.0.0.1` y concede permiso cuando el navegador lo solicite.

Comandos disponibles:

```bash
npm run test
npm run lint
npm run build
npm run preview
```

## Cómo jugar

1. Coloca el dispositivo a la altura del torso, en orientación horizontal si es posible.
2. Sitúate a unos 1.5–2.5 metros, con la cabeza, muñecas y tobillos dentro del encuadre.
3. Completa la calibración siguiendo el overlay de cuerpo completo.
4. Durante la preparación observa la silueta; cuando empieza la validación, encaja hombros, codos, caderas, rodillas y tobillos.
5. El resultado muestra qué grupos articulares redujeron la puntuación y cuál es la corrección sugerida.

`Replay` reproduce landmarks de prueba y `Mock` permite inspeccionar el ciclo visual. El modo práctica elimina el límite de tiempo.

## Arquitectura

```text
cámara local / replay
        ↓
vision + Worker (Pose Landmarker)
        ↓
PoseNormalizer + smoothing + confidence gate
        ↓
PoseSimilarity + RoundManager
        ↓
Canvas 2D + HUD + audio opcional
```

La estructura principal separa `app`, `vision`, `workers`, `core`, `domain`, `rendering`, `audio`, `ui`, `utils`, `tests`, `public/models` y `docs`. Los landmarks crudos no controlan directamente la interfaz: se normalizan, suavizan y convierten en un resultado de similitud antes de llegar al render.

## Privacidad y permisos

- La cámara solo se solicita después de pulsar el botón de cámara.
- El video y los landmarks se procesan dentro del navegador; no hay backend ni subida de frames.
- El modelo de Pose Landmarker se sirve desde `public/models` cuando está disponible. El runtime WASM puede descargarse desde el CDN configurado por MediaPipe durante la primera carga.
- El indicador de cámara puede apagarse desde el navegador o saliendo de la sesión.

## Ajustes

El panel de ajustes permite cambiar tiempo, dificultad, tolerancia, espejo, sensibilidad, volumen, smoothing, resolución y reduced motion. Se guardan en `localStorage` del navegador, sin datos personales.

## Limitaciones conocidas

- Pose Landmarker está optimizado para una persona. Más de una persona puede producir una selección ambigua.
- Oclusiones grandes, contraluz y fondos muy oscuros degradan la confianza.
- La detección depende del navegador, GPU disponible y distancia a la cámara.
- Las métricas de Replay corresponden a secuencias de prueba; consulta [PROJECT_STATUS.md](PROJECT_STATUS.md) para el alcance de la validación.

## Prueba manual reproducible

Con el servidor de desarrollo activo:

1. Pulsa `Probar replay`.
2. Espera a que la calibración pase por encuadre, espejo y visibilidad.
3. Pulsa `Comenzar ronda` y verifica que el HUD cambia de preparación a validación.
4. Comprueba que el score se mantiene estable, aparece el feedback de confirmación y el combo avanza a la siguiente ronda.
5. Abre el diagnóstico (`⌁`) para ver FPS visuales, FPS de visión, latencia, confianza y frames descartados.

En la última ejecución local se observaron scores de replay de 96–97, transiciones correctas hasta la ronda 2, 0 errores/advertencias de consola y render visual cercano a 60 FPS. El benchmark real de cámara depende del dispositivo y debe repetirse con iluminación y distancia representativas.

## Roadmap

- Añadir grabación/exportación de sesiones y más plantillas.
- Evaluar WASM local completo para no depender del CDN del runtime.
- Añadir benchmark automatizado de inferencia en distintos dispositivos.
- Añadir una galería accesible de tutoriales y modo multijugador local.
