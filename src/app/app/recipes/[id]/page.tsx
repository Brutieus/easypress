import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  canDeleteRecipeImmediate,
  canEditRecipe,
  canManageRecipeMedia,
  canRequestDeleteRecipe,
  canViewRecipe,
  enrichRecipe,
  getMediaForRecipe,
  getRecipeById,
} from "@/lib/recipes";
import { RecipeDetailClient } from "@/components/recipe-detail-client";
import { getPendingDeleteForRecipe } from "@/lib/requests";

export default async function RecipeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/sign-in");

  const { id } = await params;
  const recipe = await getRecipeById(id);
  if (!recipe || !(await canViewRecipe(session.user.id, recipe))) notFound();

  const media = await getMediaForRecipe(id);
  const pending = recipe.organizationId
    ? await getPendingDeleteForRecipe(id)
    : null;
  const enriched = await enrichRecipe(recipe, session.user.id);

  return (
    <RecipeDetailClient
      recipe={recipe}
      media={media}
      scope={enriched.scope}
      organizationName={enriched.organizationName}
      canEdit={await canEditRecipe(session.user.id, recipe)}
      canDelete={await canDeleteRecipeImmediate(session.user.id, recipe)}
      canRequestDelete={await canRequestDeleteRecipe(session.user.id, recipe)}
      canManageMedia={await canManageRecipeMedia(session.user.id, recipe)}
      deletePending={Boolean(pending)}
    />
  );
}
