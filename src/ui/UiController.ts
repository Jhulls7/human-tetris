import type {
  AppSettings,
  AppState,
  NormalizedPose,
  PoseSimilarityResult,
  PoseSource,
  RoundSnapshot,
  TelemetrySnapshot,
} from "../core/types";
import { formatSeconds } from "../utils/math";
import { renderScoreBreakdown } from "./ScoreBreakdown";

export interface UiCallbacks {
  readonly onStart: (source: PoseSource, practice: boolean) => void;
  readonly onCalibrationContinue: () => void;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly onExit: () => void;
  readonly onSettingsChange: (patch: Partial<AppSettings>) => void;
  readonly onSettingsReset: () => void;
}

type ScreenName = "onboarding" | "calibration" | "game" | "results" | "error";

const SOURCE_LABELS: Record<PoseSource, string> = {
  camera: "CÁMARA LOCAL",
  replay: "REPLAY DE LANDMARKS",
  mock: "MOCK VISUAL",
};

export class UiController {
  private root: HTMLElement | null = null;
  private callbacks: UiCallbacks | null = null;
  private readonly screens = new Map<ScreenName, HTMLElement>();
  private video: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private currentSettings: AppSettings | null = null;

  public mount(root: HTMLElement, callbacks: UiCallbacks): void {
    this.root = root;
    this.callbacks = callbacks;
    root.innerHTML = this.template();
    this.video = root.querySelector<HTMLVideoElement>("#camera-video");
    this.canvas = root.querySelector<HTMLCanvasElement>("#stage-canvas");
    for (const name of ["onboarding", "calibration", "game", "results", "error"] as const) {
      const screen = root.querySelector<HTMLElement>(`[data-screen="${name}"]`);
      if (screen) this.screens.set(name, screen);
    }
    this.bindEvents(root);
  }

  public getVideo(): HTMLVideoElement {
    if (!this.video) throw new Error("Video UI no inicializado.");
    return this.video;
  }

  public getCanvas(): HTMLCanvasElement {
    if (!this.canvas) throw new Error("Canvas UI no inicializado.");
    return this.canvas;
  }

  public setSettings(settings: AppSettings): void {
    this.currentSettings = settings;
    const volume = this.root?.querySelector<HTMLInputElement>('[data-setting="volume"]');
    const time = this.root?.querySelector<HTMLInputElement>('[data-setting="timeLimitSeconds"]');
    const tolerance = this.root?.querySelector<HTMLInputElement>('[data-setting="tolerance"]');
    const sensitivity = this.root?.querySelector<HTMLInputElement>('[data-setting="sensitivity"]');
    const smoothing = this.root?.querySelector<HTMLInputElement>('[data-setting="smoothing"]');
    if (volume) volume.value = String(settings.volume);
    if (time) time.value = String(settings.timeLimitSeconds);
    if (tolerance) tolerance.value = String(settings.tolerance);
    if (sensitivity) sensitivity.value = String(settings.sensitivity);
    if (smoothing) smoothing.value = String(settings.smoothing);
    const difficulty = this.root?.querySelector<HTMLSelectElement>('[data-setting="difficulty"]');
    if (difficulty) difficulty.value = settings.difficulty;
    for (const key of ["mirror", "audioEnabled", "reducedMotion"] as const) {
      const checkbox = this.root?.querySelector<HTMLInputElement>(`[data-setting="${key}"]`);
      if (checkbox) checkbox.checked = settings[key];
    }
    this.updateSettingLabels(settings);
  }

  public showOnboarding(): void {
    this.showScreen("onboarding");
    this.setVideoVisible(false);
    this.setBusy(false);
  }

  public showCalibration(source: PoseSource): void {
    this.showScreen("calibration");
    this.setVideoVisible(source === "camera");
    this.setSource(source);
    this.setBusy(false);
  }

