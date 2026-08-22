# Arquitectura técnica

## Flujo de datos

1. `CameraSession` solicita un stream sin audio y lo conecta a un `<video>` silenciado.
2. `PoseTracker` limita la captura a una cadencia de inferencia y transfiere `ImageBitmap` al `vision.worker`.
3. El Worker ejecuta `PoseLandmarker.detectForVideo` y devuelve solo landmarks compactos.
4. `PoseNormalizer` cambia coordenadas de cámara a coordenadas relativas al centro de caderas y escala del torso.
5. `TemporalPoseSmoother` interpola landmarks y congela brevemente solo los puntos degradados.
6. `PoseSimilarity` compara la pose normalizada contra la plantilla directa y su variante espejada.
7. `RoundManager` convierte el score temporal en confirmación, fallo, combo y resultados.
8. `ShapeRenderer` y `SkeletonRenderer` dibujan en Canvas 2D a una frecuencia independiente de la inferencia.

## Estados

`loading → onboarding → cameraPermission → calibration → ready → active ↔ paused → results`.

Si la confianza cae durante una ronda, `active` pasa a `degradedTracking` y la capa visual muestra la causa sin alterar abruptamente las últimas posiciones suavizadas.

## Rendimiento

- Inferencia limitada a 30 FPS y con un solo frame en vuelo.
- `ImageBitmap` redimensionado antes de enviarse al Worker.
- Render visual con `requestAnimationFrame`, separado de la cadencia del modelo.
- El panel de diagnóstico reporta FPS aproximados, latencia, confianza y frames descartados.
