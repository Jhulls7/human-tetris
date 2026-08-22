import { describe, expect, it } from "vitest";
import { PoseNormalizer } from "../src/vision/PoseNormalizer";
import { getTemplateById } from "../src/domain/PoseTemplate";
import { rawFromTemplate } from "./pose-fixtures";

describe("PoseNormalizer", () => {
  const normalizer = new PoseNormalizer();
  const options = { timestamp: 10, source: "camera" as const, mirror: false, minimumConfidence: 0.4 };

  it("normaliza una pose respecto a caderas y torso", () => {
    const pose = normalizer.normalize(rawFromTemplate(getTemplateById("frame")), options);
    expect(pose).not.toBeNull();
    expect(pose?.coverage).toBeGreaterThan(0.95);
    expect(pose?.points.leftShoulder?.x).toBeCloseTo(-0.68, 1);
    expect(pose?.points.leftHip?.x).toBeCloseTo(-0.44, 1);
  });

  it("mantiene la forma cuando cambia escala y posición de cámara", () => {
    const template = getTemplateById("star");
    const first = normalizer.normalize(rawFromTemplate(template, 0.1, 0.35, 0.44), options);
    const second = normalizer.normalize(rawFromTemplate(template, 0.22, 0.68, 0.62), { ...options, timestamp: 20 });
    expect(first?.points.rightWrist?.x).toBeCloseTo(second?.points.rightWrist?.x ?? 0, 1);
    expect(first?.points.leftAnkle?.y).toBeCloseTo(second?.points.leftAnkle?.y ?? 0, 1);
  });
});