  public showGame(source: PoseSource): void {
    this.showScreen("game");
    this.setVideoVisible(source === "camera");
    this.setSource(source);
    this.setPaused(false);
  }

  public showResults(snapshot: RoundSnapshot): void {
    this.showScreen("results");
    this.setVideoVisible(false);
    this.setText("results-score", String(Math.min(100, Math.round(snapshot.totalScore / Math.max(1, snapshot.totalRounds)))));
    this.setText("results-total", `${Math.round(snapshot.totalScore)} pts acumulados`);
    this.setText("results-combo", `${snapshot.bestCombo}× combo máximo`);
    this.setText("results-title", snapshot.totalScore >= snapshot.totalRounds * 70 ? "Encaje impecable" : "Pieza en movimiento");
    this.setText("results-mode", snapshot.isPractice ? "Modo práctica" : "Sesión de 5 rondas");
    renderScoreBreakdown(this.element("results-breakdown"), snapshot.lastSimilarity);
  }

  public showError(message: string): void {
    this.showScreen("error");
    this.setVideoVisible(false);
    this.setText("error-detail", message);
  }

  public updateCalibration(progress: number, pose: NormalizedPose | null, message: string, stepLabel: string): void {
    const percentage = Math.round(Math.max(0, Math.min(1, progress)) * 100);
    this.setText("calibration-progress", `${percentage}%`);
    this.setText("calibration-message", message);
    this.setText("calibration-step", stepLabel);
    this.setText("calibration-confidence", pose ? `${Math.round(pose.confidence * 100)}% confianza · ${Math.round(pose.coverage * 100)}% visible` : "Buscando cuerpo completo");
    const button = this.element<HTMLButtonElement>("continue-calibration");
    button.disabled = progress < 0.9;
    button.textContent = progress >= 0.9 ? "Comenzar ronda" : "Ajustando encuadre…";
  }

  public updateGame(
    snapshot: RoundSnapshot,
    similarity: PoseSimilarityResult | null,
    telemetry: TelemetrySnapshot,
    appState: AppState,
  ): void {
    const score = similarity?.score ?? snapshot.score;
    this.setText("hud-round", `${snapshot.roundIndex + 1} / ${snapshot.totalRounds}`);
    this.setText("hud-time", snapshot.isPractice ? "∞" : formatSeconds(snapshot.timeRemainingMs));
    this.setText("hud-score", `${Math.round(score)}`);
    this.setText("hud-combo", snapshot.combo > 1 ? `${snapshot.combo}×` : "—");
    this.setText("shape-name", snapshot.template.name);
    this.setText("shape-difficulty", `Nivel ${snapshot.template.difficulty}`);
    this.setText("phase-label", this.phaseLabel(snapshot.phase));
    this.setText("game-message", this.gameMessage(snapshot, similarity, appState));
    this.setText("tracking-label", this.trackingLabel(telemetry, appState));
    this.setText("diag-fps", `${Math.round(telemetry.renderFps)} FPS visual`);
    this.setText("diag-inference", `${Math.round(telemetry.inferenceFps)} FPS visión · ${Math.round(telemetry.inferenceMs)}ms`);
    this.setText("diag-confidence", `${Math.round(telemetry.confidence * 100)}% confianza · ${Math.round(telemetry.coverage * 100)}% cuerpo`);
    this.setText("diag-dropped", `${telemetry.framesDropped} frames descartados`);
    const scoreMeter = this.element<HTMLElement>("score-meter");
    scoreMeter.style.setProperty("--score", `${Math.max(0, Math.min(100, score))}%`);
    scoreMeter.dataset.scoreState = score >= 78 ? "high" : score >= 56 ? "medium" : "low";
    this.element("tracking-chip").dataset.tracking = telemetry.trackingState;
    this.element("game-shell").dataset.phase = snapshot.phase;
    this.setPaused(appState === "paused");
  }

