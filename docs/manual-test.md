# Prueba manual

## Replay sin cámara

1. Ejecuta `npm install` y `npm run dev`.
2. Abre la URL local de Vite.
3. Pulsa `Probar replay`.
4. Comprueba los tres pasos de calibración: `ENCUADRE`, `ESPEJO` y `VISIBILIDAD`.
5. Inicia la ronda. El primer objetivo debe ser `Marco abierto` y el score debe estabilizarse en la zona alta.
6. Observa la transición a feedback y a la siguiente ronda. El HUD debe actualizar ronda, tiempo, puntos y combo.
7. Abre el diagnóstico para confirmar la cadencia visual y de replay.

## Cámara real

1. Usa `localhost` o `127.0.0.1` en un navegador compatible.
2. Pulsa `Usar cámara` y concede permiso solo si deseas probar tracking real.
3. Coloca el cuerpo completo dentro del marco, a 1.5–2.5 metros.
4. Mantén buena luz frontal y evita que otra persona entre en el encuadre.
5. Si el Worker o el modelo no cargan, usa `Replay`; la aplicación no finge que el tracking está activo.

## Resultado esperado

- El replay no solicita permisos y atraviesa calibración, preparación, validación, feedback y ronda siguiente.
- El score muestra color y mensaje contextual.
- Resultados explica los grupos articulares con barras de hombros, codos, caderas, rodillas y tobillos.
- La consola no registra errores de aplicación durante la sesión.
