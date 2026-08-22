import type { AppSettings } from "./types";

export const STORAGE_KEY = "human-tetris.settings.v1";

export const DEFAULT_SETTINGS: AppSettings = {
  timeLimitSeconds: 8,
  difficulty: "standard",
  tolerance: 1,
  mirror: true,
  sensitivity: 0.72,
  volume: 0.42,
  audioEnabled: true,
  reducedMotion: false,
  smoothing: 0.68,
  minimumConfidence: 0.42,
  resolution: "balanced",
  showDiagnostics: false,
};

export const GAME_CONFIG = {
  totalRounds: 5,
  preparationMs: 3_200,
  confirmationMs: 620,
  feedbackMs: 1_350,
  minimumCoverage: 0.58,
  baseThreshold: 66,
  inferenceFps: 30,
  replayFps: 30,
} as const;

export const CAMERA_CONFIG = {
  balanced: {
    width: 640,
    height: 480,
    frameRate: 30,
  },
  performance: {
    width: 480,
    height: 360,
    frameRate: 24,
  },
} as const;

export const COPY = {
  scoreGroups: {
    shoulders: "Hombros",
    elbows: "Codos",
    hips: "Caderas",
    knees: "Rodillas",
    ankles: "Tobillos",
  },
  scoreIssues: {
    shoulders: "Abre o nivela un poco los hombros.",
    elbows: "Ajusta el ángulo de los codos.",
    hips: "Centra la cadera dentro de la silueta.",
    knees: "Flexiona o separa las rodillas según la guía.",
    ankles: "Lleva los tobillos hacia las marcas inferiores.",
  },
} as const;
