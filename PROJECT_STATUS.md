# Human Tetris — estado del proyecto

## Fase 1 · Inspección y arquitectura — completada

- Alcance confirmado: implementación aislada en `human-tetris`; los proyectos vecinos no fueron editados.
- Referencia leída: `prompts-proyectos-camara.md`, incluyendo el Addendum obligatorio.
- Base creada: Vite + TypeScript estricto, `src/app`, `core`, `domain`, `vision`, `workers`, `rendering`, `audio`, `ui`, `utils`, `tests`, `public/models` y `docs`.
- Decisiones: procesamiento local, Worker con un frame en vuelo, replay/mock como fallback verificable y configuración persistida en `localStorage`.

## Fase 2 · MVP ejecutable — completada

- Onboarding, calibración de encuadre/espejo/visibilidad, máquina de estados, HUD, pausa, error y resultados.
- Cinco plantillas: Marco, Estrella, Diamante, Rayo y Arco.
- Replay sin permisos y mock visual con el mismo pipeline de dominio.

## Fase 3 · Visión artificial — completada

- `PoseTracker` solicita cámara local y envía `ImageBitmap` al Worker.
- `PoseNormalizer` normaliza por centro de caderas y escala combinada de hombros/torso.
- Gate de confianza, smoothing temporal, congelación breve de puntos ocluidos y estados degraded/searching.
- Modelo incluido: `public/models/pose_landmarker_lite.task` (5,777,746 bytes).
- El runtime WASM de MediaPipe se configura desde CDN; el modelo y los frames no requieren backend.

## Fase 4 · Dominio e interacción — completada

- `PoseSimilarity` calcula error por hombros, codos, caderas, rodillas y tobillos, además de proporción, orientación y cobertura.
- Se prueban pose directa, pose espejada y oclusiones parciales; se conserva la orientación con mejor score.
- `RoundManager` implementa preparación, validación, confirmación sostenida, fallo, combo, dificultad progresiva, ronda y resultados.

## Fase 5 · Diseño, animaciones y audio — completada

- Canvas 2D con marco central, silueta target, skeleton de usuario, morphing leve de guía, color por score, glow y partículas.
- Entrada elástica, easing, feedback de countdown/success/error/combo/result.
- Audio opcional con Web Audio API, volumen y desbloqueo tras interacción.
- Responsive, alto contraste, reduced motion y panel de diagnóstico ocultable.

## Fase 6 · Rendimiento, pruebas y documentación — completada

- Inferencia limitada a 30 FPS; render desacoplado con `requestAnimationFrame`.
- 8 tests unitarios verdes de normalización, escala, espejo, oclusión, dificultad y rondas.
- `npm run lint`: correcto.
- `npm run test`: 4 archivos, 8 tests, correcto.
- `npm run build`: correcto; Vite genera bundle del cliente y Worker.
- Prueba manual replay: calibración al 100%, score observado 96–97, transición de ronda y combo confirmados, consola sin errores ni advertencias.

## Comandos ejecutados

```text
npm install
npm run lint
npm run test
npm run build
npm run dev -- --host 127.0.0.1
```

## Pendientes reales / siguiente iteración

- Repetir benchmark con cámara física en varios portátiles y condiciones de luz.
- Probar fallback CPU/GPU del Worker con navegadores concretos.
- Añadir historial agregado de breakdown para las cinco rondas, exportación de replay y más fixtures.
- Evaluar empaquetar también los binarios WASM para una experiencia completamente offline.
