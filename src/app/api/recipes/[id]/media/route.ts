import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { saveRecipeMedia } from "@/lib/media";
import {
  canManageRecipeMedia,
  canViewRecipe,
  getMediaForRecipe,
  getRecipeById,
  recipeMediaTotalBytes,
} from "@/lib/recipes";
import { MEDIA_LIMITS } from "@/lib/media-limits";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const recipe = await getRecipeById(id);
  if (!recipe || !(await canViewRecipe(session.user.id, recipe))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const media = await getMediaForRecipe(id);
  const usedBytes = await recipeMediaTotalBytes(id);
  return NextResponse.json({
    media,
    usedBytes,
    limitBytes: MEDIA_LIMITS.totalPerRecipeBytes,
  });
}

export async function POST(req: Request, { params }: Params) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: "Unauthorized — sign in again." },
        { status: 401 },
      );
    }
    const { id } = await params;
    const recipe = await getRecipeById(id);
    if (!recipe || !(await canViewRecipe(session.user.id, recipe))) {
      return NextResponse.json({ error: "Recipe not found." }, { status: 404 });
    }
    if (!(await canManageRecipeMedia(session.user.id, recipe))) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File is required." },
        { status: 400 },
      );
    }

    const result = await saveRecipeMedia({ recipeId: id, file });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status },
      );
    }
    return NextResponse.json({ asset: result.asset }, { status: 201 });
  } catch (e) {
    console.error("[media POST]", e);
    const message =
      e instanceof Error
        ? e.message
        : "Upload failed (check R2 credentials / network).";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
