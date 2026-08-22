import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../src/core/config";
import { getDifficultyForRound } from "../src/domain/DifficultyCurve";

describe("DifficultyCurve", () => {
  it("reduce el tiempo y la tolerancia conforme avanzan las rondas", () => {
    const first = getDifficultyForRound(0, DEFAULT_SETTINGS);
    const last = getDifficultyForRound(4, DEFAULT_SETTINGS);
    expect(last.timeLimitMs).toBeLessThan(first.timeLimitMs);
    expect(last.toleranceMultiplier).toBeLessThan(first.toleranceMultiplier);
    expect(last.threshold).toBeGreaterThan(first.threshold);
  });
});
