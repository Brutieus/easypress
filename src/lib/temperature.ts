export type TempUnit = "F" | "C";

export function fToC(f: number): number {
  return ((f - 32) * 5) / 9;
}

export function cToF(c: number): number {
  return (c * 9) / 5 + 32;
}

/** Display temperature from canonical °F storage. */
export function formatTemp(tempF: number, unit: TempUnit): string {
  if (unit === "F") {
    return `${Math.round(tempF)}°F`;
  }
  const c = fToC(tempF);
  return `${Math.round(c * 10) / 10}°C`;
}

/** Convert user input into canonical °F for storage. */
export function toCanonicalF(value: number, unit: TempUnit): number {
  if (unit === "F") return value;
  return Math.round(cToF(value) * 10) / 10;
}

/** Convert stored °F into the unit shown in forms. */
export function fromCanonicalF(tempF: number, unit: TempUnit): number {
  if (unit === "F") return tempF;
  return Math.round(fToC(tempF) * 10) / 10;
}
