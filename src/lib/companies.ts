import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { execute, selectMany, selectOne } from "./db/ops";
import { generateInviteCode } from "./invite";
import { slugify } from "./utils";
import type { Membership, Organization, Role } from "./db/schema";

export async function findOrgByName(name: string) {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return null;
  const db = getDb();
  return selectOne<Organization>(
    db
      .select()
      .from(schema.organizations)
      .where(sql`lower(${schema.organizations.name}) = ${normalized}`),
  );
}

export async function listUserMemberships(userId: string) {
  const db = getDb();
  return selectMany<{
    membershipId: string;
    role: Role;
    organizationId: string;
    organizationName: string;
    organizationSlug: string;
  }>(
    db
      .select({
        membershipId: schema.memberships.id,
        role: schema.memberships.role,
        organizationId: schema.organizations.id,
        organizationName: schema.organizations.name,
        organizationSlug: schema.organizations.slug,
      })
      .from(schema.memberships)
      .innerJoin(
        schema.organizations,
        eq(schema.memberships.organizationId, schema.organizations.id),
      )
      .where(eq(schema.memberships.userId, userId)),
  );
}

export async function createCompanyForUser(userId: string, companyName: string) {
  const name = companyName.trim();
  if (!name) throw new Error("Company name is required.");

  const existing = await findOrgByName(name);
  if (existing) {
    const err = new Error("COMPANY_EXISTS") as Error & {
      code: string;
      organizationId: string;
      organizationName: string;
    };
    err.code = "COMPANY_EXISTS";
    err.organizationId = existing.id;
    err.organizationName = existing.name;
    throw err;
  }

  const db = getDb();
  const orgId = crypto.randomUUID();
  const membershipId = crypto.randomUUID();
  const baseSlug = slugify(name) || "company";
  let slug = baseSlug;
  let n = 1;
  while (
    await selectOne(
      db
        .select()
        .from(schema.organizations)
        .where(eq(schema.organizations.slug, slug)),
    )
  ) {
    slug = `${baseSlug}-${n++}`;
  }

  let invite = generateInviteCode();
  while (
    await selectOne(
      db
        .select()
        .from(schema.organizations)
        .where(eq(schema.organizations.inviteCode, invite)),
    )
  ) {
    invite = generateInviteCode();
  }

  const now = new Date();
  await execute(
    db.insert(schema.organizations).values({
      id: orgId,
      name,
      slug,
      inviteCode: invite,
      createdAt: now,
    }),
  );

  await execute(
    db.insert(schema.memberships).values({
      id: membershipId,
      organizationId: orgId,
      userId,
      role: "owner",
      createdAt: now,
    }),
  );

  const org = await selectOne<Organization>(
    db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.id, orgId)),
  );
  return org!;
}

export async function setMembershipRole(
  membershipId: string,
  organizationId: string,
  role: Role,
) {
  if (role === "owner") {
    throw new Error("Cannot assign owner role this way.");
  }
  const db = getDb();
  const row = await selectOne<Membership>(
    db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.id, membershipId),
          eq(schema.memberships.organizationId, organizationId),
        ),
      ),
  );
  if (!row) throw new Error("Member not found.");
  if (row.role === "owner") throw new Error("Cannot change the owner role.");

  await execute(
    db
      .update(schema.memberships)
      .set({ role })
      .where(eq(schema.memberships.id, membershipId)),
  );
}

export async function removeMembership(
  membershipId: string,
  organizationId: string,
  actorUserId: string,
) {
  const db = getDb();
  const row = await selectOne<Membership>(
    db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.id, membershipId),
          eq(schema.memberships.organizationId, organizationId),
        ),
      ),
  );
  if (!row) throw new Error("Member not found.");
  if (row.role === "owner") throw new Error("Cannot remove the company owner.");
  if (row.userId === actorUserId) throw new Error("You cannot remove yourself.");

  await execute(
    db
      .delete(schema.memberships)
      .where(eq(schema.memberships.id, membershipId)),
  );
}
