import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import type { RawLandmark } from "../core/types";

type InitMessage = {
  type: "init";
  modelPath: string;
  wasmPath: string;
  minimumConfidence: number;
};

type FrameMessage = {
  type: "frame";
  bitmap: ImageBitmap;
  timestamp: number;
};

type WorkerMessage = InitMessage | FrameMessage;

let landmarker: PoseLandmarker | null = null;

function isInitMessage(message: WorkerMessage): message is InitMessage {
  return message.type === "init";
}

async function initialize(message: InitMessage): Promise<void> {
  const vision = await FilesetResolver.forVisionTasks(message.wasmPath);
  const create = (delegate: "GPU" | "CPU") => PoseLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: message.modelPath, delegate },
    runningMode: "VIDEO",
    numPoses: 1,
    minPoseDetectionConfidence: message.minimumConfidence,
    minPosePresenceConfidence: Math.max(0.25, message.minimumConfidence - 0.08),
    minTrackingConfidence: Math.max(0.25, message.minimumConfidence - 0.08),
  });
  try {
    landmarker = await create("GPU");
  } catch {
    landmarker = await create("CPU");
  }
}

function compactLandmarks(landmarks: readonly { x: number; y: number; z?: number; visibility?: number; presence?: number }[][]): RawLandmark[][] {
  return landmarks.map((pose) => pose.map((point) => ({
    x: point.x,
    y: point.y,
    z: point.z,
    visibility: point.visibility,
    presence: point.presence,
  })));
}

globalThis.onmessage = async (event: MessageEvent<WorkerMessage>) => {
  const message = event.data;
  if (isInitMessage(message)) {
    try {
      await initialize(message);
      globalThis.postMessage({ type: "ready" });
    } catch (error) {
      globalThis.postMessage({ type: "error", message: error instanceof Error ? error.message : "No se pudo inicializar Pose Landmarker." });
    }
    return;
  }
  if (message.type !== "frame" || !landmarker) return;
  try {
    const result = landmarker.detectForVideo(message.bitmap, message.timestamp);
    globalThis.postMessage({
      type: "result",
      timestamp: message.timestamp,
      landmarks: compactLandmarks(result.landmarks ?? []),
    });
  } catch (error) {
    globalThis.postMessage({ type: "error", message: error instanceof Error ? error.message : "Error de inferencia." });
  } finally {
    message.bitmap.close();
  }
};
