import { and, asc, eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { execute, selectMany, selectOne } from "./db/ops";
import type { MediaAsset, Organization, Recipe, Role } from "./db/schema";
import { listUserMemberships } from "./companies";
import { normalizeRole } from "./permissions";

export type RecipeInput = {
  title: string;
  processType: "sublimation" | "dtf" | "other";
  substrate: string;
  brandSku: string;
  temperatureF: number;
  pressure: "light" | "medium" | "firm";
  peelType: "hot" | "warm" | "cold" | "n/a";
  needsPrepress: boolean;
  prepressSeconds: number | null;
  pressSeconds: number;
  needsSecondPress: boolean;
  secondPressSeconds: number | null;
  protectiveSheetNotes: string;
  notes: string;
};

export type RecipeListItem = Recipe & {
  scope: "private" | "company";
  organizationName: string | null;
};

export function isPrivateRecipe(recipe: Recipe): boolean {
  return recipe.organizationId == null;
}

export async function getRecipeById(id: string): Promise<Recipe | undefined> {
  const db = getDb();
  return selectOne<Recipe>(
    db.select().from(schema.recipes).where(eq(schema.recipes.id, id)),
  );
}

export async function userOrgIds(userId: string): Promise<string[]> {
  const memberships = await listUserMemberships(userId);
  return memberships.map((m) => m.organizationId);
}

export async function roleInOrg(
  userId: string,
  organizationId: string | null,
): Promise<Role | null> {
  if (!organizationId) return null;
  const memberships = await listUserMemberships(userId);
  const m = memberships.find((x) => x.organizationId === organizationId);
  return m ? normalizeRole(m.role) : null;
}

export async function canViewRecipe(
  userId: string,
  recipe: Recipe,
): Promise<boolean> {
  if (isPrivateRecipe(recipe)) {
    return recipe.createdBy === userId;
  }
  const ids = await userOrgIds(userId);
  return ids.includes(recipe.organizationId!);
}

export async function canEditRecipe(
  userId: string,
  recipe: Recipe,
): Promise<boolean> {
  if (isPrivateRecipe(recipe)) {
    return recipe.createdBy === userId;
  }
  const role = await roleInOrg(userId, recipe.organizationId);
  return role === "owner" || role === "member";
}

export async function canDeleteRecipeImmediate(
  userId: string,
  recipe: Recipe,
): Promise<boolean> {
  if (isPrivateRecipe(recipe)) {
    return recipe.createdBy === userId;
  }
  return (await roleInOrg(userId, recipe.organizationId)) === "owner";
}

export async function canRequestDeleteRecipe(
  userId: string,
  recipe: Recipe,
): Promise<boolean> {
  if (isPrivateRecipe(recipe)) return false;
  return (await roleInOrg(userId, recipe.organizationId)) === "member";
}

export async function canManageRecipeMedia(
  userId: string,
  recipe: Recipe,
): Promise<boolean> {
  return canEditRecipe(userId, recipe);
}

export async function listRecipesForUser(
  userId: string,
  opts?: { query?: string; processType?: string; scope?: string },
): Promise<RecipeListItem[]> {
  const db = getDb();
  const memberships = await listUserMemberships(userId);
  const orgIds = memberships.map((m) => m.organizationId);
  const scope = opts?.scope ?? "all";

  const rows = await selectMany<Recipe>(db.select().from(schema.recipes));

  let filtered = rows.filter((r) => {
    if (isPrivateRecipe(r)) {
      if (r.createdBy !== userId) return false;
      if (scope === "all" || scope === "private") return true;
      return false;
    }
    if (!orgIds.includes(r.organizationId!)) return false;
    if (scope === "all") return true;
    if (scope === "private") return false;
    return r.organizationId === scope;
  });

  if (opts?.processType && opts.processType !== "all") {
    filtered = filtered.filter((r) => r.processType === opts.processType);
  }

  if (opts?.query?.trim()) {
    const q = opts.query.trim().toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.brandSku.toLowerCase().includes(q) ||
        r.substrate.toLowerCase().includes(q) ||
        r.notes.toLowerCase().includes(q),
    );
  }

  filtered.sort(
    (a, b) =>
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );

  const orgNameById = new Map(
    memberships.map((m) => [m.organizationId, m.organizationName]),
  );

  for (const id of orgIds) {
    if (!orgNameById.has(id)) {
      const org = await selectOne<Organization>(
        db
          .select()
          .from(schema.organizations)
          .where(eq(schema.organizations.id, id)),
      );
      if (org) orgNameById.set(id, org.name);
    }
  }

  return filtered.map((r) => ({
    ...r,
    scope: isPrivateRecipe(r) ? ("private" as const) : ("company" as const),
    organizationName: isPrivateRecipe(r)
      ? null
      : (orgNameById.get(r.organizationId!) ?? "Company"),
  }));
}

