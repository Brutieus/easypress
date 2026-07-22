import type { Role } from "./db/schema";

export type Action =
  | "recipe:view"
  | "recipe:create"
  | "recipe:edit"
  | "recipe:delete"
  | "recipe:request-delete"
  | "media:manage"
  | "team:manage"
  | "requests:review"
  | "invite:manage";

const ROLE_ACTIONS: Record<Role, Action[]> = {
  owner: [
    "recipe:view",
    "recipe:create",
    "recipe:edit",
    "recipe:delete",
    "media:manage",
    "team:manage",
    "requests:review",
    "invite:manage",
  ],
  member: [
    "recipe:view",
    "recipe:create",
    "recipe:edit",
    "recipe:request-delete",
    "media:manage",
  ],
  viewer: ["recipe:view"],
};

export function normalizeRole(role: string | null | undefined): Role {
  if (role === "owner" || role === "member" || role === "viewer") return role;
  if (role === "admin") return "member";
  return "viewer";
}

export function can(role: Role | null | undefined, action: Action): boolean {
  if (!role) return false;
  return ROLE_ACTIONS[normalizeRole(role)].includes(action);
}

export function isOwner(role: Role | null | undefined): boolean {
  return normalizeRole(role ?? "viewer") === "owner";
}
