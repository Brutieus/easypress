import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { execute, selectMany, selectOne } from "./db/ops";
import { deleteRecipeStorage } from "./media";
import { deleteRecipe, getRecipeById, isPrivateRecipe } from "./recipes";
import type { DeleteRequest, JoinRequest, Membership } from "./db/schema";

export async function createDeleteRequest(opts: {
  organizationId: string;
  recipeId: string;
  userId: string;
  note?: string;
}) {
  const recipe = await getRecipeById(opts.recipeId);
  if (!recipe || isPrivateRecipe(recipe)) throw new Error("Recipe not found.");
  if (recipe.organizationId !== opts.organizationId) {
    throw new Error("Recipe not found.");
  }

  const db = getDb();
  const existing = await selectOne(
    db
      .select()
      .from(schema.deleteRequests)
      .where(
        and(
          eq(schema.deleteRequests.recipeId, opts.recipeId),
          eq(schema.deleteRequests.status, "pending"),
        ),
      ),
  );
  if (existing) {
    throw new Error("A delete request is already pending for this recipe.");
  }

  const id = crypto.randomUUID();
  await execute(
    db.insert(schema.deleteRequests).values({
      id,
      organizationId: opts.organizationId,
      recipeId: opts.recipeId,
      recipeTitle: recipe.title,
      requestedBy: opts.userId,
      note: (opts.note ?? "").trim(),
      status: "pending",
      createdAt: new Date(),
    }),
  );

  return (await selectOne<DeleteRequest>(
    db
      .select()
      .from(schema.deleteRequests)
      .where(eq(schema.deleteRequests.id, id)),
  ))!;
}

export async function getPendingDeleteForRecipe(recipeId: string) {
  const db = getDb();
  return selectOne<DeleteRequest>(
    db
      .select()
      .from(schema.deleteRequests)
      .where(
        and(
          eq(schema.deleteRequests.recipeId, recipeId),
          eq(schema.deleteRequests.status, "pending"),
        ),
      ),
  );
}

export async function createJoinRequest(opts: {
  organizationId: string;
  userId: string;
  note?: string;
}) {
  const db = getDb();
  const alreadyMember = await selectOne(
    db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.organizationId, opts.organizationId),
          eq(schema.memberships.userId, opts.userId),
        ),
      ),
  );
  if (alreadyMember) throw new Error("You are already in this company.");

  const existing = await selectOne(
    db
      .select()
      .from(schema.joinRequests)
      .where(
        and(
          eq(schema.joinRequests.organizationId, opts.organizationId),
          eq(schema.joinRequests.userId, opts.userId),
          eq(schema.joinRequests.status, "pending"),
        ),
      ),
  );
  if (existing) {
    throw new Error("You already have a pending request for this company.");
  }

  const id = crypto.randomUUID();
  await execute(
    db.insert(schema.joinRequests).values({
      id,
      organizationId: opts.organizationId,
      userId: opts.userId,
      note: (opts.note ?? "").trim(),
      status: "pending",
      createdAt: new Date(),
    }),
  );

  return (await selectOne<JoinRequest>(
    db
      .select()
      .from(schema.joinRequests)
      .where(eq(schema.joinRequests.id, id)),
  ))!;
}

export async function listPendingJoinForUser(userId: string) {
  const db = getDb();
  return selectMany<{
    id: string;
    status: string;
    createdAt: Date;
    organizationId: string;
    organizationName: string;
  }>(
    db
      .select({
        id: schema.joinRequests.id,
        status: schema.joinRequests.status,
        createdAt: schema.joinRequests.createdAt,
        organizationId: schema.organizations.id,
        organizationName: schema.organizations.name,
      })
      .from(schema.joinRequests)
      .innerJoin(
        schema.organizations,
        eq(schema.joinRequests.organizationId, schema.organizations.id),
      )
      .where(
        and(
          eq(schema.joinRequests.userId, userId),
          eq(schema.joinRequests.status, "pending"),
        ),
      ),
  );
}

export async function countPendingRequests(organizationId: string) {
  const db = getDb();
  const deletes = await selectMany(
    db
      .select()
      .from(schema.deleteRequests)
      .where(
        and(
          eq(schema.deleteRequests.organizationId, organizationId),
          eq(schema.deleteRequests.status, "pending"),
        ),
      ),
  );
  const joins = await selectMany(
    db
      .select()
      .from(schema.joinRequests)
      .where(
        and(
          eq(schema.joinRequests.organizationId, organizationId),
          eq(schema.joinRequests.status, "pending"),
        ),
      ),
  );
  return deletes.length + joins.length;
}

export type PendingRequestItem = {
  id: string;
  type: "delete" | "join";
  title: string;
  note: string;
  createdAt: Date;
  requesterName: string;
  requesterEmail: string;
  recipeId: string | null;
  userId: string;
};

