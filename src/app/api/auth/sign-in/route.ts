import { NextResponse } from "next/server";
import { loginUser } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    await loginUser(body.email ?? "", body.password ?? "");
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Sign in failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
