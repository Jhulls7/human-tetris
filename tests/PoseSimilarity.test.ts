import { describe, expect, it } from "vitest";
import { comparePoseToTemplate } from "../src/domain/PoseSimilarity";
import { getTemplateById } from "../src/domain/PoseTemplate";
import type { NormalizedPose, PoseKey } from "../src/core/types";
import { POSE_KEYS } from "../src/core/types";
import { normalizedFromTemplate } from "./pose-fixtures";

function mirroredFromTemplate(template: ReturnType<typeof getTemplateById>): NormalizedPose {
  const swaps: Partial<Record<PoseKey, PoseKey>> = {
    leftShoulder: "rightShoulder", rightShoulder: "leftShoulder",
    leftElbow: "rightElbow", rightElbow: "leftElbow",
    leftWrist: "rightWrist", rightWrist: "leftWrist",
    leftHip: "rightHip", rightHip: "leftHip",
    leftKnee: "rightKnee", rightKnee: "leftKnee",
    leftAnkle: "rightAnkle", rightAnkle: "leftAnkle",
    leftHeel: "rightHeel", rightHeel: "leftHeel",
    leftFootIndex: "rightFootIndex", rightFootIndex: "leftFootIndex",
  };
  const base = normalizedFromTemplate(template);
  const points = Object.fromEntries(POSE_KEYS.map((key) => {
    const source = base.points[swaps[key] ?? key];
    return [key, source ? { ...source, x: -source.x } : undefined];
  }).filter((entry): entry is [PoseKey, NonNullable<typeof entry[1]>] => Boolean(entry[1]))) as NormalizedPose["points"];
  return { ...base, points };
}

describe("PoseSimilarity", () => {
  it("da una puntuación alta a una pose coincidente", () => {
    const template = getTemplateById("diamond");
    const result = comparePoseToTemplate(normalizedFromTemplate(template), template);
    expect(result).not.toBeNull();
    expect(result?.score).toBeGreaterThan(96);
    expect(result?.breakdown.knees.score).toBeGreaterThan(95);
  });

  it("acepta una pose reflejada y la identifica", () => {
    const template = getTemplateById("zigzag");
    const result = comparePoseToTemplate(mirroredFromTemplate(template), template);
    expect(result).not.toBeNull();
    expect(result?.score).toBeGreaterThan(94);
    expect(result?.orientation).toBe("mirrored");
  });

  it("degrada solo la cobertura de una articulación ocluida", () => {
    const template = getTemplateById("frame");
    const pose = normalizedFromTemplate(template);
    delete pose.points.leftAnkle;
    delete pose.points.leftHeel;
    delete pose.points.leftFootIndex;
    const result = comparePoseToTemplate(pose, template);
    expect(result).not.toBeNull();
    expect(result?.coverage).toBeLessThan(1);
    expect(result?.score).toBeGreaterThan(65);
  });
});
