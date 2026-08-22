import { AudioEngine } from "../audio/AudioEngine";
import { GAME_CONFIG } from "../core/config";
import { SettingsStore } from "../core/SettingsStore";
import { AppStateMachine } from "../core/stateMachine";
import { Telemetry } from "../core/Telemetry";
import type { AppSettings, AppState, NormalizedPose, PoseSource, RoundSnapshot } from "../core/types";
import { comparePoseToTemplate } from "../domain/PoseSimilarity";
import { RoundManager, type RoundEvent } from "../domain/RoundManager";
import { getPoseTemplate } from "../domain/PoseTemplate";
import { ParticleSystem } from "../rendering/ParticleSystem";
import { ShapeRenderer, scoreColor } from "../rendering/ShapeRenderer";
import { SkeletonRenderer } from "../rendering/SkeletonRenderer";
import { clamp } from "../utils/math";
import { PoseTracker, type TrackerStatus } from "../vision/PoseTracker";
import { UiController } from "../ui/UiController";

export class HumanTetrisApp {
  private readonly stateMachine = new AppStateMachine();
  private readonly settingsStore = new SettingsStore();
  private readonly telemetry = new Telemetry();
  private readonly ui = new UiController();
  private readonly renderer = new ShapeRenderer();
  private readonly skeletonRenderer = new SkeletonRenderer();
  private readonly particles = new ParticleSystem();
  private readonly audio: AudioEngine;
  private readonly tracker: PoseTracker;
  private roundManager: RoundManager | null = null;
  private settings: AppSettings;
  private currentSource: PoseSource = "replay";
  private isPractice = false;
  private latestPose: NormalizedPose | null = null;
  private latestSimilarity: ReturnType<typeof comparePoseToTemplate> = null;
  private currentTemplate = getPoseTemplate(0);
  private calibrationProgress = 0;
  private lastPoseAt = -Infinity;
  private lastFrameAt = 0;
  private lastUiAt = 0;
  private lastCountdown = -1;
  private entryProgress = 0;
  private running = false;
  private canvasContext: CanvasRenderingContext2D | null = null;

  public constructor(private readonly root: HTMLElement) {
    this.settings = this.settingsStore.get();
    this.audio = new AudioEngine(this.settings);
    this.tracker = new PoseTracker({
      onPose: (pose) => this.handlePose(pose),
      onStatus: (status, message) => this.handleTrackerStatus(status, message),
      onMetrics: (metrics) => this.telemetry.setVisionMetrics(metrics),
    }, this.settings);
  }

  public start(): void {
    this.ui.mount(this.root, {
      onStart: (source, practice) => { void this.startSource(source, practice); },
      onCalibrationContinue: () => this.continueCalibration(),
      onPause: () => this.pause(),
      onResume: () => this.resume(),
      onRestart: () => this.restart(),
      onExit: () => this.exitToOnboarding(),
      onSettingsChange: (patch) => this.updateSettings(patch),
      onSettingsReset: () => this.resetSettings(),
    });
    this.ui.setSettings(this.settings);
    this.ui.setReducedMotion(this.settings.reducedMotion);
    this.stateMachine.transition("onboarding");
    this.running = true;
    this.lastFrameAt = performance.now();
    this.canvasContext = this.ui.getCanvas().getContext("2d", { alpha: true, desynchronized: true });
    requestAnimationFrame((time) => this.frame(time));
    window.addEventListener("beforeunload", () => this.tracker.stop(), { once: true });
  }

  private async startSource(source: PoseSource, practice: boolean): Promise<void> {
    if (this.stateMachine.state !== "onboarding" && this.stateMachine.state !== "results" && this.stateMachine.state !== "error") return;
    this.currentSource = source;
    this.isPractice = practice;
    this.latestPose = null;
    this.latestSimilarity = null;
    this.calibrationProgress = 0;
    this.ui.setBusy(true);
    void this.audio.unlock();
    try {
      if (source === "camera") {
        this.safeTransition("cameraPermission");
        await this.tracker.startCamera(this.ui.getVideo());
      } else if (source === "mock") {
        this.tracker.startMock();
      } else {
        this.tracker.startReplay();
      }
      this.safeTransition("calibration");
      this.ui.showCalibration(source);
    } catch (error) {
      this.tracker.stop();
      this.safeTransition("error");
      this.ui.showError(this.cameraErrorMessage(error));
    }
  }

  private continueCalibration(): void {
    if (this.stateMachine.state !== "ready") return;
    this.startGame();
  }

