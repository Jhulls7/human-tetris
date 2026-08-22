import type { AppState } from "./types";

const TRANSITIONS: Record<AppState, readonly AppState[]> = {
  loading: ["onboarding", "error"],
  onboarding: ["cameraPermission", "calibration", "error"],
  cameraPermission: ["calibration", "onboarding", "error"],
  calibration: ["ready", "degradedTracking", "onboarding", "error"],
  ready: ["active", "onboarding", "error"],
  active: ["paused", "degradedTracking", "results", "error", "onboarding"],
  paused: ["active", "degradedTracking", "results", "onboarding", "error"],
  degradedTracking: ["active", "paused", "results", "error", "onboarding"],
  results: ["onboarding", "ready", "active"],
  error: ["onboarding", "cameraPermission", "calibration"],
};

export class AppStateMachine {
  private current: AppState = "loading";

  public get state(): AppState {
    return this.current;
  }

  public canTransition(next: AppState): boolean {
    return TRANSITIONS[this.current].includes(next);
  }

  public transition(next: AppState): AppState {
    if (next === this.current) return this.current;
    if (!this.canTransition(next)) {
      throw new Error(`Invalid Human Tetris state transition: ${this.current} → ${next}`);
    }
    this.current = next;
    return this.current;
  }

  public force(next: AppState): AppState {
    this.current = next;
    return this.current;
  }
}
