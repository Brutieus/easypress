import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { regenerateOrgInviteCode } from "@/lib/invite";

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!session.organization || session.role !== "owner") {
    return NextResponse.json(
      { error: "Only owners can regenerate the invite code." },
      { status: 403 },
    );
  }

  const code = await regenerateOrgInviteCode(session.organization.id);
  return NextResponse.json({ ok: true, inviteCode: code });
}
