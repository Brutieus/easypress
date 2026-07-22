"use client";

import { useEffect, useState } from "react";
import type { TempUnit } from "@/lib/temperature";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "presslog-temp-unit";

export function useTempUnit(defaultUnit: TempUnit = "F") {
  const [unit, setUnit] = useState<TempUnit>(defaultUnit);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as TempUnit | null;
    if (saved === "F" || saved === "C") setUnit(saved);
    setReady(true);
  }, []);

  function update(next: TempUnit) {
    setUnit(next);
    localStorage.setItem(STORAGE_KEY, next);
  }

  return { unit, setUnit: update, ready };
}

export function TempToggle({
  unit,
  onChange,
  className,
}: {
  unit: TempUnit;
  onChange: (unit: TempUnit) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex rounded-xl bg-zinc-950/70 p-1 ring-1 ring-white/10",
        className,
      )}
      role="group"
      aria-label="Temperature unit"
    >
      {(["F", "C"] as const).map((u) => (
        <button
          key={u}
          type="button"
          // Prevent password-manager / form-filler extensions from tagging these
          data-1p-ignore
          data-lpignore="true"
          data-form-type="other"
          onClick={() => onChange(u)}
          className={cn(
            "min-w-11 rounded-lg px-3 py-1.5 text-sm font-semibold transition",
            unit === u
              ? "bg-orange-500 text-white shadow"
              : "text-zinc-400 hover:text-white",
          )}
        >
          °{u}
        </button>
      ))}
    </div>
  );
}
