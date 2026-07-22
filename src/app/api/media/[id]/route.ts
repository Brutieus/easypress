import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { deleteMediaAsset, getMediaFile } from "@/lib/media";
import { canManageRecipeMedia, getRecipeById } from "@/lib/recipes";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const file = await getMediaFile(id);
  if (!file) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const recipe = await getRecipeById(file.recipeId);
  if (!recipe || !(await canManageRecipeMedia(session.user.id, recipe))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const ok = await deleteMediaAsset(id, session.user.id);
  if (!ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
