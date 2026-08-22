import type { NormalizedPose, RawLandmark } from "../core/types";
import { clamp } from "../utils/math";

export function landmarkConfidence(point: RawLandmark | undefined): number {
  if (!point) return 0;
  const visibility = point.visibility ?? point.presence ?? 1;
  const presence = point.presence ?? visibility;
  return clamp(Math.min(visibility, presence), 0, 1);
}

export function usableLandmark(point: RawLandmark | undefined, minimumConfidence: number): boolean {
  return Boolean(point && Number.isFinite(point.x) && Number.isFinite(point.y) && landmarkConfidence(point) >= minimumConfidence);
}

export function poseTrackingState(
  pose: NormalizedPose | null,
  minimumConfidence: number,
): "stable" | "degraded" | "searching" {
  if (!pose) return "searching";
  if (pose.confidence >= minimumConfidence && pose.coverage >= 0.72) return "stable";
  if (pose.confidence >= minimumConfidence * 0.72 && pose.coverage >= 0.42) return "degraded";
  return "searching";
}
