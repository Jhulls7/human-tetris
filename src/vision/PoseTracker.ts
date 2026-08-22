import { GAME_CONFIG } from "../core/config";
import type { AppSettings, NormalizedPose, PoseSource, RawLandmark, ShapeId } from "../core/types";
import type { TelemetrySnapshot } from "../core/types";
import { poseTrackingState } from "./LandmarkConfidence";
import { CameraSession } from "./CameraSession";
import { PoseNormalizer } from "./PoseNormalizer";
import { createFixturePose, createMockPose } from "./replayFixtures";
import { TemporalPoseSmoother } from "../utils/smoothing";

export type TrackerStatus = "idle" | "loading" | "tracking" | "degraded" | "searching" | "error";

interface VisionWorkerResult {
  type: "ready" | "result" | "error";
  timestamp?: number;
  landmarks?: RawLandmark[][];
  message?: string;
}

interface TrackerCallbacks {
  readonly onPose: (pose: NormalizedPose) => void;
  readonly onStatus: (status: TrackerStatus, message?: string) => void;
  readonly onMetrics: (metrics: Partial<TelemetrySnapshot>) => void;
}

export class PoseTracker {
  private readonly camera = new CameraSession();
  private readonly normalizer = new PoseNormalizer();
  private readonly smoother = new TemporalPoseSmoother();
  private readonly callbacks: TrackerCallbacks;
  private worker: Worker | null = null;
  private video: HTMLVideoElement | null = null;
  private settings: AppSettings;
  private source: PoseSource | "idle" = "idle";
  private running = false;
  private workerReady = false;
  private frameInFlight = false;
  private lastInferenceAt = -Infinity;
  private lastPoseAt = -Infinity;
  private lastMetricAt = -Infinity;
  private replayTemplate: ShapeId = "frame";
  private captureCanvas: HTMLCanvasElement | null = null;
  private framesProcessed = 0;
  private framesDropped = 0;
  private inferenceStartedAt = 0;
  private lastInferenceMs = 0;

  public constructor(callbacks: TrackerCallbacks, settings: AppSettings) {
    this.callbacks = callbacks;
    this.settings = settings;
  }

  public setSettings(settings: AppSettings): void {
    this.settings = settings;
  }

  public async startCamera(video: HTMLVideoElement): Promise<void> {
    this.stop();
    this.source = "camera";
    this.video = video;
    this.callbacks.onStatus("loading", "Solicitando permiso de cámara…");
    await this.camera.start(video, this.settings);
    this.running = true;
    try {
      await this.initializeWorker();
      this.callbacks.onStatus("tracking", "Cámara lista");
    } catch (error) {
      this.callbacks.onStatus("error", error instanceof Error ? error.message : "No se pudo cargar el modelo de pose.");
      throw error;
    }
  }

  public startReplay(): void {
    this.stop();
    this.source = "replay";
    this.running = true;
    this.smoother.reset();
    this.callbacks.onStatus("tracking", "Replay de landmarks activo");
    this.updateMetrics("stable", 1, 1, 0);
  }

  public startMock(): void {
    this.stop();
    this.source = "mock";
    this.running = true;
    this.smoother.reset();
    this.callbacks.onStatus("tracking", "Mock visual activo");
    this.updateMetrics("stable", 0.93, 1, 0);
  }

  public setReplayTarget(template: ShapeId): void {
    this.replayTemplate = template;
  }