  private startGame(): void {
    this.roundManager = new RoundManager(this.settings, GAME_CONFIG.totalRounds);
    const snapshot = this.roundManager.startSession(this.isPractice);
    this.currentTemplate = snapshot.template;
    this.tracker.setReplayTarget(snapshot.template.id);
    this.latestSimilarity = null;
    this.entryProgress = 0;
    this.lastCountdown = -1;
    this.safeTransition("active");
    this.ui.showGame(this.currentSource);
    void this.audio.unlock();
    this.audio.playStart();
  }

  private restart(): void {
    if (this.stateMachine.state !== "results" && this.stateMachine.state !== "active" && this.stateMachine.state !== "paused") return;
    this.startGame();
  }

  private pause(): void {
    if (!this.roundManager || (this.stateMachine.state !== "active" && this.stateMachine.state !== "degradedTracking")) return;
    this.roundManager.pause();
    this.safeTransition("paused");
  }

  private resume(): void {
    if (!this.roundManager || this.stateMachine.state !== "paused") return;
    this.roundManager.resume();
    this.safeTransition(this.tracker.lastPoseAgeMs > 650 ? "degradedTracking" : "active");
  }

  private exitToOnboarding(): void {
    this.tracker.stop();
    this.roundManager = null;
    this.latestPose = null;
    this.latestSimilarity = null;
    this.particles.clear();
    this.safeForce("onboarding");
    this.ui.showOnboarding();
  }

  private updateSettings(patch: Partial<AppSettings>): void {
    this.settings = this.settingsStore.update(patch);
    this.tracker.setSettings(this.settings);
    this.audio.setSettings(this.settings);
    this.ui.setSettings(this.settings);
    this.ui.setReducedMotion(this.settings.reducedMotion);
  }

  private resetSettings(): void {
    this.settings = this.settingsStore.reset();
    this.tracker.setSettings(this.settings);
    this.audio.setSettings(this.settings);
    this.ui.setSettings(this.settings);
    this.ui.setReducedMotion(this.settings.reducedMotion);
  }

  private handlePose(pose: NormalizedPose): void {
    this.latestPose = pose;
    this.lastPoseAt = performance.now();
    this.latestSimilarity = comparePoseToTemplate(pose, this.currentTemplate, this.settings.tolerance);
  }

  private handleTrackerStatus(status: TrackerStatus, message?: string): void {
    if (status === "error" && (this.stateMachine.state === "cameraPermission" || this.stateMachine.state === "calibration")) {
      this.safeTransition("error");
      this.ui.showError(message ?? "La visión no pudo iniciar.");
      return;
    }
    if (this.stateMachine.state === "active" || this.stateMachine.state === "degradedTracking") {
      if (status === "degraded" || status === "searching" || status === "error") {
        this.safeTransition("degradedTracking");
      } else if (status === "tracking" && this.stateMachine.state === "degradedTracking") {
        this.safeTransition("active");
      }
    }
  }

  private frame(timestamp: number): void {
    if (!this.running) return;
    const deltaMs = Math.min(100, Math.max(0, timestamp - this.lastFrameAt));
    this.lastFrameAt = timestamp;
    this.telemetry.markRender(deltaMs);
    this.tracker.update(timestamp);

    if (this.stateMachine.state === "calibration") this.updateCalibration(deltaMs);
    if (this.stateMachine.state === "active" || this.stateMachine.state === "degradedTracking") this.updateGame(deltaMs);

    this.particles.update(deltaMs / 1000);
    this.render();
    if (timestamp - this.lastUiAt > 90) {
      this.lastUiAt = timestamp;
      this.updateUi();
    }
    requestAnimationFrame((time) => this.frame(time));
  }

  private updateCalibration(deltaMs: number): void {
    const pose = this.latestPose && performance.now() - this.lastPoseAt < 700 ? this.latestPose : null;
    const ready = Boolean(pose && pose.coverage >= 0.72 && pose.confidence >= this.settings.minimumConfidence * 0.86);
    this.calibrationProgress = ready
      ? clamp(this.calibrationProgress + deltaMs / 2_300, 0, 1)
      : clamp(this.calibrationProgress - deltaMs / 850, 0, 0.72);
    if (this.calibrationProgress >= 1 && this.stateMachine.state === "calibration") this.safeTransition("ready");
    const stepLabel = this.calibrationProgress < 0.42
      ? "PASO 01 / ENCUADRE"
      : this.calibrationProgress < 0.72 ? "PASO 02 / ESPEJO" : "PASO 03 / VISIBILIDAD";
    const message = !pose
      ? "Colócate dentro del marco y separa un poco los brazos."
      : this.calibrationProgress < 0.72
        ? `${this.settings.mirror ? "Vista espejo activa" : "Vista directa activa"}. Comprueba que tus movimientos se sientan naturales.`
        : ready ? "Perfecto. Mantén la cabeza, muñecas y tobillos visibles." : "Ajusta la distancia para que el cuerpo quepa completo.";
    this.ui.updateCalibration(this.calibrationProgress, pose, message, stepLabel);
  }

