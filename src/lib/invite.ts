import { and, eq } from "drizzle-orm";
import { randomBytes } from "crypto";
import { getDb, schema } from "./db";
import { execute, selectMany, selectOne } from "./db/ops";
import type { Membership, Organization, User } from "./db/schema";

/** Easy-to-read alphabet (no 0/O/1/I). */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateInviteCode(): string {
  const bytes = randomBytes(8);
  let raw = "";
  for (let i = 0; i < 8; i++) {
    raw += ALPHABET[bytes[i]! % ALPHABET.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

export { normalizeInviteCode } from "./invite-format";
import { normalizeInviteCode } from "./invite-format";

export async function findOrgByInviteCode(code: string) {
  const normalized = normalizeInviteCode(code);
  if (normalized.replace("-", "").length < 8) return null;
  const db = getDb();
  return selectOne<Organization>(
    db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.inviteCode, normalized)),
  );
}

export async function ensureOrgInviteCode(organizationId: string): Promise<string> {
  const db = getDb();
  const org = await selectOne<Organization>(
    db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.id, organizationId)),
  );
  if (!org) throw new Error("Company not found.");
  if (org.inviteCode) return org.inviteCode;

  const code = await uniqueInviteCode();
  await execute(
    db
      .update(schema.organizations)
      .set({ inviteCode: code })
      .where(eq(schema.organizations.id, organizationId)),
  );
  return code;
}

export async function regenerateOrgInviteCode(
  organizationId: string,
): Promise<string> {
  const db = getDb();
  const code = await uniqueInviteCode();
  await execute(
    db
      .update(schema.organizations)
      .set({ inviteCode: code })
      .where(eq(schema.organizations.id, organizationId)),
  );
  return code;
}

async function uniqueInviteCode(): Promise<string> {
  const db = getDb();
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = generateInviteCode();
    const existing = await selectOne(
      db
        .select()
        .from(schema.organizations)
        .where(eq(schema.organizations.inviteCode, code)),
    );
    if (!existing) return code;
  }
  throw new Error("Could not generate a unique invite code.");
}

export async function joinCompanyWithCode(userId: string, code: string) {
  const org = await findOrgByInviteCode(code);
  if (!org) {
    throw new Error("Invalid invite code. Check the code and try again.");
  }

  const db = getDb();
  const existing = await selectOne<Membership>(
    db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.userId, userId),
          eq(schema.memberships.organizationId, org.id),
        ),
      ),
  );

  if (!existing) {
    await execute(
      db.insert(schema.memberships).values({
        id: crypto.randomUUID(),
        organizationId: org.id,
        userId,
        role: "member",
        createdAt: new Date(),
      }),
    );
  }

  return org;
}

export async function listTeamMembers(organizationId: string) {
  const db = getDb();
  return selectMany<{
    membershipId: string;
    role: Membership["role"];
    userId: string;
    name: string;
    email: string;
    joinedAt: Date;
  }>(
    db
      .select({
        membershipId: schema.memberships.id,
        role: schema.memberships.role,
        userId: schema.users.id,
        name: schema.users.name,
        email: schema.users.email,
        joinedAt: schema.memberships.createdAt,
      })
      .from(schema.memberships)
      .innerJoin(schema.users, eq(schema.memberships.userId, schema.users.id))
      .where(eq(schema.memberships.organizationId, organizationId)),
  );
}
