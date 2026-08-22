import { COPY } from "../core/config";
import { POSE_KEYS, SCORE_GROUPS } from "../core/types";
import type {
  NormalizedPose,
  PoseKey,
  PoseMap,
  PoseSimilarityResult,
  PoseTemplate,
  ScoreBreakdown,
  ScoreGroup,
  TemplatePoint,
} from "../core/types";
import { angleDifference, angleOf, average, clamp, distance } from "../utils/math";

const GROUP_KEYS: Record<ScoreGroup, readonly PoseKey[]> = {
  shoulders: ["leftShoulder", "rightShoulder"],
  elbows: ["leftElbow", "rightElbow"],
  hips: ["leftHip", "rightHip"],
  knees: ["leftKnee", "rightKnee"],
  ankles: ["leftAnkle", "rightAnkle"],
};

const MIRROR_KEYS: Partial<Record<PoseKey, PoseKey>> = {
  leftShoulder: "rightShoulder",
  rightShoulder: "leftShoulder",
  leftElbow: "rightElbow",
  rightElbow: "leftElbow",
  leftWrist: "rightWrist",
  rightWrist: "leftWrist",
  leftHip: "rightHip",
  rightHip: "leftHip",
  leftKnee: "rightKnee",
  rightKnee: "leftKnee",
  leftAnkle: "rightAnkle",
  rightAnkle: "leftAnkle",
  leftHeel: "rightHeel",
  rightHeel: "leftHeel",
  leftFootIndex: "rightFootIndex",
  rightFootIndex: "leftFootIndex",
};

const PROPORTION_SEGMENTS: readonly [PoseKey, PoseKey][] = [
  ["leftShoulder", "rightShoulder"],
  ["leftShoulder", "leftElbow"],
  ["leftElbow", "leftWrist"],
  ["rightShoulder", "rightElbow"],
  ["rightElbow", "rightWrist"],
  ["leftHip", "leftKnee"],
  ["leftKnee", "leftAnkle"],
  ["rightHip", "rightKnee"],
  ["rightKnee", "rightAnkle"],
];

const ORIENTATION_SEGMENTS: readonly [PoseKey, PoseKey][] = [
  ["leftShoulder", "leftElbow"],
  ["leftElbow", "leftWrist"],
  ["rightShoulder", "rightElbow"],
  ["rightElbow", "rightWrist"],
  ["leftHip", "leftKnee"],
  ["rightHip", "rightKnee"],
];

function mirroredPose(pose: NormalizedPose): NormalizedPose {
  const points: PoseMap = {};
  for (const key of POSE_KEYS) {
    const sourceKey = MIRROR_KEYS[key] ?? key;
    const source = pose.points[sourceKey];
    if (!source) continue;
    points[key] = { ...source, x: -source.x };
  }
  return { ...pose, points, mirrored: !pose.mirrored };
}

function targetPoint(template: PoseTemplate, key: PoseKey): TemplatePoint | undefined {
  return template.points[key];
}

function scoreGroup(
  pose: NormalizedPose,
  template: PoseTemplate,
  group: ScoreGroup,
  tolerance: number,
): { score: number; error: number; coverage: number } {
  const values: number[] = [];
  let visible = 0;
  for (const key of GROUP_KEYS[group]) {
    const target = targetPoint(template, key);
    const current = pose.points[key];
    if (!target || !current || current.confidence < 0.2) continue;
    const error = distance(current, target);
    values.push(Math.exp(-error / Math.max(0.08, tolerance * 0.72)));
    visible += 1;
  }
  const coverage = visible / GROUP_KEYS[group].length;
  return { score: average(values, 0), error: values.length ? 1 - average(values) : 1, coverage };
}

function segmentLength(pose: NormalizedPose, segment: [PoseKey, PoseKey]): number | null {
  const first = pose.points[segment[0]];
  const second = pose.points[segment[1]];
  return first && second ? distance(first, second) : null;
}

function templateSegmentLength(template: PoseTemplate, segment: [PoseKey, PoseKey]): number | null {
  const first = template.points[segment[0]];
  const second = template.points[segment[1]];
  return first && second ? distance(first, second) : null;
}

function proportionScore(pose: NormalizedPose, template: PoseTemplate): number {
  const values: number[] = [];
  for (const segment of PROPORTION_SEGMENTS) {
    const actual = segmentLength(pose, segment);
    const expected = templateSegmentLength(template, segment);
    if (!actual || !expected) continue;
    values.push(Math.exp(-Math.abs(actual - expected) / Math.max(0.12, expected * 0.62)));
  }
  return average(values, 0);
}

function orientationScore(pose: NormalizedPose, template: PoseTemplate): number {
  const values: number[] = [];
  for (const segment of ORIENTATION_SEGMENTS) {
    const first = pose.points[segment[0]];
    const second = pose.points[segment[1]];
    const expectedFirst = template.points[segment[0]];
    const expectedSecond = template.points[segment[1]];
    if (!first || !second || !expectedFirst || !expectedSecond) continue;
    const actualAngle = angleOf(first, second);
    const expectedAngle = angleOf(expectedFirst, expectedSecond);
    values.push(1 - clamp(angleDifference(actualAngle, expectedAngle) / Math.PI, 0, 1));
  }
  return average(values, 0);
}

function buildResult(
  pose: NormalizedPose,
  template: PoseTemplate,
  orientation: "direct" | "mirrored",
  toleranceMultiplier: number,
): PoseSimilarityResult {
  const tolerance = template.tolerance * toleranceMultiplier;
  const rawGroups = SCORE_GROUPS.map((group) => [group, scoreGroup(pose, template, group, tolerance)] as const);
  const breakdown = Object.fromEntries(
    rawGroups.map(([group, result]) => [group, {
      score: Math.round(result.score * 100),
      error: Math.round(result.error * 100),
      coverage: result.coverage,
      label: COPY.scoreGroups[group],
    }]),
  ) as ScoreBreakdown;
  const visibleGroups = rawGroups.filter(([, result]) => result.coverage > 0);
  const jointScore = average(visibleGroups.map(([, result]) => result.score), 0);
  const proportion = proportionScore(pose, template);
  const orientationValue = orientationScore(pose, template);
  const coverage = average(rawGroups.map(([, result]) => result.coverage), 0);
  const rawScore = (jointScore * 0.7 + proportion * 0.17 + orientationValue * 0.13) * 100;
  const coverageFactor = 0.78 + coverage * 0.22;
  const score = clamp(rawScore * coverageFactor, 0, 100);
  const confidence = clamp(pose.confidence * (0.7 + coverage * 0.3), 0, 1);
  const weakest = [...rawGroups].sort(([, a], [, b]) => a.score - b.score)[0]?.[0] ?? "shoulders";
  return {
    score,
    rawScore,
    confidence,
    coverage,
    orientation,
    jointScore,
    proportionScore: proportion,
    orientationScore: orientationValue,
    breakdown,
    mainIssue: COPY.scoreIssues[weakest],
  };
}

export function comparePoseToTemplate(
  pose: NormalizedPose | null,
  template: PoseTemplate,
  toleranceMultiplier = 1,
): PoseSimilarityResult | null {
  if (!pose || pose.confidence < 0.08) return null;
  const direct = buildResult(pose, template, "direct", toleranceMultiplier);
  const mirrored = buildResult(mirroredPose(pose), template, "mirrored", toleranceMultiplier);
  return mirrored.score > direct.score ? mirrored : direct;
}
