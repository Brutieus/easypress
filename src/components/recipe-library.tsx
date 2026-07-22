"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import type { RecipeListItem } from "@/lib/recipes";
import {
  formatSeconds,
  peelLabel,
  pressureLabel,
  processLabel,
} from "@/lib/recipe-labels";
import { formatTemp, type TempUnit } from "@/lib/temperature";
import { Badge, Button, Card, Input, Select } from "./ui";
import { TempToggle, useTempUnit } from "./temp-toggle";
import { Plus, Search, Flame, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export function RecipeLibrary({
  recipes,
  canCreate = true,
  filterOptions = [],
}: {
  recipes: RecipeListItem[];
  canCreate?: boolean;
  filterOptions?: { id: string; label: string }[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const { unit, setUnit } = useTempUnit("F");
  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [process, setProcess] = useState(searchParams.get("process") ?? "all");
  const [scope, setScope] = useState(searchParams.get("scope") ?? "all");

  function applyFilters(nextQ: string, nextProcess: string, nextScope: string) {
    const params = new URLSearchParams();
    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextProcess !== "all") params.set("process", nextProcess);
    if (nextScope !== "all") params.set("scope", nextScope);
    startTransition(() => {
      router.push(`/app?${params.toString()}`);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Recipes
          </h1>
          <p className="mt-1 text-zinc-400">
            Private recipes and every company library you can access.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <TempToggle unit={unit} onChange={setUnit} />
          {canCreate ? (
            <Button href="/app/recipes/new" size="lg">
              <Plus className="size-4" />
              New recipe
            </Button>
          ) : null}
        </div>
      </div>

      <Card className="space-y-3 p-4">
        <form
          className="grid gap-3 md:grid-cols-[1fr_160px_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            applyFilters(q, process, scope);
          }}
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
            <Input
              className="pl-10"
              placeholder="Search title, brand, substrate, notes…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select
            value={process}
            onChange={(e) => {
              setProcess(e.target.value);
              applyFilters(q, e.target.value, scope);
            }}
          >
            <option value="all">All processes</option>
            <option value="dtf">DTF</option>
            <option value="sublimation">Sublimation</option>
            <option value="other">Other</option>
          </Select>
          <Button type="submit" variant="secondary" disabled={pending}>
            Search
          </Button>
        </form>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: "All" },
            { id: "private", label: "Private" },
            ...filterOptions,
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setScope(f.id);
                applyFilters(q, process, f.id);
              }}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition ring-1",
                scope === f.id
                  ? "bg-orange-500/20 text-orange-100 ring-orange-400/40"
                  : "bg-white/5 text-zinc-400 ring-white/10 hover:text-white",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </Card>

      {recipes.length === 0 ? (
        <Card className="flex flex-col items-center gap-4 px-6 py-16 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-orange-500/15 text-orange-300">
            <Flame className="size-7" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-white">No recipes yet</h2>
            <p className="mt-1 max-w-md text-zinc-400">
              Add a private recipe for yourself, or publish to a company library
              if you’re a member or owner.
            </p>
          </div>
          {canCreate ? (
            <Button href="/app/recipes/new" size="lg">
              <Plus className="size-4" />
              Create first recipe
            </Button>
          ) : null}
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {recipes.map((r) => (
            <RecipeCard key={r.id} recipe={r} unit={unit} />
          ))}
        </div>
      )}
    </div>
  );
}

function RecipeCard({
  recipe,
  unit,
}: {
  recipe: RecipeListItem;
  unit: TempUnit;
}) {
  return (
    <Link href={`/app/recipes/${recipe.id}`} className="group block">
      <Card className="relative h-full p-5 transition group-hover:border-orange-400/30 group-hover:bg-zinc-900">
        <ScopeTag
          scope={recipe.scope}
          organizationName={recipe.organizationName}
          className="absolute right-3 top-3"
        />
        <div className="mb-3 flex flex-wrap gap-2 pr-20">
          <Badge className="bg-orange-500/15 text-orange-200 ring-orange-400/20">
            {processLabel(recipe.processType)}
          </Badge>
          {recipe.substrate ? <Badge>{recipe.substrate}</Badge> : null}
        </div>
        <h2 className="text-lg font-semibold text-white group-hover:text-orange-100">
          {recipe.title}
        </h2>
        {recipe.brandSku ? (
          <p className="mt-1 text-sm text-zinc-500">{recipe.brandSku}</p>
        ) : null}
        <div className="mt-5 grid grid-cols-3 gap-2">
          <MiniStat label="Temp" value={formatTemp(recipe.temperatureF, unit)} />
          <MiniStat label="Press" value={formatSeconds(recipe.pressSeconds)} />
          <MiniStat label="Peel" value={peelLabel(recipe.peelType)} />
        </div>
        <p className="mt-4 text-xs text-zinc-500">
          {pressureLabel(recipe.pressure)} pressure
          {recipe.needsPrepress ? " · pre-press" : ""}
          {recipe.needsSecondPress ? " · 2nd press" : ""}
        </p>
      </Card>
    </Link>
  );
}

export function ScopeTag({
  scope,
  organizationName,
  className,
}: {
  scope: "private" | "company";
  organizationName: string | null;
  className?: string;
}) {
  if (scope === "private") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full bg-violet-500/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-violet-200 ring-1 ring-violet-400/30",
          className,
        )}
      >
        <Lock className="size-3" />
        Private
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex max-w-[9rem] truncate rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-100 ring-1 ring-sky-400/25",
        className,
      )}
      title={organizationName ?? "Company"}
    >
      {organizationName ?? "Company"}
    </span>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-zinc-950/60 px-2 py-2 text-center ring-1 ring-white/5">
      <div className="text-[10px] uppercase tracking-wider text-zinc-500">
        {label}
      </div>
      <div className="truncate text-sm font-semibold text-zinc-100">{value}</div>
    </div>
  );
}
