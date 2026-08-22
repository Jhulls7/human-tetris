export interface Point2D {
  x: number;
  y: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(start: number, end: number, amount: number): number {
  return start + (end - start) * amount;
}

export function lerpPoint(start: Point2D, end: Point2D, amount: number): Point2D {
  return { x: lerp(start.x, end.x, amount), y: lerp(start.y, end.y, amount) };
}

export function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function midpoint(a: Point2D, b: Point2D): Point2D {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function angleOf(a: Point2D, b: Point2D): number {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

export function angleDifference(a: number, b: number): number {
  let difference = Math.abs(a - b) % (Math.PI * 2);
  if (difference > Math.PI) difference = Math.PI * 2 - difference;
  return difference;
}

export function average(values: readonly number[], fallback = 0): number {
  return values.length ? values.reduce((total, value) => total + value, 0) / values.length : fallback;
}

export function elasticOut(value: number): number {
  const t = clamp(value, 0, 1);
  if (t === 0 || t === 1) return t;
  const c4 = (2 * Math.PI) / 3;
  return 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
}

export function easeOutCubic(value: number): number {
  const t = clamp(value, 0, 1);
  return 1 - (1 - t) ** 3;
}

export function formatSeconds(milliseconds: number): string {
  if (!Number.isFinite(milliseconds)) return "∞";
  return `${Math.max(0, milliseconds / 1000).toFixed(1)}s`;
}
