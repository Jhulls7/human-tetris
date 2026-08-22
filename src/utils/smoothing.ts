import type { NormalizedPose, PoseKey, PoseMap, PosePoint } from "../core/types";
import { clamp, distance, lerp } from "./math";

interface SmoothedPoint {
  point: PosePoint;
  lastSeen: number;
}

export class TemporalPoseSmoother {
  private readonly points = new Map<PoseKey, SmoothedPoint>();

  public reset(): void {
    this.points.clear();
  }

  public update(pose: NormalizedPose, smoothing: number): NormalizedPose {
    const nextPoints: PoseMap = {};
    const now = pose.timestamp;
    const alphaBase = clamp(0.16 + (1 - smoothing) * 0.7, 0.16, 0.88);

    for (const [key, raw] of Object.entries(pose.points) as [PoseKey, PosePoint | undefined][]) {
      if (!raw) continue;
      const previous = this.points.get(key);
      if (!previous) {
        const initial = { ...raw };
        this.points.set(key, { point: initial, lastSeen: now });
        nextPoints[key] = initial;
        continue;
      }
      const jump = distance(previous.point, raw);
      const adaptiveAlpha = clamp(alphaBase + jump * 0.18, alphaBase, 0.92);
      const next = {
        x: lerp(previous.point.x, raw.x, adaptiveAlpha),
        y: lerp(previous.point.y, raw.y, adaptiveAlpha),
        z: lerp(previous.point.z, raw.z, adaptiveAlpha),
        confidence: lerp(previous.point.confidence, raw.confidence, adaptiveAlpha),
      };
      this.points.set(key, { point: next, lastSeen: now });
      nextPoints[key] = next;
    }

    for (const [key, previous] of this.points) {
      if (nextPoints[key] || now - previous.lastSeen > 420) continue;
      nextPoints[key] = { ...previous.point, confidence: previous.point.confidence * 0.62 };
    }

    return {
      ...pose,
      points: nextPoints,
      confidence: pose.confidence,
      coverage: pose.coverage,
    };
  }
}
