import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getMediaAccessUrl, getMediaFile } from "@/lib/media";
import { canViewRecipe, getRecipeById } from "@/lib/recipes";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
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
  if (!recipe || !(await canViewRecipe(session.user.id, recipe))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const access = await getMediaAccessUrl(file.asset.storageKey);
  if (access.mode === "redirect" && access.url) {
    return NextResponse.redirect(access.url, 302);
  }
  if (!access.buffer) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(access.buffer), {
    headers: {
      "Content-Type": file.asset.mimeType,
      "Content-Length": String(file.asset.sizeBytes),
      "Cache-Control": "private, max-age=3600",
      "Content-Disposition": `inline; filename="${file.asset.fileName.replace(/"/g, "")}"`,
    },
  });
}
