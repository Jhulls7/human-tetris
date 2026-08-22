import { GAME_CONFIG } from "../core/config";
import type { AppSettings, DifficultySnapshot } from "../core/types";
import { clamp } from "../utils/math";

export function getDifficultyForRound(roundIndex: number, settings: AppSettings): DifficultySnapshot {
  const ramp = clamp(roundIndex / 4, 0, 1);
  const difficultyFactor = settings.difficulty === "calm" ? -0.16 : settings.difficulty === "expert" ? 0.18 : 0;
  const timeFactor = clamp(1 - ramp * 0.18 - difficultyFactor * 0.7, 0.55, 1.18);
  const threshold = clamp(GAME_CONFIG.baseThreshold + ramp * 7 + difficultyFactor * 10, 54, 84);
  return {
    round: roundIndex + 1,
    timeLimitMs: settings.timeLimitSeconds * 1000 * timeFactor,
    threshold,
    toleranceMultiplier: clamp(settings.tolerance * (1 - ramp * 0.12 - difficultyFactor * 0.35), 0.58, 1.65),
  };
}
