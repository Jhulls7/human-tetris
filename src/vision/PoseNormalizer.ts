import type { NormalizedPose, PoseKey, PoseMap, RawLandmark } from "../core/types";
import { POSE_KEYS } from "../core/types";
import { clamp, distance, midpoint } from "../utils/math";
import { landmarkConfidence, usableLandmark } from "./LandmarkConfidence";

const INDEX_TO_KEY: readonly [number, PoseKey][] = [
  [0, "nose"],
  [11, "leftShoulder"],
  [12, "rightShoulder"],
  [13, "leftElbow"],
  [14, "rightElbow"],
  [15, "leftWrist"],
  [16, "rightWrist"],
  [23, "leftHip"],
  [24, "rightHip"],
  [25, "leftKnee"],
  [26, "rightKnee"],
  [27, "leftAnkle"],
  [28, "rightAnkle"],
  [29, "leftHeel"],
  [30, "rightHeel"],
  [31, "leftFootIndex"],
  [32, "rightFootIndex"],
];

function point2d(point: RawLandmark): { x: number; y: number } {
  return { x: point.x, y: point.y };
}

export interface NormalizationOptions {
  readonly timestamp: number;
  readonly source: "camera" | "replay" | "mock";
  readonly mirror: boolean;
  readonly minimumConfidence: number;
}

export class PoseNormalizer {
  public normalize(raw: readonly RawLandmark[], options: NormalizationOptions): NormalizedPose | null {
    const leftShoulder = raw[11];
    const rightShoulder = raw[12];
    const leftHip = raw[23];
    const rightHip = raw[24];
    const anchors = [leftShoulder, rightShoulder, leftHip, rightHip];
    const validAnchors = anchors.filter((point) => usableLandmark(point, options.minimumConfidence));
    if (validAnchors.length < 2) return null;

    const shoulderCenter = leftShoulder && rightShoulder
      ? midpoint(point2d(leftShoulder), point2d(rightShoulder))
      : point2d(validAnchors[0]);
    const hipCenter = leftHip && rightHip
      ? midpoint(point2d(leftHip), point2d(rightHip))
      : shoulderCenter;
    const shoulderSpan = leftShoulder && rightShoulder ? distance(point2d(leftShoulder), point2d(rightShoulder)) : 0;
    const torsoHeight = distance(shoulderCenter, hipCenter);
    // Templates are authored with a 1.36-unit shoulder span and a 1.22-unit torso.
    // Using both ratios makes the score stable when the user moves nearer/farther.
    const torsoScale = Math.max(0.045, shoulderSpan / 1.36, torsoHeight / 1.22);
    const points: PoseMap = {};
    let confidenceTotal = 0;
    let visibleCount = 0;

    for (const [index, key] of INDEX_TO_KEY) {
      const point = raw[index];
      if (!usableLandmark(point, options.minimumConfidence * 0.62)) continue;
      const confidence = landmarkConfidence(point);
      const normalizedX = (point.x - hipCenter.x) / torsoScale;
      const normalizedY = (point.y - hipCenter.y) / torsoScale;
      points[key] = {
        x: options.mirror ? -normalizedX : normalizedX,
        y: normalizedY,
        z: (point.z ?? 0) / torsoScale,
        confidence,
      };
      confidenceTotal += confidence;
      visibleCount += 1;
    }

    const requiredCount = POSE_KEYS.length;
    return {
      points,
      confidence: clamp(confidenceTotal / Math.max(1, visibleCount), 0, 1),
      coverage: visibleCount / requiredCount,
      timestamp: options.timestamp,
      source: options.source,
      mirrored: options.mirror,
      torsoScale,
      hipCenter,
    };
  }
}
