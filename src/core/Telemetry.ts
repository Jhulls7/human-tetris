import type { PoseSource, TelemetrySnapshot } from "./types";

interface VisionMetrics {
  inferenceFps: number;
  inferenceMs: number;
  confidence: number;
  coverage: number;
  framesProcessed: number;
  framesDropped: number;
  source: PoseSource | "idle";
  trackingState: "stable" | "degraded" | "searching";
}

export class Telemetry {
  private renderSamples: number[] = [];
  private renderFrames = 0;
  private renderTotalMs = 0;
  private vision: VisionMetrics = {
    inferenceFps: 0,
    inferenceMs: 0,
    confidence: 0,
    coverage: 0,
    framesProcessed: 0,
    framesDropped: 0,
    source: "idle",
    trackingState: "searching",
  };

  public markRender(deltaMs: number): void {
    this.renderFrames += 1;
    this.renderTotalMs += deltaMs;
    this.renderSamples.push(deltaMs);
    if (this.renderSamples.length > 45) this.renderSamples.shift();
  }

  public setVisionMetrics(metrics: Partial<VisionMetrics>): void {
    this.vision = { ...this.vision, ...metrics };
  }

  public snapshot(): TelemetrySnapshot {
    const averageFrameMs = this.renderSamples.length
      ? this.renderSamples.reduce((total, value) => total + value, 0) / this.renderSamples.length
      : this.renderTotalMs / Math.max(1, this.renderFrames);
    return {
      renderFps: averageFrameMs > 0 ? Math.min(120, 1000 / averageFrameMs) : 0,
      ...this.vision,
    };
  }
}
