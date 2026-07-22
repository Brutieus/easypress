import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { deleteRecipeStorage } from "@/lib/media";
import {
  canDeleteRecipeImmediate,
  canEditRecipe,
  canViewRecipe,
  deleteRecipe,
  enrichRecipe,
  getMediaForRecipe,
  getRecipeById,
  isPrivateRecipe,
  updateRecipe,
  validateRecipeInput,
} from "@/lib/recipes";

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
  return NextResponse.json({
    recipe: await enrichRecipe(recipe, session.user.id),
    media,
  });
}

export async function PUT(req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const recipe = await getRecipeById(id);
  if (!recipe || !(await canViewRecipe(session.user.id, recipe))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!(await canEditRecipe(session.user.id, recipe))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const parsed = validateRecipeInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const updated = await updateRecipe(id, parsed.data);
  return NextResponse.json({ recipe: updated });
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const recipe = await getRecipeById(id);
  if (!recipe || !(await canViewRecipe(session.user.id, recipe))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!(await canDeleteRecipeImmediate(session.user.id, recipe))) {
    return NextResponse.json(
      {
        error: isPrivateRecipe(recipe)
          ? "Forbidden"
          : "Only owners can delete company recipes immediately. Request a delete instead.",
      },
      { status: 403 },
    );
  }

  const ok = await deleteRecipe(id);
  if (!ok) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await deleteRecipeStorage(recipe);

  return NextResponse.json({ ok: true });
}
