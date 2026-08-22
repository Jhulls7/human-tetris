import type { AppSettings } from "../core/types";

type ToneType = OscillatorType;

export class AudioEngine {
  private context: AudioContext | null = null;
  private settings: AppSettings;

  public constructor(settings: AppSettings) {
    this.settings = settings;
  }

  public setSettings(settings: AppSettings): void {
    this.settings = settings;
  }

  public async unlock(): Promise<void> {
    if (!this.settings.audioEnabled || this.settings.volume <= 0) return;
    const AudioContextConstructor = window.AudioContext
      ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextConstructor) return;
    if (!this.context) this.context = new AudioContextConstructor();
    if (this.context.state === "suspended") await this.context.resume();
  }

  public playCountdown(value: number): void {
    this.tone(value === 1 ? 880 : 620, 0.1, "sine", 0.46);
  }

  public playStart(): void {
    this.tone(420, 0.12, "sine", 0.35);
    this.tone(640, 0.16, "sine", 0.28, 0.08);
  }

  public playSuccess(): void {
    this.tone(560, 0.1, "triangle", 0.44);
    this.tone(760, 0.16, "triangle", 0.38, 0.08);
    this.tone(1040, 0.22, "sine", 0.24, 0.16);
  }

  public playCombo(combo: number): void {
    this.tone(620 + Math.min(combo, 6) * 42, 0.13, "square", 0.24);
  }

  public playError(): void {
    this.tone(180, 0.16, "sawtooth", 0.22);
    this.tone(130, 0.2, "sine", 0.18, 0.1);
  }

  public playResult(): void {
    this.tone(500, 0.12, "sine", 0.28);
    this.tone(700, 0.15, "sine", 0.24, 0.1);
    this.tone(920, 0.28, "triangle", 0.2, 0.22);
  }

  private tone(frequency: number, duration: number, type: ToneType, gainAmount: number, delay = 0): void {
    if (!this.settings.audioEnabled || this.settings.volume <= 0 || !this.context) return;
    const now = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainAmount * this.settings.volume), now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.03);
  }
}
