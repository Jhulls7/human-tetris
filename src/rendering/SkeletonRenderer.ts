import type { NormalizedPose, PoseKey, PosePoint, PoseSimilarityResult, ScoreGroup } from "../core/types";
import { clamp } from "../utils/math";
import { mapPoint, scoreColor, type StageTransform } from "./ShapeRenderer";

const BONES: readonly [PoseKey, PoseKey, ScoreGroup][] = [
  ["leftShoulder", "rightShoulder", "shoulders"],
  ["leftShoulder", "leftElbow", "elbows"],
  ["leftElbow", "leftWrist", "elbows"],
  ["rightShoulder", "rightElbow", "elbows"],
  ["rightElbow", "rightWrist", "elbows"],
  ["leftShoulder", "leftHip", "hips"],
  ["rightShoulder", "rightHip", "hips"],
  ["leftHip", "rightHip", "hips"],
  ["leftHip", "leftKnee", "knees"],
  ["leftKnee", "leftAnkle", "ankles"],
  ["rightHip", "rightKnee", "knees"],
  ["rightKnee", "rightAnkle", "ankles"],
];

function drawLine(
  context: CanvasRenderingContext2D,
  first: PosePoint | undefined,
  second: PosePoint | undefined,
  color: string,
  alpha: number,
  width: number,
): void {
  if (!first || !second) return;
  context.save();
  context.globalAlpha = alpha;
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(first.x, first.y);
  context.lineTo(second.x, second.y);
  context.stroke();
  context.restore();
}

export class SkeletonRenderer {
  public draw(
    context: CanvasRenderingContext2D,
    pose: NormalizedPose | null,
    transform: StageTransform,
    similarity: PoseSimilarityResult | null,
    reducedMotion: boolean,
  ): void {
    if (!pose) return;
    const points: Partial<Record<PoseKey, PosePoint>> = {};
    for (const [key, point] of Object.entries(pose.points) as [PoseKey, PosePoint | undefined][]) {
      if (point) points[key] = mapPoint(point, transform);
    }
    const lineWidth = Math.max(3, transform.scale * 0.058);
    for (const [firstKey, secondKey, group] of BONES) {
      const groupScore = similarity?.breakdown[group].score ?? 45;
      const color = scoreColor(groupScore);
      drawLine(context, points[firstKey], points[secondKey], color, 0.88, lineWidth);
    }
    for (const [key, point] of Object.entries(points) as [PoseKey, PosePoint | undefined][]) {
      if (!point) continue;
      const group = this.groupForKey(key);
      const score = similarity?.breakdown[group].score ?? 45;
      context.save();
      context.globalAlpha = 0.68 + clamp(point.confidence, 0, 1) * 0.28;
      context.fillStyle = scoreColor(score);
      context.shadowColor = scoreColor(score);
      context.shadowBlur = reducedMotion ? 0 : transform.scale * 0.08;
      context.beginPath();
      context.arc(point.x, point.y, Math.max(3.5, transform.scale * 0.07), 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  private groupForKey(key: PoseKey): ScoreGroup {
    if (key.includes("Shoulder")) return "shoulders";
    if (key.includes("Elbow") || key.includes("Wrist")) return "elbows";
    if (key.includes("Hip")) return "hips";
    if (key.includes("Knee")) return "knees";
    return "ankles";
  }
}