export async function listOwnerPendingRequests(
  organizationId: string,
): Promise<PendingRequestItem[]> {
  const db = getDb();

  const deletes = await selectMany<{
    id: string;
    title: string;
    note: string;
    createdAt: Date;
    requesterName: string;
    requesterEmail: string;
    recipeId: string;
    userId: string;
  }>(
    db
      .select({
        id: schema.deleteRequests.id,
        title: schema.deleteRequests.recipeTitle,
        note: schema.deleteRequests.note,
        createdAt: schema.deleteRequests.createdAt,
        requesterName: schema.users.name,
        requesterEmail: schema.users.email,
        recipeId: schema.deleteRequests.recipeId,
        userId: schema.deleteRequests.requestedBy,
      })
      .from(schema.deleteRequests)
      .innerJoin(
        schema.users,
        eq(schema.deleteRequests.requestedBy, schema.users.id),
      )
      .where(
        and(
          eq(schema.deleteRequests.organizationId, organizationId),
          eq(schema.deleteRequests.status, "pending"),
        ),
      )
      .orderBy(desc(schema.deleteRequests.createdAt)),
  );

  const joins = await selectMany<{
    id: string;
    note: string;
    createdAt: Date;
    requesterName: string;
    requesterEmail: string;
    userId: string;
  }>(
    db
      .select({
        id: schema.joinRequests.id,
        note: schema.joinRequests.note,
        createdAt: schema.joinRequests.createdAt,
        requesterName: schema.users.name,
        requesterEmail: schema.users.email,
        userId: schema.joinRequests.userId,
      })
      .from(schema.joinRequests)
      .innerJoin(schema.users, eq(schema.joinRequests.userId, schema.users.id))
      .where(
        and(
          eq(schema.joinRequests.organizationId, organizationId),
          eq(schema.joinRequests.status, "pending"),
        ),
      )
      .orderBy(desc(schema.joinRequests.createdAt)),
  );

  const items: PendingRequestItem[] = [
    ...deletes.map((d) => ({
      id: d.id,
      type: "delete" as const,
      title: d.title,
      note: d.note,
      createdAt: d.createdAt,
      requesterName: d.requesterName,
      requesterEmail: d.requesterEmail,
      recipeId: d.recipeId,
      userId: d.userId,
    })),
    ...joins.map((j) => ({
      id: j.id,
      type: "join" as const,
      title: j.requesterName,
      note: j.note,
      createdAt: j.createdAt,
      requesterName: j.requesterName,
      requesterEmail: j.requesterEmail,
      recipeId: null,
      userId: j.userId,
    })),
  ];

  return items.sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function approveDeleteRequest(
  requestId: string,
  organizationId: string,
  reviewerId: string,
) {
  const db = getDb();
  const req = await selectOne<DeleteRequest>(
    db
      .select()
      .from(schema.deleteRequests)
      .where(
        and(
          eq(schema.deleteRequests.id, requestId),
          eq(schema.deleteRequests.organizationId, organizationId),
          eq(schema.deleteRequests.status, "pending"),
        ),
      ),
  );
  if (!req) throw new Error("Request not found.");

  const recipe = await getRecipeById(req.recipeId);
  await deleteRecipe(req.recipeId);
  if (recipe) await deleteRecipeStorage(recipe);

  await execute(
    db
      .update(schema.deleteRequests)
      .set({
        status: "approved",
        reviewedBy: reviewerId,
        reviewedAt: new Date(),
      })
      .where(eq(schema.deleteRequests.id, requestId)),
  );
}

export async function denyDeleteRequest(
  requestId: string,
  organizationId: string,
  reviewerId: string,
) {
  const db = getDb();
  const req = await selectOne(
    db
      .select()
      .from(schema.deleteRequests)
      .where(
        and(
          eq(schema.deleteRequests.id, requestId),
          eq(schema.deleteRequests.organizationId, organizationId),
          eq(schema.deleteRequests.status, "pending"),
        ),
      ),
  );
  if (!req) throw new Error("Request not found.");

  await execute(
    db
      .update(schema.deleteRequests)
      .set({
        status: "denied",
        reviewedBy: reviewerId,
        reviewedAt: new Date(),
      })
      .where(eq(schema.deleteRequests.id, requestId)),
  );
}

export async function approveJoinRequest(
  requestId: string,
  organizationId: string,
  reviewerId: string,
) {
  const db = getDb();
  const req = await selectOne<JoinRequest>(
    db
      .select()
      .from(schema.joinRequests)
      .where(
        and(
          eq(schema.joinRequests.id, requestId),
          eq(schema.joinRequests.organizationId, organizationId),
          eq(schema.joinRequests.status, "pending"),
        ),
      ),
  );
  if (!req) throw new Error("Request not found.");

  const existing = await selectOne<Membership>(
    db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.userId, req.userId),
          eq(schema.memberships.organizationId, organizationId),
        ),
      ),
  );

  if (!existing) {
    await execute(
      db.insert(schema.memberships).values({
        id: crypto.randomUUID(),
        organizationId,
        userId: req.userId,
        role: "member",
        createdAt: new Date(),
      }),
    );
  }

  await execute(
    db
      .update(schema.joinRequests)
      .set({
        status: "approved",
        reviewedBy: reviewerId,
        reviewedAt: new Date(),
      })
      .where(eq(schema.joinRequests.id, requestId)),
  );

  return req.userId;
}

export async function denyJoinRequest(
  requestId: string,
  organizationId: string,
  reviewerId: string,
) {
  const db = getDb();
  const req = await selectOne(
    db
      .select()
      .from(schema.joinRequests)
      .where(
        and(
          eq(schema.joinRequests.id, requestId),
          eq(schema.joinRequests.organizationId, organizationId),
          eq(schema.joinRequests.status, "pending"),
        ),
      ),
  );
  if (!req) throw new Error("Request not found.");

  await execute(
    db
      .update(schema.joinRequests)
      .set({
        status: "denied",
        reviewedBy: reviewerId,
        reviewedAt: new Date(),
      })
      .where(eq(schema.joinRequests.id, requestId)),
  );
}
