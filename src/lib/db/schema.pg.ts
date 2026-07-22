import { sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

const ts = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow();

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: ts("created_at"),
});

export const organizations = pgTable("organizations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  inviteCode: text("invite_code").unique(),
  createdAt: ts("created_at"),
});

export const memberships = pgTable(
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
    createdAt: ts("created_at"),
  },
  (t) => [
    index("memberships_org_idx").on(t.organizationId),
    index("memberships_user_idx").on(t.userId),
  ],
);

export const recipes = pgTable(
  "recipes",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    title: text("title").notNull(),
    processType: text("process_type", {
      enum: ["sublimation", "dtf", "other"],
    }).notNull(),
    substrate: text("substrate").notNull().default(""),
    brandSku: text("brand_sku").notNull().default(""),
    temperatureF: doublePrecision("temperature_f").notNull(),
    pressure: text("pressure", {
      enum: ["light", "medium", "firm"],
    }).notNull(),
    peelType: text("peel_type", {
      enum: ["hot", "warm", "cold", "n/a"],
    }).notNull(),
    needsPrepress: boolean("needs_prepress").notNull().default(false),
    prepressSeconds: doublePrecision("prepress_seconds"),
    pressSeconds: doublePrecision("press_seconds").notNull(),
    needsSecondPress: boolean("needs_second_press").notNull().default(false),
    secondPressSeconds: doublePrecision("second_press_seconds"),
    protectiveSheetNotes: text("protective_sheet_notes").notNull().default(""),
    notes: text("notes").notNull().default(""),
    createdBy: text("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: ts("created_at"),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("recipes_org_idx").on(t.organizationId),
    index("recipes_title_idx").on(t.title),
    index("recipes_process_idx").on(t.processType),
  ],
);

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: text("id").primaryKey(),
    recipeId: text("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    kind: text("kind", { enum: ["image", "video"] }).notNull(),
    storageKey: text("storage_key").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: ts("created_at"),
  },
  (t) => [
    index("media_recipe_idx").on(t.recipeId),
    index("media_org_idx").on(t.organizationId),
  ],
);

export const deleteRequests = pgTable(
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
    createdAt: ts("created_at"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: "date" }),
  },
  (t) => [
    index("delete_req_org_idx").on(t.organizationId),
    index("delete_req_status_idx").on(t.status),
  ],
);

export const joinRequests = pgTable(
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
    createdAt: ts("created_at"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true, mode: "date" }),
  },
  (t) => [
    index("join_req_org_idx").on(t.organizationId),
    index("join_req_user_idx").on(t.userId),
    index("join_req_status_idx").on(t.status),
  ],
);

// silence unused sql import if any
void sql;
