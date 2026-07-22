import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { getDb, schema } from "./db";
import { execute, selectOne } from "./db/ops";
import { createCompanyForUser, listUserMemberships } from "./companies";
import { createJoinRequest } from "./requests";
import type { Membership, Organization, Role, User } from "./db/schema";
import { normalizeRole } from "./permissions";

const SESSION_COOKIE = "presslog_session";
const SESSION_DAYS = 30;

type SessionPayload = {
  userId: string;
  organizationId: string | null;
  exp: number;
};

export type Session = {
  user: User;
  membership: Membership | null;
  organization: Organization | null;
  role: Role | null;
};

function authSecret() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getEnv } = require("./env") as typeof import("./env");
    return getEnv().authSecret;
  } catch {
    return (
      process.env.AUTH_SECRET ||
      "presslog-dev-secret-change-me-in-production"
    );
  }
}

function sign(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", authSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verify(token: string): SessionPayload | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", authSecret()).update(body).digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as SessionPayload;
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function createSession(
  userId: string,
  organizationId: string | null,
) {
  const exp = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const token = sign({ userId, organizationId, exp });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(exp),
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const payload = verify(token);
  if (!payload) return null;

  const db = getDb();
  const user = await selectOne<User>(
    db.select().from(schema.users).where(eq(schema.users.id, payload.userId)),
  );
  if (!user) return null;

  if (!payload.organizationId) {
    return { user, membership: null, organization: null, role: null };
  }

  const membership = await selectOne<Membership>(
    db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.userId, payload.userId),
          eq(schema.memberships.organizationId, payload.organizationId),
        ),
      ),
  );

  if (!membership) {
    return { user, membership: null, organization: null, role: null };
  }

  const organization = await selectOne<Organization>(
    db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.id, payload.organizationId)),
  );
  if (!organization) {
    return { user, membership: null, organization: null, role: null };
  }

  return {
    user,
    membership,
    organization,
    role: normalizeRole(membership.role),
  };
}

export async function requireSession() {
  const session = await getSession();
  if (!session) throw new Error("UNAUTHORIZED");
  return session;
}

export async function requireOrgSession() {
  const session = await requireSession();
  if (!session.organization || !session.membership) {
    throw new Error("NO_COMPANY");
  }
  return session as Session & {
    organization: Organization;
    membership: Membership;
    role: Role;
  };
}

export class AuthError extends Error {
  code?: string;
  organizationId?: string;
  organizationName?: string;
  constructor(
    message: string,
    extra?: {
      code?: string;
      organizationId?: string;
      organizationName?: string;
    },
  ) {
    super(message);
    this.code = extra?.code;
    this.organizationId = extra?.organizationId;
    this.organizationName = extra?.organizationName;
  }
}

export async function registerUser(input: {
  email: string;
  password: string;
  name: string;
  companyName?: string;
  noCompany?: boolean;
  inviteCode?: string;
  requestJoinOrgId?: string;
}) {
  const db = getDb();
  const email = input.email.trim().toLowerCase();
  if (!email || !input.password || input.password.length < 8) {
    throw new AuthError("Invalid email or password (min 8 characters).");
  }

  const existing = await selectOne(
    db.select().from(schema.users).where(eq(schema.users.email, email)),
  );
  if (existing) {
    throw new AuthError("An account with this email already exists.");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const now = new Date();
  const userId = crypto.randomUUID();

  await execute(
    db.insert(schema.users).values({
      id: userId,
      email,
      name: input.name.trim() || email.split("@")[0],
      passwordHash,
      createdAt: now,
    }),
  );

  if (input.inviteCode?.trim()) {
    const { joinCompanyWithCode } = await import("./invite");
    const org = await joinCompanyWithCode(userId, input.inviteCode);
    await createSession(userId, org.id);
    return {
      userId,
      organizationId: org.id,
      joinedExisting: true as const,
      pendingJoin: false as const,
    };
  }

  if (input.requestJoinOrgId) {
    await createJoinRequest({
      organizationId: input.requestJoinOrgId,
      userId,
    });
    await createSession(userId, null);
    return {
      userId,
      organizationId: null,
      joinedExisting: false as const,
      pendingJoin: true as const,
    };
  }

  if (input.noCompany || !input.companyName?.trim()) {
    await createSession(userId, null);
    return {
      userId,
      organizationId: null,
      joinedExisting: false as const,
      pendingJoin: false as const,
    };
  }

  try {
    const org = await createCompanyForUser(userId, input.companyName);
    await createSession(userId, org.id);
    return {
      userId,
      organizationId: org.id,
      joinedExisting: false as const,
      pendingJoin: false as const,
    };
  } catch (e) {
    const err = e as Error & {
      code?: string;
      organizationId?: string;
      organizationName?: string;
    };
    if (err.code === "COMPANY_EXISTS") {
      await createSession(userId, null);
      throw new AuthError("COMPANY_EXISTS", {
        code: "COMPANY_EXISTS",
        organizationId: err.organizationId,
        organizationName: err.organizationName,
      });
    }
    throw e;
  }
}

export async function loginUser(email: string, password: string) {
  const db = getDb();
  const normalized = email.trim().toLowerCase();
  const user = await selectOne<User>(
    db.select().from(schema.users).where(eq(schema.users.email, normalized)),
  );
  if (!user) throw new AuthError("Invalid email or password.");

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw new AuthError("Invalid email or password.");

  const memberships = await listUserMemberships(user.id);
  const organizationId = memberships[0]?.organizationId ?? null;
  await createSession(user.id, organizationId);
  return { userId: user.id, organizationId };
}

export function newId() {
  return crypto.randomUUID();
}

export function randomToken() {
  return randomBytes(16).toString("hex");
}
