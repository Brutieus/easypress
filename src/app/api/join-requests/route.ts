import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { findOrgByName } from "@/lib/companies";
import { createJoinRequest, listPendingJoinForUser } from "@/lib/requests";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const pending = await listPendingJoinForUser(session.user.id);
  return NextResponse.json({ pending });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    let organizationId = body.organizationId as string | undefined;
    if (!organizationId && body.companyName) {
      const org = await findOrgByName(body.companyName);
      if (!org) {
        return NextResponse.json(
          { error: "Company not found." },
          { status: 404 },
        );
      }
      organizationId = org.id;
    }
    if (!organizationId) {
      return NextResponse.json(
        { error: "organizationId required" },
        { status: 400 },
      );
    }

    const request = await createJoinRequest({
      organizationId,
      userId: session.user.id,
      note: body.note,
    });
    return NextResponse.json({ ok: true, request }, { status: 201 });
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Could not create request.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
