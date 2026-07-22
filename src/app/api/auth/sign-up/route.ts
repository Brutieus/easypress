import { NextResponse } from "next/server";
import { AuthError, registerUser } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = await registerUser({
      email: body.email ?? "",
      password: body.password ?? "",
      name: body.name ?? "",
      companyName: body.companyName ?? "",
      noCompany: Boolean(body.noCompany),
      inviteCode: body.inviteCode ?? "",
      requestJoinOrgId: body.requestJoinOrgId ?? undefined,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    if (e instanceof AuthError && e.code === "COMPANY_EXISTS") {
      return NextResponse.json(
        {
          error: "COMPANY_EXISTS",
          code: "COMPANY_EXISTS",
          organizationId: e.organizationId,
          organizationName: e.organizationName,
          accountCreated: true,
        },
        { status: 409 },
      );
    }
    const message = e instanceof Error ? e.message : "Sign up failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
