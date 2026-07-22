import type { Recipe } from "./db/schema";

export function formatSeconds(seconds: number | null | undefined): string {
  if (seconds == null) return "—";
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return s === 0 ? `${m}m` : `${m}m ${s}s`;
}

export function processLabel(type: Recipe["processType"]) {
  switch (type) {
    case "sublimation":
      return "Sublimation";
    case "dtf":
      return "DTF";
    default:
      return "Other";
  }
}

export function pressureLabel(p: Recipe["pressure"]) {
  return p.charAt(0).toUpperCase() + p.slice(1);
}

export function peelLabel(p: Recipe["peelType"]) {
  if (p === "n/a") return "N/A";
  return p.charAt(0).toUpperCase() + p.slice(1);
}
