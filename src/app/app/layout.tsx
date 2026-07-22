import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { can } from "@/lib/permissions";
import { countPendingRequests } from "@/lib/requests";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/sign-in");

  const showRequests = can(session.role, "requests:review");
  const pendingRequestCount =
    showRequests && session.organization
      ? await countPendingRequests(session.organization.id)
      : 0;

  return (
    <AppShell
      companyName={session.organization?.name ?? "No company"}
      userName={session.user.name}
      role={session.role}
      canCreate
      showRequests={showRequests}
      pendingRequestCount={pendingRequestCount}
    >
      {children}
    </AppShell>
  );
}
