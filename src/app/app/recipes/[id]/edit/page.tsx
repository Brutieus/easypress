import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  canEditRecipe,
  canViewRecipe,
  getMediaForRecipe,
  getRecipeById,
  recipeMediaTotalBytes,
} from "@/lib/recipes";
import { RecipeForm } from "@/components/recipe-form";

export default async function EditRecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/sign-in");

  const { id } = await params;
  const recipe = await getRecipeById(id);
  if (!recipe || !(await canViewRecipe(session.user.id, recipe))) notFound();
  if (!(await canEditRecipe(session.user.id, recipe))) {
    redirect(`/app/recipes/${id}`);
  }

  const media = await getMediaForRecipe(id);
  const used = await recipeMediaTotalBytes(id);

  return (
    <RecipeForm
      mode="edit"
      recipe={recipe}
      mediaUsedBytes={used}
      mediaCount={media.length}
    />
  );
}
