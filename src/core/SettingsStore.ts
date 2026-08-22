import { DEFAULT_SETTINGS, STORAGE_KEY } from "./config";
import type { AppSettings } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function readSettings(value: unknown): AppSettings {
  if (!isRecord(value)) return DEFAULT_SETTINGS;
  return {
    timeLimitSeconds: clampNumber(value.timeLimitSeconds, DEFAULT_SETTINGS.timeLimitSeconds, 4, 20),
    difficulty: value.difficulty === "calm" || value.difficulty === "expert" ? value.difficulty : "standard",
    tolerance: clampNumber(value.tolerance, DEFAULT_SETTINGS.tolerance, 0.65, 1.5),
    mirror: typeof value.mirror === "boolean" ? value.mirror : DEFAULT_SETTINGS.mirror,
    sensitivity: clampNumber(value.sensitivity, DEFAULT_SETTINGS.sensitivity, 0.35, 1),
    volume: clampNumber(value.volume, DEFAULT_SETTINGS.volume, 0, 1),
    audioEnabled: typeof value.audioEnabled === "boolean" ? value.audioEnabled : DEFAULT_SETTINGS.audioEnabled,
    reducedMotion: typeof value.reducedMotion === "boolean" ? value.reducedMotion : DEFAULT_SETTINGS.reducedMotion,
    smoothing: clampNumber(value.smoothing, DEFAULT_SETTINGS.smoothing, 0.25, 0.9),
    minimumConfidence: clampNumber(value.minimumConfidence, DEFAULT_SETTINGS.minimumConfidence, 0.25, 0.8),
    resolution: value.resolution === "performance" ? "performance" : "balanced",
    showDiagnostics: typeof value.showDiagnostics === "boolean" ? value.showDiagnostics : DEFAULT_SETTINGS.showDiagnostics,
  };
}

export class SettingsStore {
  private current: AppSettings;

  public constructor() {
    this.current = this.load();
  }

  public get(): AppSettings {
    return this.current;
  }

  public update(patch: Partial<AppSettings>): AppSettings {
    this.current = readSettings({ ...this.current, ...patch });
    this.persist();
    return this.current;
  }

  public reset(): AppSettings {
    this.current = DEFAULT_SETTINGS;
    this.persist();
    return this.current;
  }

  private load(): AppSettings {
    if (typeof window === "undefined") return DEFAULT_SETTINGS;
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      return stored ? readSettings(JSON.parse(stored) as unknown) : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  private persist(): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.current));
    } catch {
      // Storage can be disabled in private browsing; gameplay still works.
    }
  }
}
