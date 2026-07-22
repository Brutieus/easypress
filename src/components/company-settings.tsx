"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, FieldError, Input, Label, Select } from "./ui";
import { Building2 } from "lucide-react";

type MembershipRow = {
  membershipId: string;
  role: string;
  organizationId: string;
  organizationName: string;
};

type PendingJoin = {
  id: string;
  organizationName: string;
};

export function CompanySettings({
  activeOrganizationId,
  memberships,
  pendingJoins,
}: {
  activeOrganizationId: string | null;
  memberships: MembershipRow[];
  pendingJoins: PendingJoin[];
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [newCompany, setNewCompany] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [existsPrompt, setExistsPrompt] = useState<{
    organizationId: string;
    organizationName: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  async function joinWithCode(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/companies/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not join.");
      setLoading(false);
      return;
    }
    setCode("");
    router.refresh();
    setLoading(false);
  }

  async function createCompany(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setExistsPrompt(null);
    const res = await fetch("/api/companies/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCompany }),
    });
    const data = await res.json();
    if (res.status === 409 && data.code === "COMPANY_EXISTS") {
      setExistsPrompt({
        organizationId: data.organizationId,
        organizationName: data.organizationName,
      });
      setLoading(false);
      return;
    }
    if (!res.ok) {
      setError(data.error || "Could not create company.");
      setLoading(false);
      return;
    }
    setNewCompany("");
    router.refresh();
    setLoading(false);
  }

  async function requestJoinExisting() {
    if (!existsPrompt) return;
    setLoading(true);
    setError(null);
    const res = await fetch("/api/join-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId: existsPrompt.organizationId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not request join.");
      setLoading(false);
      return;
    }
    setExistsPrompt(null);
    setNewCompany("");
    router.refresh();
    setLoading(false);
  }

  async function switchCompany(organizationId: string) {
    setLoading(true);
    await fetch("/api/companies/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId }),
    });
    router.refresh();
    setLoading(false);
  }

  return (
    <div className="space-y-6">
      <Card className="space-y-4 p-6">
        <div className="flex items-start gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-300">
            <Building2 className="size-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Your companies
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Join with a code, create a company, or switch which shop you’re
              working in.
            </p>
          </div>
        </div>

        {memberships.length === 0 ? (
          <p className="rounded-xl bg-zinc-950/50 px-4 py-3 text-sm text-zinc-400">
            You’re not in a company yet. Join with an invite code or create one
            below.
          </p>
        ) : (
          <ul className="divide-y divide-white/5">
            {memberships.map((m) => (
              <li
                key={m.membershipId}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-zinc-100">
                    {m.organizationName}
                    {m.organizationId === activeOrganizationId ? (
                      <span className="ml-2 text-xs text-orange-300">
                        (active)
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs capitalize text-zinc-500">{m.role}</p>
                </div>
                {m.organizationId !== activeOrganizationId ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={loading}
                    onClick={() => void switchCompany(m.organizationId)}
                  >
                    Switch
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {pendingJoins.length > 0 ? (
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-100">
            <p className="font-medium">Pending join requests</p>
            <ul className="mt-1 list-inside list-disc text-amber-100/80">
              {pendingJoins.map((p) => (
                <li key={p.id}>{p.organizationName}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Join with invite code
        </h2>
        <form onSubmit={joinWithCode} className="flex flex-wrap gap-2">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ABCD-1234"
            className="max-w-xs font-mono tracking-widest"
          />
          <Button type="submit" disabled={loading || !code.trim()}>
            Join
          </Button>
        </form>
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Create a company
        </h2>
        {existsPrompt ? (
          <div className="space-y-3">
            <p className="text-sm text-zinc-200">
              <span className="font-semibold text-orange-200">
                “{existsPrompt.organizationName}”
              </span>{" "}
              already exists. Request to join, or pick a different name.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={loading}
                onClick={() => void requestJoinExisting()}
              >
                Request to join
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setExistsPrompt(null)}
              >
                Use different name
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={createCompany} className="flex flex-wrap gap-2">
            <Input
              value={newCompany}
              onChange={(e) => setNewCompany(e.target.value)}
              placeholder="Company name"
              className="max-w-xs"
              required
            />
            <Button type="submit" disabled={loading || !newCompany.trim()}>
              Create
            </Button>
          </form>
        )}
        <FieldError message={error} />
      </Card>
    </div>
  );
}

export function TeamManage({
  team,
  canManage,
}: {
  team: {
    membershipId: string;
    name: string;
    email: string;
    role: string;
    userId: string;
  }[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function setRole(membershipId: string, role: string) {
    setError(null);
    const res = await fetch(`/api/team/${membershipId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not update role.");
      return;
    }
    router.refresh();
  }

  async function kick(membershipId: string, name: string) {
    if (!confirm(`Remove ${name} from this company?`)) return;
    setError(null);
    const res = await fetch(`/api/team/${membershipId}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not remove member.");
      return;
    }
    router.refresh();
  }

  return (
    <Card className="space-y-3 p-6">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
        Team members ({team.length})
      </h2>
      <FieldError message={error} />
      <ul className="divide-y divide-white/5">
        {team.map((m) => (
          <li
            key={m.membershipId}
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <div>
              <p className="text-sm font-medium text-zinc-100">{m.name}</p>
              <p className="text-xs text-zinc-500">{m.email}</p>
            </div>
            <div className="flex items-center gap-2">
              {canManage && m.role !== "owner" ? (
                <>
                  <Select
                    className="h-9 w-28"
                    value={m.role}
                    onChange={(e) => void setRole(m.membershipId, e.target.value)}
                  >
                    <option value="member">Member</option>
                    <option value="viewer">Viewer</option>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    onClick={() => void kick(m.membershipId, m.name)}
                  >
                    Remove
                  </Button>
                </>
              ) : (
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs capitalize text-zinc-300">
                  {m.role}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
      {canManage ? (
        <p className="text-xs text-zinc-500">
          <strong className="text-zinc-400">Member</strong> can edit and request
          deletes. <strong className="text-zinc-400">Viewer</strong> can only
          view and copy settings.
        </p>
      ) : null}
    </Card>
  );
}