export async function getRecipeForOrg(id: string, organizationId: string) {
  const db = getDb();
  return selectOne<Recipe>(
    db
      .select()
      .from(schema.recipes)
      .where(
        and(
          eq(schema.recipes.id, id),
          eq(schema.recipes.organizationId, organizationId),
        ),
      ),
  );
}

export async function getMediaForRecipe(recipeId: string) {
  const db = getDb();
  return selectMany<MediaAsset>(
    db
      .select()
      .from(schema.mediaAssets)
      .where(eq(schema.mediaAssets.recipeId, recipeId))
      .orderBy(
        asc(schema.mediaAssets.sortOrder),
        asc(schema.mediaAssets.createdAt),
      ),
  );
}

export async function recipeMediaTotalBytes(recipeId: string) {
  const media = await getMediaForRecipe(recipeId);
  return media.reduce((sum, m) => sum + m.sizeBytes, 0);
}

export async function createRecipe(
  organizationId: string | null,
  userId: string,
  input: RecipeInput,
): Promise<Recipe> {
  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date();
  await execute(
    db.insert(schema.recipes).values({
      id,
      organizationId,
      title: input.title.trim(),
      processType: input.processType,
      substrate: input.substrate.trim(),
      brandSku: input.brandSku.trim(),
      temperatureF: input.temperatureF,
      pressure: input.pressure,
      peelType: input.peelType,
      needsPrepress: input.needsPrepress,
      prepressSeconds: input.needsPrepress ? input.prepressSeconds : null,
      pressSeconds: input.pressSeconds,
      needsSecondPress: input.needsSecondPress,
      secondPressSeconds: input.needsSecondPress
        ? input.secondPressSeconds
        : null,
      protectiveSheetNotes: input.protectiveSheetNotes.trim(),
      notes: input.notes.trim(),
      createdBy: userId,
      createdAt: now,
      updatedAt: now,
    }),
  );
  return (await getRecipeById(id))!;
}

export async function createRecipesForTargets(
  userId: string,
  input: RecipeInput,
  targets: { private: boolean; organizationIds: string[] },
): Promise<Recipe[]> {
  const memberships = await listUserMemberships(userId);
  const publishable = new Set(
    memberships
      .filter((m) => {
        const role = normalizeRole(m.role);
        return role === "owner" || role === "member";
      })
      .map((m) => m.organizationId),
  );

  const created: Recipe[] = [];

  if (targets.private) {
    created.push(await createRecipe(null, userId, input));
  }

  for (const orgId of targets.organizationIds) {
    if (!publishable.has(orgId)) {
      throw new Error("You cannot publish to one of the selected companies.");
    }
    created.push(await createRecipe(orgId, userId, input));
  }

  if (created.length === 0) {
    throw new Error("Select Private and/or at least one company.");
  }

  return created;
}

