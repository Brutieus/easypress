import path from "path";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { createR2PresignClient } from "@/lib/storage/r2";
import {
  MEDIA_LIMITS,
  detectMediaKind,
  maxBytesForKind,
} from "@/lib/media-limits";
import {
  canManageRecipeMedia,
  canViewRecipe,
  getMediaForRecipe,
  getRecipeById,
  recipeMediaTotalBytes,
} from "@/lib/recipes";
import { getStorageDriver } from "@/lib/storage";

type Params = { params: Promise<{ id: string }> };

function guessMime(fileName: string, mimeType: string): string {
  if (mimeType && mimeType !== "application/octet-stream") return mimeType;
  const ext = path.extname(fileName).toLowerCase();
  const map: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".mp4": "video/mp4",
    ".mov": "video/quicktime",
    ".webm": "video/webm",
  };
  return map[ext] || mimeType || "application/octet-stream";
}

export async function POST(req: Request, { params }: Params) {
  try {
    if (getStorageDriver() !== "r2") {
      return NextResponse.json(
        {
          error:
            "Presigned uploads require STORAGE_DRIVER=r2. Current driver is not r2.",
          code: "WRONG_DRIVER",
        },
        { status: 400 },
      );
    }

    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized — sign in again.", code: "UNAUTHORIZED" },
        { status: 401 },
      );
    }

    const { id: recipeId } = await params;
    const recipe = await getRecipeById(recipeId);
    if (!recipe || !(await canViewRecipe(session.user.id, recipe))) {
      return NextResponse.json(
        { error: "Recipe not found.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    if (!(await canManageRecipeMedia(session.user.id, recipe))) {
      return NextResponse.json(
        { error: "You cannot upload media to this recipe.", code: "FORBIDDEN" },
        { status: 403 },
      );
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body.", code: "BAD_REQUEST" },
        { status: 400 },
      );
    }

    const fileName = String(body.fileName || "upload");
    const mimeType = guessMime(fileName, String(body.mimeType || ""));
    const sizeBytes = Number(body.sizeBytes || 0);

    const kind = detectMediaKind(mimeType);
    if (!kind) {
      return NextResponse.json(
        {
          error: `Unsupported type "${mimeType}". Use JPEG, PNG, WebP, MP4, MOV, or WebM.`,
          code: "UNSUPPORTED_TYPE",
        },
        { status: 400 },
      );
    }
    if (!sizeBytes || sizeBytes <= 0) {
      return NextResponse.json(
        { error: "Invalid file size.", code: "BAD_SIZE" },
        { status: 400 },
      );
    }
    if (sizeBytes > maxBytesForKind(kind)) {
      return NextResponse.json(
        {
          error: `File too large (max ${Math.round(maxBytesForKind(kind) / (1024 * 1024))} MB).`,
          code: "TOO_LARGE",
        },
        { status: 400 },
      );
    }

    const existing = await getMediaForRecipe(recipeId);
    if (existing.length >= MEDIA_LIMITS.maxFilesPerRecipe) {
      return NextResponse.json(
        {
          error: `Max ${MEDIA_LIMITS.maxFilesPerRecipe} files per recipe.`,
          code: "TOO_MANY_FILES",
        },
        { status: 400 },
      );
    }
    if (
      (await recipeMediaTotalBytes(recipeId)) + sizeBytes >
      MEDIA_LIMITS.totalPerRecipeBytes
    ) {
      return NextResponse.json(
        { error: "Recipe media cap (250 MB) exceeded.", code: "CAP_EXCEEDED" },
        { status: 400 },
      );
    }

    const env = getEnv();
    if (
      !env.r2?.accountId ||
      !env.r2.accessKeyId ||
      !env.r2.secretAccessKey ||
      !env.r2.bucket
    ) {
      return NextResponse.json(
        {
          error:
            "R2 is not fully configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET.",
          code: "R2_CONFIG",
        },
        { status: 500 },
      );
    }

    const mediaId = crypto.randomUUID();
    const ext =
      path.extname(fileName).slice(0, 12) ||
      (kind === "image" ? ".jpg" : ".mp4");
    const folder = recipe.organizationId
      ? recipe.organizationId
      : `private/${recipe.createdBy || "unknown"}`;
    const storageKey = `${folder}/${recipeId}/${mediaId}${ext}`.replace(
      /\\/g,
      "/",
    );

    const client = createR2PresignClient(env.r2);
    const { uploadUrl, contentType } = await client.presignPut(
      storageKey,
      mimeType,
      900,
    );

    return NextResponse.json({
      uploadUrl,
      storageKey,
      mediaId,
      mimeType: contentType,
      fileName,
      sizeBytes,
      corsHint:
        "If upload fails with network/CORS error, configure R2 bucket CORS for your origin.",
    });
  } catch (e) {
    console.error("[presign]", e);
    const message =
      e instanceof Error ? e.message : "Failed to create upload URL.";
    return NextResponse.json(
      { error: `Presign failed: ${message}`, code: "PRESIGN_ERROR" },
      { status: 500 },
    );
  }
}
