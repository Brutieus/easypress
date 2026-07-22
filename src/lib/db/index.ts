import fs from "fs";
import path from "path";
import { drizzle as drizzleSqlite } from "drizzle-orm/better-sqlite3";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { getEnv } from "@/lib/env";
import * as sqliteSchema from "./schema";
import * as pgSchema from "./schema.pg";

export type AppSchema = typeof sqliteSchema;

const globalForDb = globalThis as unknown as {
  __epSqlite?: import("better-sqlite3").Database;
  __epSqliteDrizzle?: BetterSQLite3Database<typeof sqliteSchema>;
  __epPg?: ReturnType<typeof import("postgres")>;
  __epPgDrizzle?: PostgresJsDatabase<typeof pgSchema>;
};

function ensureLocalDirs() {
  const env = getEnv();
  if (env.dbDriver === "sqlite") {
    fs.mkdirSync(path.dirname(env.sqlitePath), { recursive: true });
  }
  if (env.storageDriver === "local") {
    fs.mkdirSync(env.localUploadDir, { recursive: true });
  }
}

function migrateSqlite(sqlite: import("better-sqlite3").Database) {
  // Keep bootstrap migrations for local zero-config DX
  sqlite.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      invite_code TEXT UNIQUE,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS memberships (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member',
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE INDEX IF NOT EXISTS memberships_org_idx ON memberships(organization_id);
    CREATE INDEX IF NOT EXISTS memberships_user_idx ON memberships(user_id);

    CREATE TABLE IF NOT EXISTS recipes (
      id TEXT PRIMARY KEY,
      organization_id TEXT REFERENCES organizations(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      process_type TEXT NOT NULL,
      substrate TEXT NOT NULL DEFAULT '',
      brand_sku TEXT NOT NULL DEFAULT '',
      temperature_f REAL NOT NULL,
      pressure TEXT NOT NULL,
      peel_type TEXT NOT NULL,
      needs_prepress INTEGER NOT NULL DEFAULT 0,
      prepress_seconds REAL,
      press_seconds REAL NOT NULL,
      needs_second_press INTEGER NOT NULL DEFAULT 0,
      second_press_seconds REAL,
      protective_sheet_notes TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE INDEX IF NOT EXISTS recipes_org_idx ON recipes(organization_id);
    CREATE INDEX IF NOT EXISTS recipes_title_idx ON recipes(title);
    CREATE INDEX IF NOT EXISTS recipes_process_idx ON recipes(process_type);

    CREATE TABLE IF NOT EXISTS media_assets (
      id TEXT PRIMARY KEY,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      organization_id TEXT REFERENCES organizations(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      storage_key TEXT NOT NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE INDEX IF NOT EXISTS media_recipe_idx ON media_assets(recipe_id);
    CREATE INDEX IF NOT EXISTS media_org_idx ON media_assets(organization_id);

    CREATE TABLE IF NOT EXISTS delete_requests (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      recipe_title TEXT NOT NULL,
      requested_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      reviewed_at INTEGER
    );

    CREATE INDEX IF NOT EXISTS delete_req_org_idx ON delete_requests(organization_id);
    CREATE INDEX IF NOT EXISTS delete_req_status_idx ON delete_requests(status);

    CREATE TABLE IF NOT EXISTS join_requests (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      reviewed_at INTEGER
    );

    CREATE INDEX IF NOT EXISTS join_req_org_idx ON join_requests(organization_id);
    CREATE INDEX IF NOT EXISTS join_req_user_idx ON join_requests(user_id);
    CREATE INDEX IF NOT EXISTS join_req_status_idx ON join_requests(status);
  `);

  const orgCols = sqlite
    .prepare(`PRAGMA table_info(organizations)`)
    .all() as { name: string }[];
  if (!orgCols.some((c) => c.name === "invite_code")) {
    sqlite.exec(`ALTER TABLE organizations ADD COLUMN invite_code TEXT`);
  }
  sqlite.exec(
    `CREATE UNIQUE INDEX IF NOT EXISTS organizations_invite_code_idx ON organizations(invite_code)`,
  );

  sqlite
    .prepare(`UPDATE memberships SET role = 'member' WHERE role = 'admin'`)
    .run();
}

function getSqliteDb() {
  const env = getEnv();
  ensureLocalDirs();
  if (!globalForDb.__epSqlite) {
    // Dynamic require keeps better-sqlite3 out of edge/pg-only bundles when possible
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Database = require("better-sqlite3") as typeof import("better-sqlite3");
    const sqlite = new Database(env.sqlitePath);
    sqlite.pragma("journal_mode = WAL");
    sqlite.pragma("foreign_keys = ON");
    migrateSqlite(sqlite);
    globalForDb.__epSqlite = sqlite;
  } else {
    migrateSqlite(globalForDb.__epSqlite);
  }
  if (!globalForDb.__epSqliteDrizzle) {
    globalForDb.__epSqliteDrizzle = drizzleSqlite(globalForDb.__epSqlite, {
      schema: sqliteSchema,
    });
  }
  return globalForDb.__epSqliteDrizzle;
}

function getPostgresDb() {
  const env = getEnv();
  if (!env.databaseUrl) {
    throw new Error("DATABASE_URL is required for postgres driver");
  }
  if (!globalForDb.__epPg) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const postgres = require("postgres") as typeof import("postgres");
    globalForDb.__epPg = postgres(env.databaseUrl, {
      max: 10,
      idle_timeout: 20,
      prepare: false,
    });
  }
  if (!globalForDb.__epPgDrizzle) {
    globalForDb.__epPgDrizzle = drizzlePg(globalForDb.__epPg, {
      schema: pgSchema,
    });
  }
  return globalForDb.__epPgDrizzle;
}

/** Active schema tables (sqlite or pg) — use this in queries. */
export function activeSchema(): typeof sqliteSchema {
  // Cast: pg tables are structurally query-compatible at runtime; types stay sqlite-shaped.
  return (
    getEnv().dbDriver === "postgres" ? pgSchema : sqliteSchema
  ) as typeof sqliteSchema;
}

/**
 * Dialect-aware table access without Proxy.
 *
 * A Proxy over the sqlite module namespace breaks under Postgres:
 *   'get' on proxy: property 'users' is a read-only and non-configurable...
 * Even Proxy({}) can misbehave once getOwnPropertyDescriptor returns
 * non-configurable module-namespace descriptors. Plain getters are safe.
 */
export const schema = {
  get users() {
    return activeSchema().users;
  },
  get organizations() {
    return activeSchema().organizations;
  },
  get memberships() {
    return activeSchema().memberships;
  },
  get recipes() {
    return activeSchema().recipes;
  },
  get mediaAssets() {
    return activeSchema().mediaAssets;
  },
  get deleteRequests() {
    return activeSchema().deleteRequests;
  },
  get joinRequests() {
    return activeSchema().joinRequests;
  },
} as typeof sqliteSchema;

/** Drizzle DB instance for the configured driver. */
export function getDb(): BetterSQLite3Database<typeof sqliteSchema> {
  if (getEnv().dbDriver === "postgres") {
    return getPostgresDb() as unknown as BetterSQLite3Database<
      typeof sqliteSchema
    >;
  }
  return getSqliteDb();
}

/** @deprecated prefer getEnv().localUploadDir / getStorage() */
export function getUploadsDir() {
  ensureLocalDirs();
  return getEnv().localUploadDir;
}

export { sqliteSchema, pgSchema };
