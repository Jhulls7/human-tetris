import type { NormalizedPose, PoseKey, RawLandmark } from "../src/core/types";
import { POSE_KEYS } from "../src/core/types";
import type { PoseTemplate } from "../src/core/types";

export function rawFromTemplate(template: PoseTemplate, scale = 0.14, offsetX = 0.5, offsetY = 0.56): RawLandmark[] {
  const raw: RawLandmark[] = Array.from({ length: 33 }, () => ({ x: offsetX, y: offsetY, z: 0, visibility: 0 }));
  const indexByKey: Record<PoseKey, number> = {
    nose: 0,
    leftShoulder: 11,
    rightShoulder: 12,
    leftElbow: 13,
    rightElbow: 14,
    leftWrist: 15,
    rightWrist: 16,
    leftHip: 23,
    rightHip: 24,
    leftKnee: 25,
    rightKnee: 26,
    leftAnkle: 27,
    rightAnkle: 28,
    leftHeel: 29,
    rightHeel: 30,
    leftFootIndex: 31,
    rightFootIndex: 32,
  };
  for (const key of POSE_KEYS) {
    const point = template.points[key];
    if (!point) continue;
    raw[indexByKey[key]] = { x: offsetX + point.x * scale, y: offsetY + point.y * scale, z: 0, visibility: 1, presence: 1 };
  }
  return raw;
}

export function normalizedFromTemplate(template: PoseTemplate): NormalizedPose {
  const points = Object.fromEntries(
    Object.entries(template.points).map(([key, point]) => [key, { x: point.x, y: point.y, z: 0, confidence: 1 }]),
  ) as NormalizedPose["points"];
  return {
    points,
    confidence: 1,
    coverage: 1,
    timestamp: 1,
    source: "replay",
    mirrored: false,
    torsoScale: 1,
    hipCenter: { x: 0, y: 0 },
  };
}
