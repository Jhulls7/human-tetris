import type { NormalizedPose, PoseKey, PoseMap, PosePoint, PoseSource, ShapeId } from "../core/types";
import { POSE_KEYS } from "../core/types";
import { getTemplateById } from "../domain/PoseTemplate";
import { clamp } from "../utils/math";

function pointFromTemplate(key: PoseKey, x: number, y: number, confidence: number): PosePoint {
  const jitter = key === "nose" ? 0.006 : 0.012;
  return {
    x: x + Math.sin(y * 2.7 + key.length) * jitter,
    y: y + Math.cos(x * 2.1 + key.length) * jitter,
    z: 0,
    confidence,
  };
}

export function createFixturePose(
  templateId: ShapeId,
  timestamp: number,
  source: PoseSource = "replay",
  intensity = 0.12,
): NormalizedPose {
  const template = getTemplateById(templateId);
  const phase = timestamp / 1000;
  const points: PoseMap = {};
  let confidenceTotal = 0;

  for (const key of POSE_KEYS) {
    const target = template.points[key];
    if (!target) continue;
    const wave = Math.sin(phase * 1.35 + key.length * 0.63) * intensity;
    const confidence = clamp(0.96 - Math.abs(wave) * 0.12, 0.72, 0.99);
    const point = pointFromTemplate(key, target.x + wave * 0.12, target.y + wave * 0.08, confidence);
    points[key] = point;
    confidenceTotal += confidence;
  }

  return {
    points,
    confidence: confidenceTotal / POSE_KEYS.length,
    coverage: 1,
    timestamp,
    source,
    mirrored: false,
    torsoScale: 1,
    hipCenter: { x: 0, y: 0 },
  };
}

export function createMockPose(timestamp: number): NormalizedPose {
  const phase = timestamp / 1000;
  const template = getTemplateById("frame");
  const points: PoseMap = {};
  for (const key of POSE_KEYS) {
    const target = template.points[key];
    if (!target) continue;
    points[key] = pointFromTemplate(
      key,
      target.x + Math.sin(phase * 0.9 + key.length) * 0.12,
      target.y + Math.cos(phase * 0.8 + key.length) * 0.07,
      0.93,
    );
  }
  return {
    points,
    confidence: 0.93,
    coverage: 1,
    timestamp,
    source: "mock",
    mirrored: false,
    torsoScale: 1,
    hipCenter: { x: 0, y: 0 },
  };
}
