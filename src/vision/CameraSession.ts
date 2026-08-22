import { CAMERA_CONFIG } from "../core/config";
import type { AppSettings } from "../core/types";

export class CameraSession {
  private stream: MediaStream | null = null;

  public async start(video: HTMLVideoElement, settings: AppSettings): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Este navegador no expone getUserMedia.");
    }
    const config = CAMERA_CONFIG[settings.resolution];
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: config.width, max: 1280 },
        height: { ideal: config.height, max: 960 },
        frameRate: { ideal: config.frameRate, max: 30 },
      },
    });
    video.muted = true;
    video.playsInline = true;
    video.srcObject = this.stream;
    await video.play();
  }

  public stop(video: HTMLVideoElement | null): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (video) {
      video.pause();
      video.srcObject = null;
    }
  }

  public get active(): boolean {
    return Boolean(this.stream?.getVideoTracks().some((track) => track.readyState === "live"));
  }
}
