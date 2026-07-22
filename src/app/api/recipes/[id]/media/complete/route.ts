import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { completePresignedMedia } from "@/lib/media";
import {
  canManageRecipeMedia,
  canViewRecipe,
  getRecipeById,
} from "@/lib/recipes";
import { getStorage } from "@/lib/storage";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  try {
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

    const mediaId = String(body.mediaId || "");
    const storageKey = String(body.storageKey || "");
    const fileName = String(body.fileName || "upload");
    const mimeType = String(body.mimeType || "application/octet-stream");
    const sizeBytes = Number(body.sizeBytes || 0);

    if (!mediaId || !storageKey) {
      return NextResponse.json(
        {
          error: "mediaId and storageKey are required.",
          code: "BAD_REQUEST",
        },
        { status: 400 },
      );
    }

    try {
      const bytes = await getStorage().get(storageKey);
      if (!bytes || bytes.length === 0) {
        return NextResponse.json(
          {
            error:
              "File not found in cloud storage. The browser upload may have failed (check R2 CORS).",
            code: "OBJECT_MISSING",
          },
          { status: 400 },
        );
      }
    } catch (e) {
      console.error("[complete] storage get failed", e);
      return NextResponse.json(
        {
          error: "Could not verify upload in R2. Check credentials and bucket.",
          code: "STORAGE_VERIFY_FAILED",
        },
        { status: 500 },
      );
    }

    const result = await completePresignedMedia({
      recipeId,
      mediaId,
      storageKey,
      fileName,
      mimeType,
      sizeBytes,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, code: "COMPLETE_FAILED" },
        { status: result.status },
      );
    }

    return NextResponse.json({ asset: result.asset }, { status: 201 });
  } catch (e) {
    console.error("[complete]", e);
    const message =
      e instanceof Error ? e.message : "Failed to finalize upload.";
    return NextResponse.json(
      { error: message, code: "COMPLETE_ERROR" },
      { status: 500 },
    );
  }
}
