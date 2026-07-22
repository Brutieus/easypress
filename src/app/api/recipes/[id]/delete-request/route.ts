import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createDeleteRequest } from "@/lib/requests";
import {
  canRequestDeleteRecipe,
  canViewRecipe,
  getRecipeById,
  isPrivateRecipe,
} from "@/lib/recipes";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const recipe = await getRecipeById(id);
  if (!recipe || !(await canViewRecipe(session.user.id, recipe))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (isPrivateRecipe(recipe)) {
    return NextResponse.json(
      { error: "Private recipes can be deleted directly." },
      { status: 400 },
    );
  }
  if (!(await canRequestDeleteRecipe(session.user.id, recipe))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const request = await createDeleteRequest({
      organizationId: recipe.organizationId!,
      recipeId: id,
      userId: session.user.id,
      note: body.note,
    });
    return NextResponse.json({ ok: true, request }, { status: 201 });
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Could not request delete.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
