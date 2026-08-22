import type { NormalizedPose, PosePoint, PoseTemplate, RoundPhase } from "../core/types";
import { clamp, easeOutCubic, elasticOut, lerp } from "../utils/math";

export interface StageTransform {
  readonly centerX: number;
  readonly centerY: number;
  readonly scale: number;
  readonly frame: { x: number; y: number; width: number; height: number };
}

export interface CanvasSize {
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
}

export function scoreColor(score: number): string {
  if (score >= 78) return "#63f5bd";
  if (score >= 56) return "#ffd166";
  return "#ff6f91";
}

export function mapPoint(point: { x: number; y: number }, transform: StageTransform, scaleMultiplier = 1): PosePoint {
  return {
    x: transform.centerX + point.x * transform.scale * scaleMultiplier,
    y: transform.centerY + point.y * transform.scale * scaleMultiplier,
    z: 0,
    confidence: 1,
  };
}

const BONES: readonly [string, string][] = [
  ["leftShoulder", "rightShoulder"],
  ["leftShoulder", "leftElbow"],
  ["leftElbow", "leftWrist"],
  ["rightShoulder", "rightElbow"],
  ["rightElbow", "rightWrist"],
  ["leftShoulder", "leftHip"],
  ["rightShoulder", "rightHip"],
  ["leftHip", "rightHip"],
  ["leftHip", "leftKnee"],
  ["leftKnee", "leftAnkle"],
  ["rightHip", "rightKnee"],
  ["rightKnee", "rightAnkle"],
];

function drawBone(
  context: CanvasRenderingContext2D,
  first: PosePoint | undefined,
  second: PosePoint | undefined,
  color: string,
  width: number,
  alpha: number,
): void {
  if (!first || !second) return;
  context.save();
  context.globalAlpha = alpha;
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(first.x, first.y);
  context.lineTo(second.x, second.y);
  context.stroke();
  context.restore();
}

export class ShapeRenderer {
  private lastWidth = 0;
  private lastHeight = 0;
  private lastDpr = 1;

