import { Suspense } from "react";
import { getSession } from "@/lib/auth";
import { listRecipesForUser } from "@/lib/recipes";
import { RecipeLibrary } from "@/components/recipe-library";
import { redirect } from "next/navigation";
import { listUserMemberships } from "@/lib/companies";
import { listPendingJoinForUser } from "@/lib/requests";
import { Card, Button } from "@/components/ui";

export default async function AppHome({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; process?: string; scope?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/sign-in");

  const memberships = await listUserMemberships(session.user.id);
  const sp = await searchParams;

  const recipes = await listRecipesForUser(session.user.id, {
    query: sp.q,
    processType: sp.process,
    scope: sp.scope ?? "all",
  });

  const filterOptions = memberships.map((m) => ({
    id: m.organizationId,
    label: m.organizationName,
  }));

  if (memberships.length === 0 && recipes.length === 0 && !sp.q && !sp.scope) {
    const pending = await listPendingJoinForUser(session.user.id);
    if (pending.length > 0) {
      return (
        <div className="space-y-6">
          <Card className="mx-auto max-w-lg space-y-4 p-8 text-center">
            <h1 className="text-2xl font-semibold text-white">
              Join request pending
            </h1>
            <p className="text-zinc-400">
              Waiting for: {pending.map((p) => p.organizationName).join(", ")}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button href="/app/settings">Settings</Button>
              <Button href="/app/recipes/new" variant="secondary">
                New private recipe
              </Button>
            </div>
          </Card>
        </div>
      );
    }
  }

  return (
    <Suspense fallback={<div className="text-zinc-400">Loading…</div>}>
      <RecipeLibrary
        recipes={recipes}
        canCreate
        filterOptions={filterOptions}
      />
    </Suspense>
  );
}
