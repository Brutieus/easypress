import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { listUserMemberships } from "@/lib/companies";
import { normalizeRole } from "@/lib/permissions";
import { RecipeForm } from "@/components/recipe-form";

export default async function NewRecipePage() {
  const session = await getSession();
  if (!session) redirect("/sign-in");

  const memberships = await listUserMemberships(session.user.id);
  const publishableCompanies = memberships
    .filter((m) => {
      const role = normalizeRole(m.role);
      return role === "owner" || role === "member";
    })
    .map((m) => ({
      organizationId: m.organizationId,
      organizationName: m.organizationName,
    }));

  return (
    <RecipeForm mode="create" publishableCompanies={publishableCompanies} />
  );
}
