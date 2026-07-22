"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { MediaAsset, Recipe } from "@/lib/db/schema";
import {
  formatSeconds,
  peelLabel,
  pressureLabel,
  processLabel,
} from "@/lib/recipe-labels";
import { formatTemp } from "@/lib/temperature";
import { formatBytes } from "@/lib/utils";
import { MEDIA_LIMITS } from "@/lib/media-limits";
import { Badge, Button, Card } from "./ui";
import { TempToggle, useTempUnit } from "./temp-toggle";
import { MediaUploader } from "./media-uploader";
import { ScopeTag } from "./recipe-library";
import {
  ArrowLeft,
  Clock3,
  Copy,
  Flame,
  Hand,
  Layers,
  Pencil,
  Trash2,
} from "lucide-react";

export function RecipeDetailClient({
  recipe,
  media,
  scope = "company",
  organizationName = null,
  canEdit = false,
  canDelete = false,
  canRequestDelete = false,
  canManageMedia = false,
  deletePending = false,
}: {
  recipe: Recipe;
  media: MediaAsset[];
  scope?: "private" | "company";
  organizationName?: string | null;
  canEdit?: boolean;
  canDelete?: boolean;
  canRequestDelete?: boolean;
  canManageMedia?: boolean;
  deletePending?: boolean;
}) {
  const router = useRouter();
  const { unit, setUnit } = useTempUnit("F");
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [pending, setPending] = useState(deletePending);
  const usedBytes = media.reduce((s, m) => s + m.sizeBytes, 0);

  async function copySummary() {
    const lines = [
      recipe.title,
      `${processLabel(recipe.processType)} · ${recipe.substrate || "—"} · ${recipe.brandSku || "—"}`,
      `Temp: ${formatTemp(recipe.temperatureF, unit)}`,
      `Pressure: ${pressureLabel(recipe.pressure)}`,
      `Peel: ${peelLabel(recipe.peelType)}`,
      recipe.needsPrepress
        ? `Pre-press: ${formatSeconds(recipe.prepressSeconds)}`
        : "Pre-press: no",
      `Press: ${formatSeconds(recipe.pressSeconds)}`,
      recipe.needsSecondPress
        ? `Second press: ${formatSeconds(recipe.secondPressSeconds)}`
        : "Second press: no",
      recipe.protectiveSheetNotes
        ? `Protective: ${recipe.protectiveSheetNotes}`
        : null,
      recipe.notes ? `Notes: ${recipe.notes}` : null,
    ].filter(Boolean);

    await navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function onDelete() {
    if (!confirm("Delete this recipe and all its media?")) return;
    setDeleting(true);
    const res = await fetch(`/api/recipes/${recipe.id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/app");
      router.refresh();
    } else {
      setDeleting(false);
      const data = await res.json().catch(() => ({}));
      alert(data.error || "Could not delete recipe.");
    }
  }

  async function onRequestDelete() {
    const note = window.prompt("Optional note for the owner:") ?? "";
    setRequesting(true);
    const res = await fetch(`/api/recipes/${recipe.id}/delete-request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Could not request delete.");
      setRequesting(false);
      return;
    }
    setPending(true);
    setRequesting(false);
    router.refresh();
  }

  async function deleteMedia(id: string) {
    if (!confirm("Remove this file?")) return;
    await fetch(`/api/media/${id}`, { method: "DELETE" });
    router.refresh();
  }

  const timeline = [
    recipe.needsPrepress
      ? { label: "Pre-press", time: formatSeconds(recipe.prepressSeconds) }
      : null,
    { label: "Press", time: formatSeconds(recipe.pressSeconds) },
    recipe.needsSecondPress
      ? { label: "2nd press", time: formatSeconds(recipe.secondPressSeconds) }
      : null,
  ].filter(Boolean) as { label: string; time: string }[];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/app"
          className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white"
        >
          <ArrowLeft className="size-4" />
          Back to recipes
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <TempToggle unit={unit} onChange={setUnit} />
          <Button variant="secondary" size="sm" onClick={() => void copySummary()}>
            <Copy className="size-4" />
            {copied ? "Copied" : "Copy settings"}
          </Button>
          {canEdit ? (
            <Button
              href={`/app/recipes/${recipe.id}/edit`}
              variant="secondary"
              size="sm"
            >
              <Pencil className="size-4" />
              Edit
            </Button>
          ) : null}
          {canDelete ? (
            <Button
              variant="danger"
              size="sm"
              disabled={deleting}
              onClick={() => void onDelete()}
            >
              <Trash2 className="size-4" />
              Delete
            </Button>
          ) : null}
          {canRequestDelete && !pending ? (
            <Button
              variant="danger"
              size="sm"
              disabled={requesting}
              onClick={() => void onRequestDelete()}
            >
              <Trash2 className="size-4" />
              Request delete
            </Button>
          ) : null}
          {pending ? (
            <span className="rounded-full bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 ring-1 ring-amber-400/20">
              Delete requested — waiting for owner
            </span>
          ) : null}
        </div>
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge className="bg-orange-500/15 text-orange-200 ring-orange-400/20">
            {processLabel(recipe.processType)}
          </Badge>
          {recipe.substrate ? <Badge>{recipe.substrate}</Badge> : null}
          {recipe.brandSku ? <Badge>{recipe.brandSku}</Badge> : null}
          <ScopeTag scope={scope} organizationName={organizationName} />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
          {recipe.title}
        </h1>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          icon={<Flame className="size-5" />}
          label="Temperature"
          value={formatTemp(recipe.temperatureF, unit)}
          accent
        />
        <StatCard
          icon={<Layers className="size-5" />}
          label="Pressure"
          value={pressureLabel(recipe.pressure)}
        />
        <StatCard
          icon={<Hand className="size-5" />}
          label="Peel"
          value={peelLabel(recipe.peelType)}
        />
        <StatCard
          icon={<Clock3 className="size-5" />}
          label="Main press"
          value={formatSeconds(recipe.pressSeconds)}
        />
      </div>

      <Card className="p-5">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Press timeline
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {timeline.map((step, i) => (
            <div key={step.label} className="flex items-center gap-2">
              <div className="rounded-xl bg-zinc-950/70 px-4 py-3 ring-1 ring-white/10">
                <div className="text-xs uppercase tracking-wide text-zinc-500">
                  {step.label}
                </div>
                <div className="text-xl font-semibold text-white">{step.time}</div>
              </div>
              {i < timeline.length - 1 && (
                <div className="text-zinc-600">→</div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {(recipe.protectiveSheetNotes || recipe.notes) && (
        <div className="grid gap-4 md:grid-cols-2">
          {recipe.protectiveSheetNotes ? (
            <Card className="p-5">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Protective sheet
              </h2>
              <p className="text-zinc-100">{recipe.protectiveSheetNotes}</p>
            </Card>
          ) : null}
          {recipe.notes ? (
            <Card className="p-5">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-400">
                Notes / tips
              </h2>
              <p className="whitespace-pre-wrap text-zinc-100">{recipe.notes}</p>
            </Card>
          ) : null}
        </div>
      )}

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-white">Reference media</h2>
            <p className="text-sm text-zinc-400">
              {formatBytes(usedBytes)} / {formatBytes(MEDIA_LIMITS.totalPerRecipeBytes)} used
            </p>
          </div>
        </div>

        {media.length === 0 ? (
          <Card className="p-8 text-center text-zinc-400">
            No photos or videos yet. Upload a couple of reference shots or a short clip.
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {media.map((m) => (
              <Card key={m.id} className="overflow-hidden">
                {m.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/api/media/${m.id}/file`}
                    alt={m.fileName}
                    className="aspect-video w-full object-cover bg-zinc-950"
                  />
                ) : (
                  <video
                    src={`/api/media/${m.id}/file`}
                    controls
                    className="aspect-video w-full bg-black"
                  />
                )}
                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-zinc-200">{m.fileName}</p>
                    <p className="text-xs text-zinc-500">
                      {m.kind} · {formatBytes(m.sizeBytes)}
                    </p>
                  </div>
                  {canManageMedia ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void deleteMedia(m.id)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        )}

        {canManageMedia ? (
          <MediaUploader
            recipeId={recipe.id}
            initialUsedBytes={usedBytes}
            initialCount={media.length}
          />
        ) : null}
      </section>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <Card
      className={
        accent
          ? "border-orange-400/30 bg-gradient-to-br from-orange-500/20 to-zinc-900/70 p-4"
          : "p-4"
      }
    >
      <div className="mb-3 flex items-center gap-2 text-zinc-400">
        {icon}
        <span className="text-xs font-semibold uppercase tracking-wider">
          {label}
        </span>
      </div>
      <div className="text-2xl font-semibold tracking-tight text-white md:text-3xl">
        {value}
      </div>
    </Card>
  );
}
