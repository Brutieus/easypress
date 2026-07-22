import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { listOwnerPendingRequests } from "@/lib/requests";
import { RequestsClient } from "@/components/requests-client";

export default async function RequestsPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  if (!session.organization || !can(session.role, "requests:review")) {
    redirect("/app");
  }

  const items = await listOwnerPendingRequests(session.organization.id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-white">Request</h1>
        <p className="mt-1 text-zinc-400">
          Approve or deny join requests and recipe delete requests.
        </p>
      </div>
      <RequestsClient items={items} />
    </div>
  );
}
