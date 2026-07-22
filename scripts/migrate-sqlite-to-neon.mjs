/**
 * One-time copy of local SQLite data → Neon Postgres.
 * Skips rows that already exist (by primary key or unique email/slug).
 */
import postgres from "postgres";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

const envPath = path.join(root, ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([^#=]+)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim();
  }
}

const dbPath = path.join(root, "data", "presslog.db");
if (!fs.existsSync(dbPath)) {
  console.error("No local SQLite at", dbPath);
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL missing");
  process.exit(1);
}

const sqlite = new Database(dbPath, { readonly: true });
const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });

function msToDate(v) {
  if (v == null) return new Date();
  if (v instanceof Date) return v;
  if (typeof v === "number") {
    // sqlite timestamp_ms
    return new Date(v < 1e12 ? v * 1000 : v);
  }
  return new Date(v);
}

function bool(v) {
  return Boolean(v);
}

try {
  const users = sqlite.prepare("SELECT * FROM users").all();
  const orgs = sqlite.prepare("SELECT * FROM organizations").all();
  const memberships = sqlite.prepare("SELECT * FROM memberships").all();
  const recipes = sqlite.prepare("SELECT * FROM recipes").all();
  const media = sqlite.prepare("SELECT * FROM media_assets").all();

  console.log("SQLite source:", {
    users: users.length,
    orgs: orgs.length,
    memberships: memberships.length,
    recipes: recipes.length,
    media: media.length,
  });

  let u = 0,
    o = 0,
    m = 0,
    r = 0,
    med = 0;

  for (const row of users) {
    const existing = await sql`SELECT id FROM users WHERE id = ${row.id} OR email = ${row.email} LIMIT 1`;
    if (existing.length) {
      console.log("skip user", row.email);
      continue;
    }
    await sql`
      INSERT INTO users (id, email, name, password_hash, created_at)
      VALUES (
        ${row.id},
        ${row.email},
        ${row.name},
        ${row.password_hash},
        ${msToDate(row.created_at)}
      )
    `;
    u++;
    console.log("user", row.email);
  }

  for (const row of orgs) {
    const existing = await sql`
      SELECT id FROM organizations WHERE id = ${row.id} OR slug = ${row.slug} LIMIT 1
    `;
    if (existing.length) {
      console.log("skip org", row.name);
      continue;
    }
    await sql`
      INSERT INTO organizations (id, name, slug, invite_code, created_at)
      VALUES (
        ${row.id},
        ${row.name},
        ${row.slug},
        ${row.invite_code ?? null},
        ${msToDate(row.created_at)}
      )
    `;
    o++;
    console.log("org", row.name);
  }

  for (const row of memberships) {
    const existing = await sql`
      SELECT id FROM memberships WHERE id = ${row.id} LIMIT 1
    `;
    if (existing.length) continue;
    // ensure parent rows exist
    const userOk = await sql`SELECT 1 FROM users WHERE id = ${row.user_id}`;
    const orgOk = await sql`SELECT 1 FROM organizations WHERE id = ${row.organization_id}`;
    if (!userOk.length || !orgOk.length) {
      console.log("skip membership missing parent", row.id);
      continue;
    }
    const role = row.role === "admin" ? "member" : row.role || "member";
    await sql`
      INSERT INTO memberships (id, organization_id, user_id, role, created_at)
      VALUES (
        ${row.id},
        ${row.organization_id},
        ${row.user_id},
        ${role},
        ${msToDate(row.created_at)}
      )
    `;
    m++;
  }

  for (const row of recipes) {
    const existing = await sql`SELECT id FROM recipes WHERE id = ${row.id} LIMIT 1`;
    if (existing.length) continue;
    if (row.created_by) {
      const userOk = await sql`SELECT 1 FROM users WHERE id = ${row.created_by}`;
      if (!userOk.length) {
        console.log("skip recipe missing user", row.title);
        continue;
      }
    }
    if (row.organization_id) {
      const orgOk = await sql`SELECT 1 FROM organizations WHERE id = ${row.organization_id}`;
      if (!orgOk.length) {
        console.log("skip recipe missing org", row.title);
        continue;
      }
    }
    await sql`
      INSERT INTO recipes (
        id, organization_id, title, process_type, substrate, brand_sku,
        temperature_f, pressure, peel_type, needs_prepress, prepress_seconds,
        press_seconds, needs_second_press, second_press_seconds,
        protective_sheet_notes, notes, created_by, created_at, updated_at
      ) VALUES (
        ${row.id},
        ${row.organization_id ?? null},
        ${row.title},
        ${row.process_type},
        ${row.substrate ?? ""},
        ${row.brand_sku ?? ""},
        ${row.temperature_f},
        ${row.pressure},
        ${row.peel_type},
        ${bool(row.needs_prepress)},
        ${row.prepress_seconds ?? null},
        ${row.press_seconds},
        ${bool(row.needs_second_press)},
        ${row.second_press_seconds ?? null},
        ${row.protective_sheet_notes ?? ""},
        ${row.notes ?? ""},
        ${row.created_by ?? null},
        ${msToDate(row.created_at)},
        ${msToDate(row.updated_at)}
      )
    `;
    r++;
    console.log("recipe", row.title);
  }

  for (const row of media) {
    const existing = await sql`SELECT id FROM media_assets WHERE id = ${row.id} LIMIT 1`;
    if (existing.length) continue;
    const recipeOk = await sql`SELECT 1 FROM recipes WHERE id = ${row.recipe_id}`;
    if (!recipeOk.length) {
      console.log("skip media missing recipe", row.file_name);
      continue;
    }
    await sql`
      INSERT INTO media_assets (
        id, recipe_id, organization_id, kind, storage_key, file_name,
        mime_type, size_bytes, sort_order, created_at
      ) VALUES (
        ${row.id},
        ${row.recipe_id},
        ${row.organization_id ?? null},
        ${row.kind},
        ${row.storage_key},
        ${row.file_name},
        ${row.mime_type},
        ${row.size_bytes},
        ${row.sort_order ?? 0},
        ${msToDate(row.created_at)}
      )
    `;
    med++;
  }

  console.log("\nMigrated:", { users: u, orgs: o, memberships: m, recipes: r, media: med });
  console.log("MIGRATE_OK — you can sign in with your old emails/passwords.");
} catch (e) {
  console.error("MIGRATE_FAIL", e);
  process.exitCode = 1;
} finally {
  sqlite.close();
  await sql.end({ timeout: 5 });
}
