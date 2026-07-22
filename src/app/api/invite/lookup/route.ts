import { NextResponse } from "next/server";
import { findOrgByInviteCode } from "@/lib/invite";

export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code") ?? "";
  const org = await findOrgByInviteCode(code);
  if (!org) {
    return NextResponse.json({ error: "Invalid invite code." }, { status: 404 });
  }
  return NextResponse.json({
    companyName: org.name,
    code: org.inviteCode,
  });
}
