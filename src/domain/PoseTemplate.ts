import type { PoseKey, PoseTemplate as PoseTemplateType, TemplatePoint } from "../core/types";

const basePose: Record<PoseKey, TemplatePoint> = {
  nose: { x: 0, y: -2.28 },
  leftShoulder: { x: -0.68, y: -1.22 },
  rightShoulder: { x: 0.68, y: -1.22 },
  leftElbow: { x: -1.12, y: -0.48 },
  rightElbow: { x: 1.12, y: -0.48 },
  leftWrist: { x: -1.62, y: 0.12 },
  rightWrist: { x: 1.62, y: 0.12 },
  leftHip: { x: -0.44, y: 0 },
  rightHip: { x: 0.44, y: 0 },
  leftKnee: { x: -0.62, y: 0.94 },
  rightKnee: { x: 0.62, y: 0.94 },
  leftAnkle: { x: -0.68, y: 1.98 },
  rightAnkle: { x: 0.68, y: 1.98 },
  leftHeel: { x: -0.68, y: 2.08 },
  rightHeel: { x: 0.68, y: 2.08 },
  leftFootIndex: { x: -0.76, y: 2.1 },
  rightFootIndex: { x: 0.76, y: 2.1 },
};

function poseWith(overrides: Partial<Record<PoseKey, TemplatePoint>>): Partial<Record<PoseKey, TemplatePoint>> {
  return { ...basePose, ...overrides };
}

export const POSE_TEMPLATES: readonly PoseTemplateType[] = [
  {
    id: "frame",
    name: "Marco abierto",
    shortName: "Marco",
    shape: "frame",
    difficulty: 1,
    tolerance: 0.46,
    points: poseWith({
      leftElbow: { x: -1.35, y: -1.2 },
      rightElbow: { x: 1.35, y: -1.2 },
      leftWrist: { x: -1.95, y: -1.18 },
      rightWrist: { x: 1.95, y: -1.18 },
      leftKnee: { x: -0.72, y: 0.92 },
      rightKnee: { x: 0.72, y: 0.92 },
    }),
  },
  {
    id: "star",
    name: "Estrella solar",
    shortName: "Estrella",
    shape: "star",
    difficulty: 2,
    tolerance: 0.42,
    points: poseWith({
      leftElbow: { x: -1.2, y: -1.55 },
      rightElbow: { x: 1.2, y: -1.55 },
      leftWrist: { x: -1.65, y: -2.05 },
      rightWrist: { x: 1.65, y: -2.05 },
      leftKnee: { x: -1.0, y: 1.05 },
      rightKnee: { x: 1.0, y: 1.05 },
      leftAnkle: { x: -1.18, y: 2.05 },
      rightAnkle: { x: 1.18, y: 2.05 },
      leftHeel: { x: -1.18, y: 2.15 },
      rightHeel: { x: 1.18, y: 2.15 },
      leftFootIndex: { x: -1.3, y: 2.12 },
      rightFootIndex: { x: 1.3, y: 2.12 },
    }),
  },
  {
    id: "diamond",
    name: "Diamante",
    shortName: "Diamante",
    shape: "diamond",
    difficulty: 3,
    tolerance: 0.39,
    points: poseWith({
      leftElbow: { x: -1.32, y: -0.12 },
      rightElbow: { x: 1.32, y: -0.12 },
      leftWrist: { x: -1.56, y: -0.98 },
      rightWrist: { x: 1.56, y: -0.98 },
      leftKnee: { x: -0.88, y: 0.92 },
      rightKnee: { x: 0.88, y: 0.92 },
      leftAnkle: { x: -0.42, y: 2.02 },
      rightAnkle: { x: 0.42, y: 2.02 },
      leftHeel: { x: -0.42, y: 2.12 },
      rightHeel: { x: 0.42, y: 2.12 },
      leftFootIndex: { x: -0.5, y: 2.12 },
      rightFootIndex: { x: 0.5, y: 2.12 },
    }),
  },
  {
    id: "zigzag",
    name: "Rayo cruzado",
    shortName: "Rayo",
    shape: "zigzag",
    difficulty: 4,
    tolerance: 0.37,
    points: poseWith({
      leftElbow: { x: -1.28, y: -0.52 },
      rightElbow: { x: 0.35, y: -1.55 },
      leftWrist: { x: -1.82, y: 0.02 },
      rightWrist: { x: 0.2, y: -2.12 },
      leftKnee: { x: -0.92, y: 1.05 },
      rightKnee: { x: 0.2, y: 0.75 },
      leftAnkle: { x: -1.02, y: 2.05 },
      rightAnkle: { x: 0.92, y: 1.82 },
      leftHeel: { x: -1.02, y: 2.15 },
      rightHeel: { x: 0.92, y: 1.92 },
      leftFootIndex: { x: -1.14, y: 2.13 },
      rightFootIndex: { x: 1.02, y: 1.92 },
    }),
  },
  {
    id: "arch",
    name: "Arco lunar",
    shortName: "Arco",
    shape: "arch",
    difficulty: 5,
    tolerance: 0.34,
    points: poseWith({
      leftElbow: { x: -0.96, y: -1.7 },
      rightElbow: { x: 0.96, y: -1.7 },
      leftWrist: { x: -0.36, y: -2.25 },
      rightWrist: { x: 0.36, y: -2.25 },
      leftKnee: { x: -0.48, y: 0.95 },
      rightKnee: { x: 0.48, y: 0.95 },
      leftAnkle: { x: -0.28, y: 2.08 },
      rightAnkle: { x: 0.28, y: 2.08 },
      leftHeel: { x: -0.28, y: 2.18 },
      rightHeel: { x: 0.28, y: 2.18 },
      leftFootIndex: { x: -0.36, y: 2.18 },
      rightFootIndex: { x: 0.36, y: 2.18 },
    }),
  },
];

export function getPoseTemplate(index: number): PoseTemplateType {
  return POSE_TEMPLATES[((index % POSE_TEMPLATES.length) + POSE_TEMPLATES.length) % POSE_TEMPLATES.length];
}

export function getTemplateById(id: string): PoseTemplateType {
  return POSE_TEMPLATES.find((template) => template.id === id) ?? POSE_TEMPLATES[0];
}