export async function updateRecipe(
  id: string,
  input: RecipeInput,
): Promise<Recipe | null> {
  const db = getDb();
  const existing = await getRecipeById(id);
  if (!existing) return null;

  await execute(
    db
      .update(schema.recipes)
      .set({
        title: input.title.trim(),
        processType: input.processType,
        substrate: input.substrate.trim(),
        brandSku: input.brandSku.trim(),
        temperatureF: input.temperatureF,
        pressure: input.pressure,
        peelType: input.peelType,
        needsPrepress: input.needsPrepress,
        prepressSeconds: input.needsPrepress ? input.prepressSeconds : null,
        pressSeconds: input.pressSeconds,
        needsSecondPress: input.needsSecondPress,
        secondPressSeconds: input.needsSecondPress
          ? input.secondPressSeconds
          : null,
        protectiveSheetNotes: input.protectiveSheetNotes.trim(),
        notes: input.notes.trim(),
        updatedAt: new Date(),
      })
      .where(eq(schema.recipes.id, id)),
  );

  return (await getRecipeById(id))!;
}

export async function deleteRecipe(id: string): Promise<boolean> {
  const db = getDb();
  const existing = await getRecipeById(id);
  if (!existing) return false;
  await execute(db.delete(schema.recipes).where(eq(schema.recipes.id, id)));
  return true;
}

export function validateRecipeInput(raw: Partial<RecipeInput>): {
  ok: true;
  data: RecipeInput;
} | { ok: false; error: string } {
  if (!raw.title?.trim()) return { ok: false, error: "Title is required." };
  if (!raw.processType) return { ok: false, error: "Process type is required." };
  if (raw.temperatureF == null || Number.isNaN(Number(raw.temperatureF))) {
    return { ok: false, error: "Temperature is required." };
  }
  if (raw.pressSeconds == null || Number(raw.pressSeconds) <= 0) {
    return { ok: false, error: "Initial press time must be greater than 0." };
  }
  if (!raw.pressure) return { ok: false, error: "Pressure is required." };
  if (!raw.peelType) return { ok: false, error: "Peel type is required." };

  const needsPrepress = Boolean(raw.needsPrepress);
  const needsSecondPress = Boolean(raw.needsSecondPress);

  if (
    needsPrepress &&
    (raw.prepressSeconds == null || Number(raw.prepressSeconds) <= 0)
  ) {
    return {
      ok: false,
      error: "Pre-press time is required when pre-press is enabled.",
    };
  }
  if (
    needsSecondPress &&
    (raw.secondPressSeconds == null || Number(raw.secondPressSeconds) <= 0)
  ) {
    return {
      ok: false,
      error: "Second press time is required when second press is enabled.",
    };
  }

  return {
    ok: true,
    data: {
      title: raw.title,
      processType: raw.processType,
      substrate: raw.substrate ?? "",
      brandSku: raw.brandSku ?? "",
      temperatureF: Number(raw.temperatureF),
      pressure: raw.pressure,
      peelType: raw.peelType,
      needsPrepress,
      prepressSeconds: needsPrepress ? Number(raw.prepressSeconds) : null,
      pressSeconds: Number(raw.pressSeconds),
      needsSecondPress,
      secondPressSeconds: needsSecondPress
        ? Number(raw.secondPressSeconds)
        : null,
      protectiveSheetNotes: raw.protectiveSheetNotes ?? "",
      notes: raw.notes ?? "",
    },
  };
}

export async function enrichRecipe(
  recipe: Recipe,
  _userId: string,
): Promise<RecipeListItem> {
  if (isPrivateRecipe(recipe)) {
    return { ...recipe, scope: "private", organizationName: null };
  }
  const db = getDb();
  const org = await selectOne<Organization>(
    db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.id, recipe.organizationId!)),
  );
  return {
    ...recipe,
    scope: "company",
    organizationName: org?.name ?? "Company",
  };
}

export {
  formatSeconds,
  peelLabel,
  pressureLabel,
  processLabel,
} from "./recipe-labels";