  public update(timestamp: number): void {
    if (!this.running) return;
    if (this.source === "replay") {
      this.updateFixture(timestamp, createFixturePose(this.replayTemplate, timestamp, "replay", 0.09));
      return;
    }
    if (this.source === "mock") {
      this.updateFixture(timestamp, createMockPose(timestamp));
      return;
    }
    if (!this.workerReady || !this.worker || !this.video || this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    const interval = 1000 / (this.settings.resolution === "performance" ? 24 : GAME_CONFIG.inferenceFps);
    if (timestamp - this.lastInferenceAt < interval) return;
    if (this.frameInFlight) {
      this.framesDropped += 1;
      return;
    }
    this.lastInferenceAt = timestamp;
    this.frameInFlight = true;
    this.inferenceStartedAt = performance.now();
    void this.sendFrame(timestamp);
  }

  public stop(): void {
    this.running = false;
    this.frameInFlight = false;
    this.workerReady = false;
    this.worker?.terminate();
    this.worker = null;
    this.camera.stop(this.video);
    this.smoother.reset();
    this.source = "idle";
    this.video = null;
    this.lastInferenceAt = -Infinity;
    this.lastPoseAt = -Infinity;
    this.lastMetricAt = -Infinity;
    this.framesProcessed = 0;
    this.framesDropped = 0;
    this.lastInferenceMs = 0;
  }

  public get activeSource(): PoseSource | "idle" {
    return this.source;
  }

  public get lastPoseAgeMs(): number {
    return this.lastPoseAt > 0 ? performance.now() - this.lastPoseAt : Number.POSITIVE_INFINITY;
  }

  private async initializeWorker(): Promise<void> {
    const worker = new Worker(new URL("../workers/vision.worker.ts", import.meta.url), { type: "module" });
    this.worker = worker;
    const modelPath = new URL("models/pose_landmarker_lite.task", document.baseURI).toString();
    const wasmPath = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm";
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error("El Worker de visión tardó demasiado en iniciar.")), 30_000);
      worker.onmessage = (event: MessageEvent<VisionWorkerResult>) => {
        if (event.data.type === "ready") {
          window.clearTimeout(timeout);
          this.workerReady = true;
          worker.onmessage = (resultEvent: MessageEvent<VisionWorkerResult>) => this.handleWorkerMessage(resultEvent.data);
          resolve();
        } else if (event.data.type === "error") {
          window.clearTimeout(timeout);
          reject(new Error(event.data.message ?? "No se pudo iniciar el Worker."));
        }
      };
      worker.onerror = (event) => {
        window.clearTimeout(timeout);
        reject(new Error(event.message || "El Worker de visión no está disponible."));
      };
      worker.postMessage({
        type: "init",
        modelPath,
        wasmPath,
        minimumConfidence: this.settings.minimumConfidence,
      });
    });
  }

  private async sendFrame(timestamp: number): Promise<void> {
    if (!this.worker) return;
    try {
      const bitmap = await this.createBitmap();
      this.worker.postMessage({ type: "frame", bitmap, timestamp }, [bitmap]);
    } catch (error) {
      this.frameInFlight = false;
      this.callbacks.onStatus("degraded", error instanceof Error ? error.message : "No se pudo capturar un frame.");
    }
  }

  private async createBitmap(): Promise<ImageBitmap> {
    if (!this.video) throw new Error("Video no disponible.");
    const width = this.settings.resolution === "performance" ? 480 : 640;
    const height = this.settings.resolution === "performance" ? 360 : 480;
    try {
      return await createImageBitmap(this.video, {
        resizeWidth: width,
        resizeHeight: height,
        resizeQuality: "medium",
      });
    } catch {
      if (!this.captureCanvas) this.captureCanvas = document.createElement("canvas");
      this.captureCanvas.width = width;
      this.captureCanvas.height = height;
      const context = this.captureCanvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("Canvas de captura no disponible.");
      context.drawImage(this.video, 0, 0, width, height);
      return createImageBitmap(this.captureCanvas);
    }
  }

  private handleWorkerMessage(message: VisionWorkerResult): void {
    if (message.type === "error") {
      this.frameInFlight = false;
      this.callbacks.onStatus("degraded", message.message ?? "Error de inferencia.");
      return;
    }
    if (message.type !== "result") return;
    this.frameInFlight = false;
    this.framesProcessed += 1;
    this.lastInferenceMs = performance.now() - this.inferenceStartedAt;
    const landmarks = message.landmarks?.[0];
    const normalized = landmarks
      ? this.normalizer.normalize(landmarks, {
        timestamp: message.timestamp ?? performance.now(),
        source: "camera",
        mirror: this.settings.mirror,
        minimumConfidence: this.settings.minimumConfidence,
      })
      : null;
    if (!normalized) {
      this.callbacks.onStatus("searching", "Buscando cuerpo completo…");
      this.updateMetrics("searching", 0, 0, this.lastInferenceMs);
      return;
    }
    const pose = this.smoother.update(normalized, this.settings.smoothing);
    this.lastPoseAt = performance.now();
    const trackingState = poseTrackingState(pose, this.settings.minimumConfidence);
    this.callbacks.onPose(pose);
    this.callbacks.onStatus(trackingState === "stable" ? "tracking" : trackingState, trackingState === "stable" ? undefined : "Acerca el cuerpo al centro del marco.");
    this.updateMetrics(trackingState, pose.confidence, pose.coverage, this.lastInferenceMs);
  }

  private updateFixture(timestamp: number, pose: NormalizedPose): void {
    const interval = 1000 / GAME_CONFIG.replayFps;
    if (timestamp - this.lastInferenceAt < interval) return;
    this.lastInferenceAt = timestamp;
    this.framesProcessed += 1;
    this.lastPoseAt = timestamp;
    this.callbacks.onPose(pose);
    this.callbacks.onStatus("tracking");
    this.updateMetrics("stable", pose.confidence, pose.coverage, 0);
  }

  private updateMetrics(
    trackingState: "stable" | "degraded" | "searching",
    confidence: number,
    coverage: number,
    inferenceMs: number,
  ): void {
    const now = performance.now();
    const delta = now - this.lastMetricAt;
    const inferenceFps = this.lastMetricAt > 0 && delta > 0 ? 1000 / delta : this.source === "replay" || this.source === "mock" ? GAME_CONFIG.replayFps : 0;
    this.lastMetricAt = now;
    this.callbacks.onMetrics({
      inferenceFps,
      inferenceMs,
      confidence,
      coverage,
      framesProcessed: this.framesProcessed,
      framesDropped: this.framesDropped,
      source: this.source,
      trackingState,
    });
  }
}
