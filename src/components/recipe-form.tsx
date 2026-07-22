"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Recipe } from "@/lib/db/schema";
import { fromCanonicalF, toCanonicalF, type TempUnit } from "@/lib/temperature";
import { Button, FieldError, Input, Label, Select, Textarea } from "./ui";
import { TempToggle, useTempUnit } from "./temp-toggle";
import { MediaUploader } from "./media-uploader";
import { cn } from "@/lib/utils";

export type PublishableCompany = {
  organizationId: string;
  organizationName: string;
};

type Props = {
  mode: "create" | "edit";
  recipe?: Recipe;
  mediaUsedBytes?: number;
  mediaCount?: number;
  /** Companies where user is member/owner (create only) */
  publishableCompanies?: PublishableCompany[];
};

export function RecipeForm({
  mode,
  recipe,
  mediaUsedBytes = 0,
  mediaCount = 0,
  publishableCompanies = [],
}: Props) {
  const router = useRouter();
  const { unit, setUnit } = useTempUnit("F");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState(recipe?.title ?? "");
  const [processType, setProcessType] = useState(recipe?.processType ?? "dtf");
  const [substrate, setSubstrate] = useState(recipe?.substrate ?? "");
  const [brandSku, setBrandSku] = useState(recipe?.brandSku ?? "");
  const [tempDisplay, setTempDisplay] = useState(() =>
    recipe ? String(fromCanonicalF(recipe.temperatureF, "F")) : "320",
  );
  const [pressure, setPressure] = useState(recipe?.pressure ?? "medium");
  const [peelType, setPeelType] = useState(recipe?.peelType ?? "cold");
  const [needsPrepress, setNeedsPrepress] = useState(
    recipe?.needsPrepress ?? false,
  );
  const [prepressSeconds, setPrepressSeconds] = useState(
    recipe?.prepressSeconds != null ? String(recipe.prepressSeconds) : "5",
  );
  const [pressSeconds, setPressSeconds] = useState(
    recipe?.pressSeconds != null ? String(recipe.pressSeconds) : "15",
  );
  const [needsSecondPress, setNeedsSecondPress] = useState(
    recipe?.needsSecondPress ?? false,
  );
  const [secondPressSeconds, setSecondPressSeconds] = useState(
    recipe?.secondPressSeconds != null
      ? String(recipe.secondPressSeconds)
      : "10",
  );
  const [protectiveSheetNotes, setProtectiveSheetNotes] = useState(
    recipe?.protectiveSheetNotes ?? "",
  );
  const [notes, setNotes] = useState(recipe?.notes ?? "");

  const [savePrivate, setSavePrivate] = useState(true);
  const [selectedOrgs, setSelectedOrgs] = useState<string[]>([]);

  function handleUnitChange(next: TempUnit) {
    const n = Number(tempDisplay);
    if (!Number.isNaN(n)) {
      const asF = toCanonicalF(n, unit);
      setTempDisplay(String(fromCanonicalF(asF, next)));
    }
    setUnit(next);
  }

  function toggleOrg(id: string) {
    setSelectedOrgs((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function selectAllOrgs() {
    setSelectedOrgs(publishableCompanies.map((c) => c.organizationId));
    setSavePrivate(false);
  }

  const heading = mode === "create" ? "New press recipe" : "Edit recipe";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    if (mode === "create" && !savePrivate && selectedOrgs.length === 0) {
      setError("Choose Private and/or at least one company.");
      setSaving(false);
      return;
    }

    const temperatureF = toCanonicalF(Number(tempDisplay), unit);
    const body: Record<string, unknown> = {
      title,
      processType,
      substrate,
      brandSku,
      temperatureF,
      pressure,
      peelType,
      needsPrepress,
      prepressSeconds: needsPrepress ? Number(prepressSeconds) : null,
      pressSeconds: Number(pressSeconds),
      needsSecondPress,
      secondPressSeconds: needsSecondPress ? Number(secondPressSeconds) : null,
      protectiveSheetNotes,
      notes,
    };

    if (mode === "create") {
      body.savePrivate = savePrivate;
      body.organizationIds = selectedOrgs;
    }

    try {
      const url =
        mode === "edit" && recipe
          ? `/api/recipes/${recipe.id}`
          : "/api/recipes";
      const res = await fetch(url, {
        method: mode === "edit" ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save recipe.");
        setSaving(false);
        return;
      }
      const id = (data.recipe?.id ?? data.recipes?.[0]?.id) as string;
      const count = data.recipes?.length ?? 1;
      router.push(`/app/recipes/${id}`);
      router.refresh();
      if (count > 1) {
        // brief notice via query not needed — detail page is enough
      }
    } catch {
      setError("Network error. Try again.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            {heading}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Capture the exact heat-press settings your team can trust on the
            floor.
          </p>
        </div>
        <TempToggle unit={unit} onChange={handleUnitChange} />
      </div>

      {mode === "create" ? (
        <section className="space-y-4 rounded-2xl border border-white/10 bg-zinc-900/50 p-5">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Save to
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Private recipes are only visible to you. Company recipes are shared
              with that shop’s library.
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-zinc-950/40 px-4 py-3">
            <input
              type="checkbox"
              className="mt-1 size-4 rounded border-white/20 bg-zinc-900 text-violet-500 focus:ring-violet-400"
              checked={savePrivate}
              onChange={(e) => setSavePrivate(e.target.checked)}
            />
            <span>
              <span className="block text-sm font-medium text-zinc-100">
                Private
              </span>
              <span className="text-xs text-zinc-500">Only you can see this</span>
            </span>
          </label>

          {publishableCompanies.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-zinc-300">Companies</p>
                <button
                  type="button"
                  className="text-xs text-orange-300 hover:text-orange-200"
                  onClick={selectAllOrgs}
                >
                  Select all
                </button>
              </div>
              <div className="space-y-2">
                {publishableCompanies.map((c) => {
                  const checked = selectedOrgs.includes(c.organizationId);
                  return (
                    <label
                      key={c.organizationId}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition",
                        checked
                          ? "border-orange-400/40 bg-orange-500/10"
                          : "border-white/10 bg-zinc-950/40",
                      )}
                    >
                      <input
                        type="checkbox"
                        className="size-4 rounded border-white/20 bg-zinc-900 text-orange-500 focus:ring-orange-400"
                        checked={checked}
                        onChange={() => toggleOrg(c.organizationId)}
                      />
                      <span className="text-sm text-zinc-100">
                        {c.organizationName}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-sm text-zinc-500">
              You’re not a member/owner of any company yet — this will save as
              private. Join or create a company in Settings to publish to a shop.
            </p>
          )}
        </section>
      ) : null}

      <section className="grid gap-5 rounded-2xl border border-white/10 bg-zinc-900/50 p-5 md:grid-cols-2">
        <div className="md:col-span-2">
          <Label htmlFor="title">Title *</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Gildan 5000 White Tee — DTF"
            required
          />
        </div>

        <div>
          <Label htmlFor="processType">Process type *</Label>
          <Select
            id="processType"
            value={processType}
            onChange={(e) =>
              setProcessType(e.target.value as "sublimation" | "dtf" | "other")
            }
          >
            <option value="dtf">DTF</option>
            <option value="sublimation">Sublimation</option>
            <option value="other">Other</option>
          </Select>
        </div>

        <div>
          <Label htmlFor="substrate">Substrate / material</Label>
          <Input
            id="substrate"
            value={substrate}
            onChange={(e) => setSubstrate(e.target.value)}
            placeholder="T-shirt, mug, tumbler…"
          />
        </div>

        <div className="md:col-span-2">
          <Label htmlFor="brandSku">Brand / SKU</Label>
          <Input
            id="brandSku"
            value={brandSku}
            onChange={(e) => setBrandSku(e.target.value)}
            placeholder="Gildan 5000"
          />
        </div>
      </section>

      <section className="grid gap-5 rounded-2xl border border-white/10 bg-zinc-900/50 p-5 md:grid-cols-2">
        <div>
          <Label htmlFor="temp">Temperature (°{unit}) *</Label>
          <Input
            id="temp"
            type="number"
            step="0.1"
            value={tempDisplay}
            onChange={(e) => setTempDisplay(e.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="pressure">Pressure *</Label>
          <Select
            id="pressure"
            value={pressure}
            onChange={(e) =>
              setPressure(e.target.value as "light" | "medium" | "firm")
            }
          >
            <option value="light">Light</option>
            <option value="medium">Medium</option>
            <option value="firm">Firm</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="peel">Peel type *</Label>
          <Select
            id="peel"
            value={peelType}
            onChange={(e) =>
              setPeelType(e.target.value as "hot" | "warm" | "cold" | "n/a")
            }
          >
            <option value="hot">Hot</option>
            <option value="warm">Warm</option>
            <option value="cold">Cold</option>
            <option value="n/a">N/A</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="pressSeconds">Initial press (seconds) *</Label>
          <Input
            id="pressSeconds"
            type="number"
            min="0.1"
            step="0.1"
            value={pressSeconds}
            onChange={(e) => setPressSeconds(e.target.value)}
            required
          />
        </div>

        <div className="rounded-xl border border-white/10 bg-zinc-950/40 p-4 md:col-span-2">
          <label className="flex items-center gap-3 text-sm text-zinc-200">
            <input
              type="checkbox"
              className="size-4 rounded border-white/20 bg-zinc-900 text-orange-500 focus:ring-orange-400"
              checked={needsPrepress}
              onChange={(e) => setNeedsPrepress(e.target.checked)}
            />
            Needs pre-press
          </label>
          {needsPrepress && (
            <div className="mt-3 max-w-xs">
              <Label htmlFor="prepressSeconds">
                Pre-press duration (seconds)
              </Label>
              <Input
                id="prepressSeconds"
                type="number"
                min="0.1"
                step="0.1"
                value={prepressSeconds}
                onChange={(e) => setPrepressSeconds(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-zinc-950/40 p-4 md:col-span-2">
          <label className="flex items-center gap-3 text-sm text-zinc-200">
            <input
              type="checkbox"
              className="size-4 rounded border-white/20 bg-zinc-900 text-orange-500 focus:ring-orange-400"
              checked={needsSecondPress}
              onChange={(e) => setNeedsSecondPress(e.target.checked)}
            />
            Needs second press
          </label>
          {needsSecondPress && (
            <div className="mt-3 max-w-xs">
              <Label htmlFor="secondPressSeconds">
                Second press duration (seconds)
              </Label>
              <Input
                id="secondPressSeconds"
                type="number"
                min="0.1"
                step="0.1"
                value={secondPressSeconds}
                onChange={(e) => setSecondPressSeconds(e.target.value)}
              />
            </div>
          )}
        </div>
      </section>

      <section className="grid gap-5 rounded-2xl border border-white/10 bg-zinc-900/50 p-5">
        <div>
          <Label htmlFor="protective">Protective sheet notes</Label>
          <Input
            id="protective"
            value={protectiveSheetNotes}
            onChange={(e) => setProtectiveSheetNotes(e.target.value)}
            placeholder="Butcher paper, teflon sheet…"
          />
        </div>
        <div>
          <Label htmlFor="notes">Notes / tips</Label>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Peel slow from corner, flip after first press…"
          />
        </div>
      </section>

      {mode === "edit" && recipe && (
        <MediaUploader
          recipeId={recipe.id}
          initialUsedBytes={mediaUsedBytes}
          initialCount={mediaCount}
        />
      )}

      <FieldError message={error} />

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={saving} size="lg">
          {saving
            ? "Saving…"
            : mode === "create"
              ? "Create recipe"
              : "Save changes"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={() => router.back()}
        >
          Cancel
        </Button>
      </div>

      {mode === "create" && (
        <p className="text-sm text-zinc-500">
          After creating, you can upload photos and short videos on the recipe
          page (250 MB max per recipe).
        </p>
      )}
    </form>
  );
}
