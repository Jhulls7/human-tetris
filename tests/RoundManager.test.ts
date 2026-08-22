import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, GAME_CONFIG } from "../src/core/config";
import { RoundManager } from "../src/domain/RoundManager";
import type { PoseSimilarityResult, ScoreBreakdown } from "../src/core/types";

const perfectBreakdown: ScoreBreakdown = {
  shoulders: { score: 100, error: 0, coverage: 1, label: "Hombros" },
  elbows: { score: 100, error: 0, coverage: 1, label: "Codos" },
  hips: { score: 100, error: 0, coverage: 1, label: "Caderas" },
  knees: { score: 100, error: 0, coverage: 1, label: "Rodillas" },
  ankles: { score: 100, error: 0, coverage: 1, label: "Tobillos" },
};

const perfectSimilarity: PoseSimilarityResult = {
  score: 98,
  rawScore: 98,
  confidence: 1,
  coverage: 1,
  orientation: "direct",
  jointScore: 1,
  proportionScore: 1,
  orientationScore: 1,
  breakdown: perfectBreakdown,
  mainIssue: "",
};

function advance(manager: RoundManager, totalMs: number, similarity: PoseSimilarityResult | null): ReturnType<RoundManager["update"]> {
  let event: ReturnType<RoundManager["update"]> = null;
  let remaining = totalMs;
  while (remaining > 0) {
    const step = Math.min(50, remaining);
    const next = manager.update(step, similarity);
    if (next) event = next;
    remaining -= step;
  }
  return event;
}

describe("RoundManager", () => {
  it("pasa de preparación a validación y confirma una pose sostenida", () => {
    const manager = new RoundManager(DEFAULT_SETTINGS, 1);
    const start = manager.startSession();
    expect(start.phase).toBe("prepare");
    const phaseChange = advance(manager, GAME_CONFIG.preparationMs + 1, null);
    expect(phaseChange?.type).toBe("phase-change");
    const success = advance(manager, GAME_CONFIG.confirmationMs + 10, perfectSimilarity);
    expect(success?.type).toBe("success");
    expect(manager.snapshot().combo).toBe(1);
  });

  it("finaliza una ronda con fallo cuando se agota el tiempo", () => {
    const manager = new RoundManager({ ...DEFAULT_SETTINGS, timeLimitSeconds: 4 }, 1);
    manager.startSession();
    advance(manager, GAME_CONFIG.preparationMs + 1, null);
    const failure = advance(manager, 4_100, null);
    expect(failure?.type).toBe("failure");
    expect(manager.snapshot().combo).toBe(0);
  });
});
