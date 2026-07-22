import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  createRecipesForTargets,
  listRecipesForUser,
  validateRecipeInput,
} from "@/lib/recipes";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const recipes = await listRecipesForUser(session.user.id, {
    query: searchParams.get("q") ?? undefined,
    processType: searchParams.get("process") ?? undefined,
    scope: searchParams.get("scope") ?? "all",
  });
  return NextResponse.json({ recipes });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = validateRecipeInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const organizationIds: string[] = Array.isArray(body.organizationIds)
    ? body.organizationIds.filter(Boolean)
    : body.organizationId
      ? [body.organizationId]
      : [];

  let savePrivate =
    typeof body.savePrivate === "boolean"
      ? body.savePrivate
      : body.visibility === "private";

  if (!savePrivate && organizationIds.length === 0) {
    savePrivate = true;
  }

  const targets = {
    private: Boolean(savePrivate),
    organizationIds,
  };

  try {
    const recipes = await createRecipesForTargets(
      session.user.id,
      parsed.data,
      targets,
    );
    return NextResponse.json(
      { recipes, recipe: recipes[0] },
      { status: 201 },
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not create recipe.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
