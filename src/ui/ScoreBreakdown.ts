import type { PoseSimilarityResult } from "../core/types";
import { clamp } from "../utils/math";

function scoreClass(score: number): string {
  if (score >= 78) return "high";
  if (score >= 56) return "medium";
  return "low";
}

export function renderScoreBreakdown(container: HTMLElement, similarity: PoseSimilarityResult | null): void {
  if (!similarity) {
    container.innerHTML = '<p class="empty-breakdown">No hubo suficientes landmarks para explicar esta ronda.</p>';
    return;
  }
  const rows = Object.values(similarity.breakdown).map((group) => {
    const score = Math.round(group.score);
    const width = clamp(score, 4, 100);
    return `<div class="breakdown-row">
      <div class="breakdown-label"><span>${group.label}</span><strong>${score}</strong></div>
      <div class="breakdown-track"><span class="breakdown-fill ${scoreClass(score)}" style="width:${width}%"></span></div>
      <small>${group.coverage < 0.7 ? "Visibilidad parcial" : score >= 78 ? "Dentro de la guía" : "Ajuste pendiente"}</small>
    </div>`;
  }).join("");
  container.innerHTML = `${rows}<p class="breakdown-note">${similarity.mainIssue}</p>`;
}
