import { NextResponse } from "next/server";
import { createSession, getSession } from "@/lib/auth";
import { createCompanyForUser } from "@/lib/companies";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const org = await createCompanyForUser(session.user.id, body.name ?? "");
    await createSession(session.user.id, org.id);
    return NextResponse.json({ ok: true, organization: org });
  } catch (e) {
    const err = e as Error & {
      code?: string;
      organizationId?: string;
      organizationName?: string;
    };
    if (err.code === "COMPANY_EXISTS") {
      return NextResponse.json(
        {
          error: "COMPANY_EXISTS",
          code: "COMPANY_EXISTS",
          organizationId: err.organizationId,
          organizationName: err.organizationName,
        },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: err.message || "Could not create company." },
      { status: 400 },
    );
  }
}
