import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { can, normalizeRole } from "@/lib/permissions";
import { removeMembership, setMembershipRole } from "@/lib/companies";
import type { Role } from "@/lib/db/schema";

type Params = { params: Promise<{ membershipId: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.organization || !can(session.role, "team:manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { membershipId } = await params;
    const body = await req.json();
    const role = normalizeRole(body.role) as Role;
    if (role !== "member" && role !== "viewer") {
      return NextResponse.json(
        { error: "Role must be member or viewer." },
        { status: 400 },
      );
    }
    await setMembershipRole(membershipId, session.organization.id, role);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not update role.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.organization || !can(session.role, "team:manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { membershipId } = await params;
    await removeMembership(
      membershipId,
      session.organization.id,
      session.user.id,
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Could not remove member.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
