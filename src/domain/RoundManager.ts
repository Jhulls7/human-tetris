import { GAME_CONFIG } from "../core/config";
import type {
  AppSettings,
  FeedbackKind,
  PoseSimilarityResult,
  RoundPhase,
  RoundSnapshot,
} from "../core/types";
import { clamp } from "../utils/math";
import { getDifficultyForRound } from "./DifficultyCurve";
import { getPoseTemplate } from "./PoseTemplate";

export type RoundEvent =
  | { type: "phase-change"; snapshot: RoundSnapshot }
  | { type: "success"; snapshot: RoundSnapshot }
  | { type: "failure"; snapshot: RoundSnapshot }
  | { type: "next-round"; snapshot: RoundSnapshot }
  | { type: "results"; snapshot: RoundSnapshot };

export class RoundManager {
  private readonly settings: AppSettings;
  private readonly totalRounds: number;
  private phase: RoundPhase = "idle";
  private roundIndex = 0;
  private timeRemainingMs = 0;
  private preparationRemainingMs = 0;
  private feedbackRemainingMs = 0;
  private score = 0;
  private bestScore = 0;
  private totalScore = 0;
  private combo = 0;
  private bestCombo = 0;
  private feedback: FeedbackKind = null;
  private isPractice = false;
  private highMatchMs = 0;
  private lastSimilarity: PoseSimilarityResult | null = null;
  private paused = false;

  public constructor(settings: AppSettings, totalRounds = GAME_CONFIG.totalRounds) {
    this.settings = settings;
    this.totalRounds = totalRounds;
  }

  public startSession(isPractice = false): RoundSnapshot {
    this.roundIndex = 0;
    this.score = 0;
    this.bestScore = 0;
    this.totalScore = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.isPractice = isPractice;
    this.paused = false;
    this.feedback = null;
    this.lastSimilarity = null;
    this.beginPreparation();
    return this.snapshot();
  }

  public update(deltaMs: number, similarity: PoseSimilarityResult | null): RoundEvent | null {
    if (this.paused || this.phase === "idle" || this.phase === "results") return null;
    const delta = clamp(deltaMs, 0, 100);
    if (this.phase === "prepare") return this.updatePreparation(delta);
    if (this.phase === "validate") return this.updateValidation(delta, similarity);
    return this.updateFeedback(delta);
  }

  public pause(): void {
    this.paused = true;
  }

  public resume(): void {
    this.paused = false;
  }

  public snapshot(): RoundSnapshot {
    return {
      phase: this.phase,
      roundIndex: this.roundIndex,
      totalRounds: this.totalRounds,
      template: getPoseTemplate(this.roundIndex),
      difficulty: getDifficultyForRound(this.roundIndex, this.settings),
      timeRemainingMs: this.isPractice ? Number.POSITIVE_INFINITY : Math.max(0, this.timeRemainingMs),
      preparationRemainingMs: Math.max(0, this.preparationRemainingMs),
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      totalScore: Math.round(this.totalScore),
      combo: this.combo,
      bestCombo: this.bestCombo,
      feedback: this.feedback,
      isPractice: this.isPractice,
      lastSimilarity: this.lastSimilarity,
    };
  }

  private beginPreparation(): void {
    this.phase = "prepare";
    this.preparationRemainingMs = GAME_CONFIG.preparationMs;
    this.timeRemainingMs = getDifficultyForRound(this.roundIndex, this.settings).timeLimitMs;
    this.feedbackRemainingMs = 0;
    this.highMatchMs = 0;
    this.score = 0;
    this.bestScore = 0;
    this.feedback = null;
    this.lastSimilarity = null;
  }

  private updatePreparation(deltaMs: number): RoundEvent | null {
    this.preparationRemainingMs = Math.max(0, this.preparationRemainingMs - deltaMs);
    if (this.preparationRemainingMs > 0) return null;
    this.phase = "validate";
    return { type: "phase-change", snapshot: this.snapshot() };
  }

  private updateValidation(deltaMs: number, similarity: PoseSimilarityResult | null): RoundEvent | null {
    if (!this.isPractice) this.timeRemainingMs = Math.max(0, this.timeRemainingMs - deltaMs);
    this.lastSimilarity = similarity;
    if (similarity) {
      this.score = similarity.score;
      this.bestScore = Math.max(this.bestScore, similarity.score);
      if (similarity.score >= getDifficultyForRound(this.roundIndex, this.settings).threshold) {
        this.highMatchMs += deltaMs;
      } else {
        this.highMatchMs = Math.max(0, this.highMatchMs - deltaMs * 1.8);
      }
      if (this.highMatchMs >= GAME_CONFIG.confirmationMs) return this.enterFeedback("success");
    } else {
      this.highMatchMs = Math.max(0, this.highMatchMs - deltaMs * 1.4);
    }
    if (!this.isPractice && this.timeRemainingMs <= 0) return this.enterFeedback("failure");
    return null;
  }

  private enterFeedback(kind: "success" | "failure"): RoundEvent {
    this.phase = "feedback";
    this.feedback = kind;
    this.feedbackRemainingMs = GAME_CONFIG.feedbackMs;
    if (kind === "success") {
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.totalScore += this.bestScore * (1 + Math.max(0, this.combo - 1) * 0.08);
    } else {
      this.combo = 0;
    }
    return { type: kind, snapshot: this.snapshot() };
  }

  private updateFeedback(deltaMs: number): RoundEvent | null {
    this.feedbackRemainingMs = Math.max(0, this.feedbackRemainingMs - deltaMs);
    if (this.feedbackRemainingMs > 0) return null;
    if (this.roundIndex >= this.totalRounds - 1) {
      this.phase = "results";
      this.feedback = null;
      return { type: "results", snapshot: this.snapshot() };
    }
    this.roundIndex += 1;
    this.beginPreparation();
    return { type: "next-round", snapshot: this.snapshot() };
  }
}