  public setBusy(busy: boolean): void {
    for (const button of this.root?.querySelectorAll<HTMLButtonElement>("[data-start]") ?? []) button.disabled = busy;
    this.element("onboarding-status").textContent = busy ? "Cargando visión local…" : "Listo para empezar";
  }

  public setPaused(paused: boolean): void {
    this.element("pause-overlay").classList.toggle("is-visible", paused);
  }

  public setReducedMotion(enabled: boolean): void {
    this.root?.classList.toggle("reduced-motion", enabled);
  }

  private bindEvents(root: HTMLElement): void {
    root.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-action]") : null;
      const action = target?.dataset.action;
      if (!action || !this.callbacks) return;
      switch (action) {
        case "start-camera": this.callbacks.onStart("camera", false); break;
        case "start-replay": this.callbacks.onStart("replay", false); break;
        case "start-mock": this.callbacks.onStart("mock", false); break;
        case "start-practice": this.callbacks.onStart("replay", true); break;
        case "continue-calibration": this.callbacks.onCalibrationContinue(); break;
        case "pause": this.callbacks.onPause(); break;
        case "resume": this.callbacks.onResume(); break;
        case "restart": this.callbacks.onRestart(); break;
        case "exit": this.callbacks.onExit(); break;
        case "settings-open": this.element("settings-drawer").classList.add("is-open"); break;
        case "settings-close": this.element("settings-drawer").classList.remove("is-open"); break;
        case "settings-reset": this.callbacks.onSettingsReset(); break;
        case "diagnostics": this.element("diagnostic-panel").classList.toggle("is-open"); break;
        default: break;
      }
    });
    root.addEventListener("input", (event) => {
      const input = event.target instanceof HTMLInputElement ? event.target : null;
      if (!input?.dataset.setting) return;
      this.emitSetting(input);
    });
    root.addEventListener("change", (event) => {
      const input = event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement ? event.target : null;
      if (!input?.dataset.setting) return;
      this.emitSetting(input);
    });
  }

  private emitSetting(input: HTMLInputElement | HTMLSelectElement): void {
    const key = input.dataset.setting;
    if (!key || !this.callbacks) return;
    let patch: Partial<AppSettings> = {};
    if (input instanceof HTMLInputElement && input.type === "checkbox") {
      if (key === "mirror" || key === "audioEnabled" || key === "reducedMotion") {
        patch = { [key]: input.checked } as Partial<AppSettings>;
      }
    } else if (key === "difficulty") {
      if (input.value === "calm" || input.value === "standard" || input.value === "expert") patch = { difficulty: input.value };
    } else {
      const value = Number(input.value);
      if (key === "timeLimitSeconds" && Number.isFinite(value)) patch = { timeLimitSeconds: value };
      if (key === "tolerance" && Number.isFinite(value)) patch = { tolerance: value };
      if (key === "sensitivity" && Number.isFinite(value)) patch = { sensitivity: value };
      if (key === "smoothing" && Number.isFinite(value)) patch = { smoothing: value };
      if (key === "volume" && Number.isFinite(value)) patch = { volume: value };
    }
    if (Object.keys(patch).length) {
      this.callbacks.onSettingsChange(patch);
      this.updateSettingLabels(this.currentSettings ? { ...this.currentSettings, ...patch } as AppSettings : null);
    }
  }

  private updateSettingLabels(settings: AppSettings | null): void {
    if (!settings) return;
    this.setText("volume-value", `${Math.round(settings.volume * 100)}%`);
    this.setText("time-value", `${settings.timeLimitSeconds}s`);
    this.setText("tolerance-value", `${Math.round(settings.tolerance * 100)}%`);
    this.setText("sensitivity-value", `${Math.round(settings.sensitivity * 100)}%`);
    this.setText("smoothing-value", `${Math.round(settings.smoothing * 100)}%`);
  }

  private showScreen(name: ScreenName): void {
    for (const [screenName, screen] of this.screens) screen.classList.toggle("is-visible", screenName === name);
    this.root?.classList.toggle("experience-active", name === "game" || name === "calibration");
  }

  private setVideoVisible(visible: boolean): void {
    this.element("camera-layer").classList.toggle("is-visible", visible);
  }

  private setSource(source: PoseSource): void {
    for (const element of this.root?.querySelectorAll<HTMLElement>("[data-source-label]") ?? []) element.textContent = SOURCE_LABELS[source];
  }

  private phaseLabel(phase: RoundSnapshot["phase"]): string {
    if (phase === "prepare") return "OBSERVA LA FORMA";
    if (phase === "validate") return "ENCAJA TU CUERPO";
    if (phase === "feedback") return "RESULTADO DE RONDA";
    return "PREPARADO";
  }

  private gameMessage(snapshot: RoundSnapshot, similarity: PoseSimilarityResult | null, appState: AppState): string {
    if (appState === "degradedTracking") return "Hay partes fuera de cuadro. Muévete un poco atrás y mantén todo el cuerpo visible.";
    if (snapshot.phase === "prepare") return `Memoriza el contorno ${snapshot.template.shortName.toLowerCase()} y prepárate.`;
    if (snapshot.phase === "feedback") return snapshot.feedback === "success" ? "¡Tu cuerpo encajó en la pieza!" : "La forma se cerró. Mira las articulaciones con menor ajuste.";
    if (!similarity) return "Colócate en el centro para activar la guía.";
    if (similarity.score >= snapshot.difficulty.threshold) return "Mantén la postura… confirmando.";
    return similarity.mainIssue;
  }

  private trackingLabel(telemetry: TelemetrySnapshot, appState: AppState): string {
    if (appState === "degradedTracking" || telemetry.trackingState === "degraded") return "Tracking degradado";
    if (telemetry.trackingState === "searching") return "Buscando cuerpo";
    if (telemetry.source === "replay") return "Replay estable";
    if (telemetry.source === "mock") return "Mock estable";
    return "Tracking estable";
  }

  private setText(id: string, value: string): void {
    this.element(id).textContent = value;
  }

  private element<T extends HTMLElement = HTMLElement>(id: string): T {
    const element = this.root?.querySelector<T>(`#${id}`);
    if (!element) throw new Error(`Elemento UI faltante: ${id}`);
    return element;
  }

  private template(): string {
    return `
      <main class="experience" id="experience">
        <div class="camera-layer" id="camera-layer"><video id="camera-video" autoplay muted playsinline></video><div class="camera-wash"></div></div>
        <canvas id="stage-canvas" aria-hidden="true"></canvas>

        <section class="screen screen--onboarding is-visible" data-screen="onboarding">
          <header class="topbar">
            <div class="brand-lockup"><span class="brand-mark">HT</span><span>HUMAN TETRIS</span></div>
            <button class="icon-button" data-action="settings-open" aria-label="Abrir ajustes">⚙</button>
          </header>
          <div class="onboarding-grid">
            <div class="intro-block">
              <p class="eyebrow">PROYECTO 10 / CAMERA PLAY</p>
              <h1>Tu cuerpo<br><em>es la pieza.</em></h1>
              <p class="intro-copy">Encaja tu postura en formas que se mueven, respiran y cambian de dificultad. La cámara te ve; tú decides cómo jugar.</p>
              <div class="feature-pills"><span>5 FORMAS</span><span>30 FPS LOCAL</span><span>PRIVADO</span></div>
              <div class="launch-actions">
                <button class="button button--primary" data-action="start-camera" data-start><span class="button-icon">◉</span> Usar cámara</button>
                <button class="button button--secondary" data-action="start-replay" data-start><span class="button-icon">↻</span> Probar replay</button>
              </div>
              <button class="text-button" data-action="start-practice" data-start>Entrar en modo práctica sin límite →</button>
              <p class="onboarding-status" id="onboarding-status">Listo para empezar</p>
            </div>
            <aside class="onboarding-card">
              <div class="card-orbit orbit-one"></div><div class="card-orbit orbit-two"></div>
              <div class="mini-figure"><span class="mini-head"></span><span class="mini-line mini-shoulders"></span><span class="mini-line mini-body"></span><span class="mini-line mini-arm-left"></span><span class="mini-line mini-arm-right"></span><span class="mini-line mini-leg-left"></span><span class="mini-line mini-leg-right"></span></div>
              <div class="card-label">CUERPO DETECTADO</div>
              <div class="card-stats"><div><strong>01</strong><span>jugador</span></div><div><strong>05</strong><span>rondas</span></div><div><strong>∞</strong><span>replay</span></div></div>
              <div class="privacy-note"><span class="privacy-dot"></span><span><strong>Procesamiento local</strong><br>Los frames no salen de tu dispositivo.</span></div>
            </aside>
          </div>
          <footer class="onboarding-footer"><span>MediaPipe Pose Landmarker</span><span>Canvas 2D / Web Worker</span><span>Sin backend</span></footer>
        </section>

        <section class="screen screen--calibration" data-screen="calibration">
          <header class="topbar"><div class="brand-lockup"><span class="brand-mark">HT</span><span>CALIBRACIÓN</span></div><span class="source-label" data-source-label>REPLAY DE LANDMARKS</span></header>
          <div class="calibration-panel">
            <p class="eyebrow" id="calibration-step">PASO 01 / ENCUADRE</p>
            <h2>Haz que tu cuerpo<br><em>quepa completo.</em></h2>
            <p id="calibration-message">Colócate dentro del marco y separa un poco los brazos.</p>
            <div class="calibration-progress-row"><strong id="calibration-progress">0%</strong><span id="calibration-confidence">Buscando cuerpo completo</span></div>
            <button class="button button--primary" data-action="continue-calibration" id="continue-calibration" disabled>Esperando postura…</button>
            <button class="text-button" data-action="exit">Volver al inicio</button>
          </div>
        </section>

        <section class="screen screen--game" data-screen="game" id="game-shell">
          <header class="game-topbar">
            <div class="brand-lockup"><span class="brand-mark">HT</span><span>HUMAN TETRIS</span><small data-source-label>REPLAY DE LANDMARKS</small></div>
            <div class="hud-row"><div class="hud-pill"><span>RONDA</span><strong id="hud-round">1 / 5</strong></div><div class="hud-pill hud-pill--time"><span>TIEMPO</span><strong id="hud-time">8.0s</strong></div><div class="hud-pill"><span>PUNTOS</span><strong id="hud-score">0</strong></div><div class="hud-pill"><span>COMBO</span><strong id="hud-combo">—</strong></div></div>
            <div class="game-actions"><button class="icon-button" data-action="diagnostics" aria-label="Diagnóstico">⌁</button><button class="icon-button" data-action="pause" aria-label="Pausar">Ⅱ</button></div>
          </header>
          <div class="game-copy"><span class="phase-label" id="phase-label">OBSERVA LA FORMA</span><h2 id="shape-name">Marco abierto</h2><span id="shape-difficulty">Nivel 1</span></div>
          <div class="game-bottom"><div class="tracking-chip" id="tracking-chip" data-tracking="stable"><span class="tracking-dot"></span><span id="tracking-label">Tracking estable</span></div><p id="game-message">Memoriza el contorno y prepárate.</p><button class="text-button" data-action="exit">Salir</button></div>
          <div class="score-meter" id="score-meter" data-score-state="low"><span class="score-meter-fill"></span></div>
          <div class="pause-overlay" id="pause-overlay"><div class="pause-card"><p class="eyebrow">PAUSA</p><h2>Respira.<br><em>La pieza espera.</em></h2><button class="button button--primary" data-action="resume">Continuar</button><button class="text-button" data-action="exit">Salir de la sesión</button></div></div>
          <aside class="diagnostic-panel" id="diagnostic-panel"><strong>DIAGNÓSTICO LOCAL</strong><span id="diag-fps">0 FPS visual</span><span id="diag-inference">0 FPS visión · 0ms</span><span id="diag-confidence">0% confianza · 0% cuerpo</span><span id="diag-dropped">0 frames descartados</span></aside>
        </section>

        <section class="screen screen--results" data-screen="results">
          <header class="topbar"><div class="brand-lockup"><span class="brand-mark">HT</span><span>RESULTADO</span></div><span class="source-label" id="results-mode">Sesión de 5 rondas</span></header>
          <div class="results-grid"><div class="results-hero"><p class="eyebrow">SESIÓN COMPLETADA</p><h2 id="results-title">Pieza en movimiento</h2><div class="results-score"><strong id="results-score">0</strong><span>/ 100 media</span></div><p id="results-total">0 pts acumulados</p><p id="results-combo">0× combo máximo</p><div class="launch-actions"><button class="button button--primary" data-action="restart">Jugar otra vez</button><button class="button button--secondary" data-action="exit">Volver al inicio</button></div></div><div class="results-breakdown-card"><p class="eyebrow">LECTURA DEL ENCAJE</p><h3>¿Dónde se movió la pieza?</h3><div id="results-breakdown"></div></div></div>
        </section>

        <section class="screen screen--error" data-screen="error"><div class="error-card"><span class="error-symbol">!</span><p class="eyebrow">VISIÓN NO DISPONIBLE</p><h2>La cámara necesita<br><em>un pequeño ajuste.</em></h2><p id="error-detail">No se pudo iniciar el modelo.</p><div class="launch-actions"><button class="button button--primary" data-action="start-replay">Usar replay</button><button class="button button--secondary" data-action="exit">Volver al inicio</button></div></div></section>

        <aside class="settings-drawer" id="settings-drawer"><div class="settings-header"><div><p class="eyebrow">AJUSTES</p><h2>Hazlo tuyo.</h2></div><button class="icon-button" data-action="settings-close" aria-label="Cerrar ajustes">×</button></div><div class="settings-content">
          <label class="setting-row"><span>Tiempo por ronda <output id="time-value">8s</output></span><input type="range" min="4" max="20" step="1" value="8" data-setting="timeLimitSeconds"></label>
          <label class="setting-row"><span>Tolerancia <output id="tolerance-value">100%</output></span><input type="range" min="0.65" max="1.5" step="0.05" value="1" data-setting="tolerance"></label>
          <label class="setting-row"><span>Sensibilidad <output id="sensitivity-value">72%</output></span><input type="range" min="0.35" max="1" step="0.01" value="0.72" data-setting="sensitivity"></label>
          <label class="setting-row"><span>Suavizado <output id="smoothing-value">68%</output></span><input type="range" min="0.25" max="0.9" step="0.01" value="0.68" data-setting="smoothing"></label>
          <label class="setting-row"><span>Volumen <output id="volume-value">42%</output></span><input type="range" min="0" max="1" step="0.01" value="0.42" data-setting="volume"></label>
          <label class="setting-row"><span>Dificultad</span><select data-setting="difficulty"><option value="calm">Calma</option><option value="standard" selected>Estándar</option><option value="expert">Experta</option></select></label>
          <label class="toggle-row"><span>Espejo horizontal</span><input type="checkbox" checked data-setting="mirror"><i></i></label>
          <label class="toggle-row"><span>Audio de feedback</span><input type="checkbox" checked data-setting="audioEnabled"><i></i></label>
          <label class="toggle-row"><span>Movimiento reducido</span><input type="checkbox" data-setting="reducedMotion"><i></i></label>
          <button class="text-button" data-action="settings-reset">Restaurar valores</button>
        </div></aside>
      </main>`;
  }
}
