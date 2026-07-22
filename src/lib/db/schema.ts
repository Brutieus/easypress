import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text, index } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const organizations = sqliteTable("organizations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  inviteCode: text("invite_code").unique(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const memberships = sqliteTable(
  "memberships",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["owner", "member", "viewer"] })
      .notNull()
      .default("member"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (t) => [
    index("memberships_org_idx").on(t.organizationId),
    index("memberships_user_idx").on(t.userId),
  ],
);

export const recipes = sqliteTable(
  "recipes",
  {
    id: text("id").primaryKey(),
    /** null = private recipe (only creator) */
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    title: text("title").notNull(),
    processType: text("process_type", {
      enum: ["sublimation", "dtf", "other"],
    }).notNull(),
    substrate: text("substrate").notNull().default(""),
    brandSku: text("brand_sku").notNull().default(""),
    temperatureF: real("temperature_f").notNull(),
    pressure: text("pressure", {
      enum: ["light", "medium", "firm"],
    }).notNull(),
    peelType: text("peel_type", {
      enum: ["hot", "warm", "cold", "n/a"],
    }).notNull(),
    needsPrepress: integer("needs_prepress", { mode: "boolean" })
      .notNull()
      .default(false),
    prepressSeconds: real("prepress_seconds"),
    pressSeconds: real("press_seconds").notNull(),
    needsSecondPress: integer("needs_second_press", { mode: "boolean" })
      .notNull()
      .default(false),
    secondPressSeconds: real("second_press_seconds"),
    protectiveSheetNotes: text("protective_sheet_notes").notNull().default(""),
    notes: text("notes").notNull().default(""),
    createdBy: text("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (t) => [
    index("recipes_org_idx").on(t.organizationId),
    index("recipes_title_idx").on(t.title),
    index("recipes_process_idx").on(t.processType),
  ],
);

export const mediaAssets = sqliteTable(
  "media_assets",
  {
    id: text("id").primaryKey(),
    recipeId: text("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    /** null for private recipe media */
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    kind: text("kind", { enum: ["image", "video"] }).notNull(),
    storageKey: text("storage_key").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (t) => [
    index("media_recipe_idx").on(t.recipeId),
    index("media_org_idx").on(t.organizationId),
  ],
);

export const deleteRequests = sqliteTable(
  "delete_requests",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    recipeId: text("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    recipeTitle: text("recipe_title").notNull(),
    requestedBy: text("requested_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    note: text("note").notNull().default(""),
    status: text("status", {
      enum: ["pending", "approved", "denied"],
    })
      .notNull()
      .default("pending"),
    reviewedBy: text("reviewed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
  },
  (t) => [
    index("delete_req_org_idx").on(t.organizationId),
    index("delete_req_status_idx").on(t.status),
  ],
);

export const joinRequests = sqliteTable(
  "join_requests",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    note: text("note").notNull().default(""),
    status: text("status", {
      enum: ["pending", "approved", "denied"],
    })
      .notNull()
      .default("pending"),
    reviewedBy: text("reviewed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
  },
  (t) => [
    index("join_req_org_idx").on(t.organizationId),
    index("join_req_user_idx").on(t.userId),
    index("join_req_status_idx").on(t.status),
  ],
);

export type User = typeof users.$inferSelect;
export type Organization = typeof organizations.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type Recipe = typeof recipes.$inferSelect;
export type MediaAsset = typeof mediaAssets.$inferSelect;
export type DeleteRequest = typeof deleteRequests.$inferSelect;
export type JoinRequest = typeof joinRequests.$inferSelect;
export type Role = Membership["role"];
