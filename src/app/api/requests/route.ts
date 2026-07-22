import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/permissions";
import {
  countPendingRequests,
  listOwnerPendingRequests,
} from "@/lib/requests";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.organization || !can(session.role, "requests:review")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const items = await listOwnerPendingRequests(session.organization.id);
  const count = await countPendingRequests(session.organization.id);
  return NextResponse.json({ items, count });
}
