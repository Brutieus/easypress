import { NextResponse } from "next/server";
import { createSession, getSession } from "@/lib/auth";
import { joinCompanyWithCode } from "@/lib/invite";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    // Prefer /api/companies/join — kept for compatibility
    const org = await joinCompanyWithCode(session.user.id, body.code ?? "");
    await createSession(session.user.id, org.id);
    return NextResponse.json({
      ok: true,
      companyName: org.name,
      organizationId: org.id,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not join company.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
