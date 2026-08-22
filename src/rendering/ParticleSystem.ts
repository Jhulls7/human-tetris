import { clamp, lerp } from "../utils/math";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export class ParticleSystem {
  private readonly particles: Particle[] = [];

  public burst(x: number, y: number, color: string, reducedMotion: boolean): void {
    const count = reducedMotion ? 8 : 26;
    for (let index = 0; index < count; index += 1) {
      const angle = (Math.PI * 2 * index) / count + Math.sin(index * 4.7) * 0.18;
      const speed = reducedMotion ? 16 : 30 + (index % 5) * 8;
      const maxLife = reducedMotion ? 0.48 : 0.65 + (index % 4) * 0.08;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (reducedMotion ? 0 : 18),
        life: maxLife,
        maxLife,
        size: reducedMotion ? 2 : 2 + (index % 3),
        color,
      });
    }
    if (this.particles.length > 180) this.particles.splice(0, this.particles.length - 180);
  }

  public update(deltaSeconds: number): void {
    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index];
      particle.life -= deltaSeconds;
      if (particle.life <= 0) {
        this.particles.splice(index, 1);
        continue;
      }
      particle.x += particle.vx * deltaSeconds;
      particle.y += particle.vy * deltaSeconds;
      particle.vy += 24 * deltaSeconds;
      particle.vx = lerp(particle.vx, 0, clamp(deltaSeconds * 1.2, 0, 1));
    }
  }

  public draw(context: CanvasRenderingContext2D): void {
    for (const particle of this.particles) {
      context.save();
      context.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1);
      context.fillStyle = particle.color;
      context.shadowColor = particle.color;
      context.shadowBlur = 10;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }

  public clear(): void {
    this.particles.length = 0;
  }
}
