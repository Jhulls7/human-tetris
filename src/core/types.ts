export const POSE_KEYS = [
  "nose",
  "leftShoulder",
  "rightShoulder",
  "leftElbow",
  "rightElbow",
  "leftWrist",
  "rightWrist",
  "leftHip",
  "rightHip",
  "leftKnee",
  "rightKnee",
  "leftAnkle",
  "rightAnkle",
  "leftHeel",
  "rightHeel",
  "leftFootIndex",
  "rightFootIndex",
] as const;

export type PoseKey = (typeof POSE_KEYS)[number];

export type PoseSource = "camera" | "replay" | "mock";

export type AppState =
  | "loading"
  | "onboarding"
  | "cameraPermission"
  | "calibration"
  | "ready"
  | "active"
  | "paused"
  | "degradedTracking"
  | "results"
  | "error";

export type RoundPhase = "idle" | "prepare" | "validate" | "feedback" | "results";

export type FeedbackKind = "success" | "failure" | "combo" | null;

export type ScoreGroup = "shoulders" | "elbows" | "hips" | "knees" | "ankles";

export const SCORE_GROUPS: readonly ScoreGroup[] = [
  "shoulders",
  "elbows",
  "hips",
  "knees",
  "ankles",
];

export interface RawLandmark {
  readonly x: number;
  readonly y: number;
  readonly z?: number;
  readonly visibility?: number;
  readonly presence?: number;
}

export interface PosePoint {
  x: number;
  y: number;
  z: number;
  confidence: number;
}

export type PoseMap = Partial<Record<PoseKey, PosePoint>>;

export interface NormalizedPose {
  readonly points: PoseMap;
  readonly confidence: number;
  readonly coverage: number;
  readonly timestamp: number;
  readonly source: PoseSource;
  readonly mirrored: boolean;
  readonly torsoScale: number;
  readonly hipCenter: { x: number; y: number };
}

export interface TemplatePoint {
  readonly x: number;
  readonly y: number;
}

export type ShapeKind = "frame" | "star" | "diamond" | "zigzag" | "arch";

export type ShapeId = "frame" | "star" | "diamond" | "zigzag" | "arch";

export interface PoseTemplate {
  readonly id: ShapeId;
  readonly name: string;
  readonly shortName: string;
  readonly shape: ShapeKind;
  readonly difficulty: 1 | 2 | 3 | 4 | 5;
  readonly tolerance: number;
  readonly points: Partial<Record<PoseKey, TemplatePoint>>;
}

export interface DifficultySnapshot {
  readonly round: number;
  readonly timeLimitMs: number;
  readonly threshold: number;
  readonly toleranceMultiplier: number;
}

export interface GroupScore {
  readonly score: number;
  readonly error: number;
  readonly coverage: number;
  readonly label: string;
}

export type ScoreBreakdown = Record<ScoreGroup, GroupScore>;

export interface PoseSimilarityResult {
  readonly score: number;
  readonly rawScore: number;
  readonly confidence: number;
  readonly coverage: number;
  readonly orientation: "direct" | "mirrored";
  readonly jointScore: number;
  readonly proportionScore: number;
  readonly orientationScore: number;
  readonly breakdown: ScoreBreakdown;
  readonly mainIssue: string;
}

export interface AppSettings {
  readonly timeLimitSeconds: number;
  readonly difficulty: "calm" | "standard" | "expert";
  readonly tolerance: number;
  readonly mirror: boolean;
  readonly sensitivity: number;
  readonly volume: number;
  readonly audioEnabled: boolean;
  readonly reducedMotion: boolean;
  readonly smoothing: number;
  readonly minimumConfidence: number;
  readonly resolution: "balanced" | "performance";
  readonly showDiagnostics: boolean;
}

export interface TelemetrySnapshot {
  readonly renderFps: number;
  readonly inferenceFps: number;
  readonly inferenceMs: number;
  readonly confidence: number;
  readonly coverage: number;
  readonly framesProcessed: number;
  readonly framesDropped: number;
  readonly source: PoseSource | "idle";
  readonly trackingState: "stable" | "degraded" | "searching";
}

export interface RoundSnapshot {
  readonly phase: RoundPhase;
  readonly roundIndex: number;
  readonly totalRounds: number;
  readonly template: PoseTemplate;
  readonly difficulty: DifficultySnapshot;
  readonly timeRemainingMs: number;
  readonly preparationRemainingMs: number;
  readonly score: number;
  readonly bestScore: number;
  readonly totalScore: number;
  readonly combo: number;
  readonly bestCombo: number;
  readonly feedback: FeedbackKind;
  readonly isPractice: boolean;
  readonly lastSimilarity: PoseSimilarityResult | null;
}
