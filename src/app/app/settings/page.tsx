import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { Card } from "@/components/ui";
import { InviteSettings } from "@/components/invite-settings";
import { CompanySettings, TeamManage } from "@/components/company-settings";
import { listUserMemberships } from "@/lib/companies";
import { ensureOrgInviteCode, listTeamMembers } from "@/lib/invite";
import { listPendingJoinForUser } from "@/lib/requests";
import { can } from "@/lib/permissions";
import { MEDIA_LIMITS } from "@/lib/media-limits";
import { formatBytes } from "@/lib/utils";

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in");

  const memberships = await listUserMemberships(session.user.id);
  const pendingJoins = await listPendingJoinForUser(session.user.id);
  const isOwner = can(session.role, "team:manage");

  let inviteCode = "";
  let team: {
    membershipId: string;
    name: string;
    email: string;
    role: string;
    userId: string;
  }[] = [];

  if (session.organization) {
    inviteCode = await ensureOrgInviteCode(session.organization.id);
    team = (await listTeamMembers(session.organization.id)).map((m) => ({
      membershipId: m.membershipId,
      name: m.name,
      email: m.email,
      role: m.role,
      userId: m.userId,
    }));
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-white">Settings</h1>
        <p className="mt-1 text-zinc-400">
          Company, team, invites, and account.
        </p>
      </div>

      <Card className="space-y-4 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Active company
        </h2>
        <Row label="Name" value={session.organization?.name ?? "None"} />
        <Row label="Your role" value={session.role ?? "—"} />
      </Card>

      <CompanySettings
        activeOrganizationId={session.organization?.id ?? null}
        memberships={memberships}
        pendingJoins={pendingJoins.map((p) => ({
          id: p.id,
          organizationName: p.organizationName,
        }))}
      />

      {session.organization && isOwner ? (
        <>
          <InviteSettings
            inviteCode={inviteCode}
            companyName={session.organization.name}
            canManage
          />
          <TeamManage team={team} canManage />
        </>
      ) : null}

      {session.organization && !isOwner ? (
        <Card className="space-y-3 p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Team
          </h2>
          <ul className="divide-y divide-white/5">
            {team.map((m) => (
              <li
                key={m.membershipId}
                className="flex justify-between py-2 text-sm"
              >
                <span className="text-zinc-100">{m.name}</span>
                <span className="capitalize text-zinc-500">{m.role}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card className="space-y-4 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Account
        </h2>
        <Row label="Name" value={session.user.name} />
        <Row label="Email" value={session.user.email} />
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Media limits (per recipe)
        </h2>
        <Row
          label="Total cap"
          value={formatBytes(MEDIA_LIMITS.totalPerRecipeBytes)}
        />
        <Row
          label="Max image"
          value={formatBytes(MEDIA_LIMITS.maxImageBytes)}
        />
        <Row
          label="Max video"
          value={formatBytes(MEDIA_LIMITS.maxVideoBytes)}
        />
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/5 pb-3 last:border-0 last:pb-0">
      <span className="text-sm text-zinc-500">{label}</span>
      <span className="text-sm font-medium capitalize text-zinc-100">
        {value}
      </span>
    </div>
  );
}
