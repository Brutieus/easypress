import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/permissions";
import {
  approveDeleteRequest,
  approveJoinRequest,
  denyDeleteRequest,
  denyJoinRequest,
} from "@/lib/requests";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!session.organization || !can(session.role, "requests:review")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();
  const action = body.action as "approve" | "deny";
  const type = body.type as "delete" | "join";

  if (!action || !type) {
    return NextResponse.json(
      { error: "action and type required" },
      { status: 400 },
    );
  }

  try {
    const orgId = session.organization.id;
    const reviewerId = session.user.id;

    if (type === "delete") {
      if (action === "approve") await approveDeleteRequest(id, orgId, reviewerId);
      else await denyDeleteRequest(id, orgId, reviewerId);
    } else {
      if (action === "approve") await approveJoinRequest(id, orgId, reviewerId);
      else await denyJoinRequest(id, orgId, reviewerId);
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    const message =
      e instanceof Error ? e.message : "Could not process request.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