  private updateGame(deltaMs: number): void {
    if (!this.roundManager) return;
    const similarity = performance.now() - this.lastPoseAt < 620 && this.stateMachine.state !== "degradedTracking" ? this.latestSimilarity : null;
    const event = this.roundManager.update(deltaMs, similarity);
    const snapshot = this.roundManager.snapshot();
    this.currentTemplate = snapshot.template;
    this.entryProgress = clamp(this.entryProgress + deltaMs / 720, 0, 1);
    if (snapshot.phase === "prepare") {
      const countdown = Math.ceil(snapshot.preparationRemainingMs / 1000);
      if (countdown !== this.lastCountdown && countdown > 0) {
        this.lastCountdown = countdown;
        this.audio.playCountdown(countdown);
      }
    }
    if (event) this.handleRoundEvent(event);
  }

  private handleRoundEvent(event: RoundEvent): void {
    if (event.type === "phase-change") {
      this.lastCountdown = -1;
      this.audio.playStart();
      return;
    }
    if (event.type === "success") {
      this.audio.playSuccess();
      if (event.snapshot.combo > 1) this.audio.playCombo(event.snapshot.combo);
      this.burstAtTarget(event.snapshot);
      return;
    }
    if (event.type === "failure") {
      this.audio.playError();
      return;
    }
    if (event.type === "next-round") {
      this.currentTemplate = event.snapshot.template;
      this.tracker.setReplayTarget(event.snapshot.template.id);
      this.latestSimilarity = null;
      this.entryProgress = 0;
      this.lastCountdown = -1;
      return;
    }
    if (event.type === "results") {
      this.safeTransition("results");
      this.audio.playResult();
      this.ui.showResults(event.snapshot);
    }
  }

  private burstAtTarget(snapshot: RoundSnapshot): void {
    const canvas = this.ui.getCanvas();
    const size = this.renderer.resize(canvas);
    const transform = this.renderer.getTransform(snapshot.template, size.width, size.height);
    this.particles.burst(transform.centerX, transform.centerY, scoreColor(snapshot.bestScore), this.settings.reducedMotion);
  }

  private render(): void {
    const context = this.canvasContext;
    if (!context) return;
    const canvas = this.ui.getCanvas();
    const size = this.renderer.resize(canvas);
    if (this.stateMachine.state === "calibration") {
      this.renderer.drawBackdrop(context, size.width, size.height, "prepare");
      this.renderer.drawCalibration(context, size.width, size.height, this.latestPose, this.calibrationProgress);
      return;
    }
    if (this.stateMachine.state !== "active" && this.stateMachine.state !== "degradedTracking" && this.stateMachine.state !== "paused") return;
    const snapshot = this.roundManager?.snapshot();
    if (!snapshot) return;
    const transform = this.renderer.getTransform(snapshot.template, size.width, size.height);
    const score = this.latestSimilarity?.score ?? snapshot.score;
    this.renderer.drawBackdrop(context, size.width, size.height, snapshot.phase);
    this.renderer.drawTarget(context, snapshot.template, transform, score, this.entryProgress, this.latestPose, this.settings.reducedMotion);
    const pose = performance.now() - this.lastPoseAt < 720 ? this.latestPose : null;
    this.skeletonRenderer.draw(context, pose, transform, this.latestSimilarity, this.settings.reducedMotion);
    this.particles.draw(context);
  }

  private updateUi(): void {
    if (!this.roundManager) return;
    if (this.stateMachine.state !== "active" && this.stateMachine.state !== "degradedTracking" && this.stateMachine.state !== "paused") return;
    this.ui.updateGame(this.roundManager.snapshot(), this.latestSimilarity, this.telemetry.snapshot(), this.stateMachine.state);
  }

  private cameraErrorMessage(error: unknown): string {
    if (error instanceof DOMException && error.name === "NotAllowedError") return "El permiso de cámara fue denegado. Puedes habilitarlo en el candado de la barra del navegador o continuar con replay.";
    if (error instanceof DOMException && error.name === "NotFoundError") return "No encontramos una cámara disponible. Continúa con replay para probar el juego.";
    return error instanceof Error ? error.message : "No se pudo iniciar la cámara o el modelo de visión.";
  }

  private safeTransition(next: AppState): void {
    if (this.stateMachine.state === next) return;
    if (this.stateMachine.canTransition(next)) this.stateMachine.transition(next);
    else this.stateMachine.force(next);
  }

  private safeForce(next: AppState): void {
    this.stateMachine.force(next);
  }
}
