# Modelos locales

`pose_landmarker_lite.task` es el modelo oficial Pose Landmarker Lite usado por el Worker de visión. El navegador lo carga desde esta carpeta para evitar descargar el modelo durante una sesión.

El runtime WASM de `@mediapipe/tasks-vision` se mantiene en el CDN configurado en `src/vision/PoseTracker.ts`; el procesamiento de cámara y landmarks sigue ocurriendo localmente.