  public resize(canvas: HTMLCanvasElement): CanvasSize {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (width !== this.lastWidth || height !== this.lastHeight || dpr !== this.lastDpr) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      this.lastWidth = width;
      this.lastHeight = height;
      this.lastDpr = dpr;
    }
    const context = canvas.getContext("2d");
    context?.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width, height, dpr };
  }

  public getTransform(template: PoseTemplate, width: number, height: number): StageTransform {
    const values = Object.values(template.points).filter((point): point is { x: number; y: number } => Boolean(point));
    const minX = Math.min(...values.map((point) => point.x));
    const maxX = Math.max(...values.map((point) => point.x));
    const minY = Math.min(...values.map((point) => point.y));
    const maxY = Math.max(...values.map((point) => point.y));
    const rangeX = Math.max(1, maxX - minX);
    const rangeY = Math.max(1, maxY - minY);
    const reservedWidth = width < 720 ? width * 0.68 : width * 0.56;
    const scale = Math.min(reservedWidth / (rangeX + 0.9), height * 0.67 / (rangeY + 0.8));
    const centerX = width < 720 ? width * 0.5 : width * 0.52;
    const centerY = height * 0.53;
    return {
      centerX,
      centerY,
      scale,
      frame: {
        x: centerX + minX * scale - scale * 0.42,
        y: centerY + minY * scale - scale * 0.42,
        width: (rangeX + 0.84) * scale,
        height: (rangeY + 0.84) * scale,
      },
    };
  }

  public drawBackdrop(context: CanvasRenderingContext2D, width: number, height: number, phase: RoundPhase): void {
    context.clearRect(0, 0, width, height);
    const gradient = context.createRadialGradient(width * 0.52, height * 0.48, 0, width * 0.52, height * 0.48, Math.max(width, height) * 0.7);
    gradient.addColorStop(0, "rgba(33, 72, 93, 0.3)");
    gradient.addColorStop(0.48, "rgba(7, 19, 31, 0.12)");
    gradient.addColorStop(1, "rgba(3, 8, 15, 0.78)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);

    context.save();
    context.globalAlpha = phase === "validate" ? 0.16 : 0.1;
    context.strokeStyle = "#a8f4df";
    context.lineWidth = 1;
    const step = Math.max(34, Math.round(width / 18));
    for (let x = 0; x <= width; x += step) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, height);
      context.stroke();
    }
    for (let y = 0; y <= height; y += step) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }
    context.restore();
  }

  public drawTarget(
    context: CanvasRenderingContext2D,
    template: PoseTemplate,
    transform: StageTransform,
    score: number,
    entryProgress: number,
    pose: NormalizedPose | null,
    reducedMotion: boolean,
  ): void {
    const entry = reducedMotion ? easeOutCubic(entryProgress) : clamp(elasticOut(entryProgress), 0, 1.08);
    const color = scoreColor(score);
    const targetPoints: Record<string, PosePoint> = {};
    for (const [key, point] of Object.entries(template.points)) {
      if (!point) continue;
      const livePoint = pose?.points[key as keyof typeof pose.points];
      const morph = livePoint ? clamp((score - 48) / 100, 0, 0.14) : 0;
      const morphedPoint = livePoint
        ? { x: lerp(point.x, livePoint.x, morph), y: lerp(point.y, livePoint.y, morph) }
        : point;
      targetPoints[key] = mapPoint(morphedPoint, transform, lerp(0.92, 1, entry));
    }

    context.save();
    context.globalAlpha = 0.1 + clamp(entry, 0, 1) * 0.12;
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(transform.centerX, transform.centerY, transform.frame.width * 0.42, transform.frame.height * 0.48, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();

    context.save();
    context.globalAlpha = 0.68 + clamp(entry, 0, 1) * 0.22;
    context.strokeStyle = color;
    context.lineWidth = Math.max(2, transform.scale * 0.045);
    context.setLineDash([transform.scale * 0.12, transform.scale * 0.08]);
    context.lineCap = "round";
    for (const [firstKey, secondKey] of BONES) {
      drawBone(context, targetPoints[firstKey], targetPoints[secondKey], color, context.lineWidth, 0.9);
    }
    context.setLineDash([]);
    context.restore();

    const head = targetPoints.nose;
    if (head) {
      context.save();
      context.globalAlpha = 0.72;
      context.strokeStyle = color;
      context.lineWidth = Math.max(2, transform.scale * 0.042);
      context.beginPath();
      context.arc(head.x, head.y, transform.scale * 0.19, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }
    this.drawFrame(context, transform, color, entry, score);
  }

  public drawFrame(
    context: CanvasRenderingContext2D,
    transform: StageTransform,
    color: string,
    entryProgress: number,
    score: number,
  ): void {
    const { x, y, width, height } = transform.frame;
    context.save();
    context.globalAlpha = 0.28 + clamp(entryProgress, 0, 1) * 0.3;
    context.strokeStyle = color;
    context.lineWidth = 1.5;
    context.setLineDash([5, 9]);
    context.strokeRect(x, y, width, height);
    context.setLineDash([]);
    context.globalAlpha = 0.16 + clamp(score / 100, 0, 1) * 0.18;
    context.fillStyle = color;
    context.fillRect(x, y, width, 2);
    context.restore();
  }

  public drawCalibration(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
    pose: NormalizedPose | null,
    progress: number,
  ): void {
    context.save();
    context.strokeStyle = "rgba(99, 245, 189, 0.55)";
    context.lineWidth = 2;
    context.setLineDash([7, 10]);
    context.strokeRect(width * 0.26, height * 0.08, width * 0.48, height * 0.82);
    context.setLineDash([]);
    context.globalAlpha = 0.28;
    context.beginPath();
    context.arc(width * 0.5, height * 0.48, Math.min(width, height) * 0.28, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = clamp(progress, 0, 1) * 0.7;
    context.fillStyle = "#63f5bd";
    context.fillRect(width * 0.26, height * 0.93, width * 0.48 * clamp(progress, 0, 1), 4);
    if (!pose) {
      context.globalAlpha = 0.7;
      context.fillStyle = "#ffffff";
      context.font = "600 14px Inter, system-ui, sans-serif";
      context.textAlign = "center";
      context.fillText("Colócate dentro del marco", width * 0.5, height * 0.86);
    }
    context.restore();
  }
}
