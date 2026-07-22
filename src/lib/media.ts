import path from "path";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { execute, selectOne } from "./db/ops";
import {
  MEDIA_LIMITS,
  detectMediaKind,
  maxBytesForKind,
} from "./media-limits";
import {
  getMediaForRecipe,
  getRecipeById,
  recipeMediaTotalBytes,
} from "./recipes";
import { getStorage, getStorageDriver } from "./storage";
import type { MediaAsset } from "./db/schema";

function storageKeyFor(
  recipe: {
    organizationId: string | null;
    createdBy: string | null;
    id: string;
  },
  fileId: string,
  ext: string,
) {
  const folder = recipe.organizationId
    ? recipe.organizationId
    : `private/${recipe.createdBy || "unknown"}`;
  return `${folder}/${recipe.id}/${fileId}${ext}`.replace(/\\/g, "/");
}

export function recipeStoragePrefix(recipe: {
  organizationId: string | null;
  createdBy: string | null;
  id: string;
}) {
  const folder = recipe.organizationId
    ? recipe.organizationId
    : `private/${recipe.createdBy || "unknown"}`;
  return `${folder}/${recipe.id}`.replace(/\\/g, "/");
}

export async function saveRecipeMedia(opts: {
  recipeId: string;
  file: File;
}) {
  const recipe = await getRecipeById(opts.recipeId);
  if (!recipe) {
    return { ok: false as const, error: "Recipe not found.", status: 404 };
  }

  const existing = await getMediaForRecipe(opts.recipeId);
  if (existing.length >= MEDIA_LIMITS.maxFilesPerRecipe) {
    return {
      ok: false as const,
      error: `Max ${MEDIA_LIMITS.maxFilesPerRecipe} files per recipe.`,
      status: 400,
    };
  }

  const kind = detectMediaKind(opts.file.type);
  if (!kind) {
    return {
      ok: false as const,
      error: "Unsupported file type. Use JPEG, PNG, WebP, MP4, MOV, or WebM.",
      status: 400,
    };
  }

  const size = opts.file.size;
  const maxForKind = maxBytesForKind(kind);
  if (size > maxForKind) {
    return {
      ok: false as const,
      error: `${kind === "image" ? "Image" : "Video"} exceeds ${Math.round(maxForKind / (1024 * 1024))} MB limit.`,
      status: 400,
    };
  }

  const used = await recipeMediaTotalBytes(opts.recipeId);
  if (used + size > MEDIA_LIMITS.totalPerRecipeBytes) {
    const remaining = Math.max(0, MEDIA_LIMITS.totalPerRecipeBytes - used);
    return {
      ok: false as const,
      error: `Recipe media cap is 250 MB. Only ${Math.round(remaining / (1024 * 1024))} MB remaining.`,
      status: 400,
    };
  }

  const id = crypto.randomUUID();
  const ext =
    path.extname(opts.file.name).slice(0, 12) ||
    (kind === "image" ? ".jpg" : ".mp4");
  const storageKey = storageKeyFor(recipe, id, ext);

  const buffer = Buffer.from(await opts.file.arrayBuffer());
  await getStorage().put(
    storageKey,
    buffer,
    opts.file.type || "application/octet-stream",
  );

  const db = getDb();
  const sortOrder = existing.length;
  await execute(
    db.insert(schema.mediaAssets).values({
      id,
      recipeId: opts.recipeId,
      organizationId: recipe.organizationId,
      kind,
      storageKey,
      fileName: opts.file.name.slice(0, 200),
      mimeType: opts.file.type,
      sizeBytes: size,
      sortOrder,
      createdAt: new Date(),
    }),
  );

  await execute(
    db
      .update(schema.recipes)
      .set({ updatedAt: new Date() })
      .where(eq(schema.recipes.id, opts.recipeId)),
  );

  const asset = await selectOne<MediaAsset>(
    db.select().from(schema.mediaAssets).where(eq(schema.mediaAssets.id, id)),
  );

  return { ok: true as const, asset: asset! };
}

export async function completePresignedMedia(opts: {
  recipeId: string;
  mediaId: string;
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}) {
  const recipe = await getRecipeById(opts.recipeId);
  if (!recipe) {
    return { ok: false as const, error: "Recipe not found.", status: 404 };
  }

  const kind = detectMediaKind(opts.mimeType);
  if (!kind) {
    return { ok: false as const, error: "Unsupported type.", status: 400 };
  }

  const existing = await getMediaForRecipe(opts.recipeId);
  if (existing.length >= MEDIA_LIMITS.maxFilesPerRecipe) {
    return {
      ok: false as const,
      error: `Max ${MEDIA_LIMITS.maxFilesPerRecipe} files per recipe.`,
      status: 400,
    };
  }

  const used = await recipeMediaTotalBytes(opts.recipeId);
  if (used + opts.sizeBytes > MEDIA_LIMITS.totalPerRecipeBytes) {
    return {
      ok: false as const,
      error: "Recipe media cap exceeded.",
      status: 400,
    };
  }

  const db = getDb();
  await execute(
    db.insert(schema.mediaAssets).values({
      id: opts.mediaId,
      recipeId: opts.recipeId,
      organizationId: recipe.organizationId,
      kind,
      storageKey: opts.storageKey.replace(/\\/g, "/"),
      fileName: opts.fileName.slice(0, 200),
      mimeType: opts.mimeType,
      sizeBytes: opts.sizeBytes,
      sortOrder: existing.length,
      createdAt: new Date(),
    }),
  );

  await execute(
    db
      .update(schema.recipes)
      .set({ updatedAt: new Date() })
      .where(eq(schema.recipes.id, opts.recipeId)),
  );

  const asset = await selectOne<MediaAsset>(
    db
      .select()
      .from(schema.mediaAssets)
      .where(eq(schema.mediaAssets.id, opts.mediaId)),
  );

  return { ok: true as const, asset: asset! };
}

export async function deleteMediaAsset(id: string, _userId: string) {
  const db = getDb();
  const asset = await selectOne<MediaAsset>(
    db.select().from(schema.mediaAssets).where(eq(schema.mediaAssets.id, id)),
  );
  if (!asset) return false;

  await getStorage().delete(asset.storageKey);

  await execute(
    db.delete(schema.mediaAssets).where(eq(schema.mediaAssets.id, id)),
  );

  await execute(
    db
      .update(schema.recipes)
      .set({ updatedAt: new Date() })
      .where(eq(schema.recipes.id, asset.recipeId)),
  );

  return true;
}

export async function deleteRecipeStorage(recipe: {
  organizationId: string | null;
  createdBy: string | null;
  id: string;
}) {
  await getStorage().deletePrefix(recipeStoragePrefix(recipe));
}

export async function getMediaFile(id: string) {
  const db = getDb();
  const asset = await selectOne<MediaAsset>(
    db.select().from(schema.mediaAssets).where(eq(schema.mediaAssets.id, id)),
  );
  if (!asset) return null;
  return { asset, recipeId: asset.recipeId };
}

export async function readMediaBytes(storageKey: string) {
  return getStorage().get(storageKey);
}

export async function getMediaAccessUrl(storageKey: string): Promise<{
  mode: "redirect" | "buffer";
  url?: string;
  buffer?: Buffer;
}> {
  const storage = getStorage();
  if (getStorageDriver() === "r2" && storage.getSignedUrl) {
    const url = await storage.getSignedUrl(storageKey, 3600);
    return { mode: "redirect", url };
  }
  const buffer = await storage.get(storageKey);
  if (!buffer) return { mode: "buffer" };
  return { mode: "buffer", buffer };
}

export { storageKeyFor };
