import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { createSession, getSession } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { selectOne } from "@/lib/db/ops";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const organizationId = body.organizationId as string;
  if (!organizationId) {
    return NextResponse.json(
      { error: "organizationId required" },
      { status: 400 },
    );
  }

  const db = getDb();
  const membership = await selectOne(
    db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.userId, session.user.id),
          eq(schema.memberships.organizationId, organizationId),
        ),
      ),
  );

  if (!membership) {
    return NextResponse.json(
      { error: "You are not in that company." },
      { status: 403 },
    );
  }

  await createSession(session.user.id, organizationId);
  return NextResponse.json({ ok: true, organizationId });
}
