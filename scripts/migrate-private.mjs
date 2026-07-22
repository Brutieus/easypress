import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database(path.join(__dirname, "..", "data", "presslog.db"));

function ensureNullable(table) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  const org = cols.find((c) => c.name === "organization_id");
  console.log(table, "organization_id notnull=", org?.notnull);
  if (!org || org.notnull === 0) {
    console.log(table, "already nullable");
    return;
  }
  db.pragma("foreign_keys = OFF");
  if (table === "recipes") {
    db.exec(`
      CREATE TABLE recipes__new (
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
      INSERT INTO recipes__new SELECT * FROM recipes;
      DROP TABLE recipes;
      ALTER TABLE recipes__new RENAME TO recipes;
      CREATE INDEX IF NOT EXISTS recipes_org_idx ON recipes(organization_id);
      CREATE INDEX IF NOT EXISTS recipes_title_idx ON recipes(title);
      CREATE INDEX IF NOT EXISTS recipes_process_idx ON recipes(process_type);
    `);
  } else {
    db.exec(`
      CREATE TABLE media_assets__new (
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
      INSERT INTO media_assets__new SELECT * FROM media_assets;
      DROP TABLE media_assets;
      ALTER TABLE media_assets__new RENAME TO media_assets;
      CREATE INDEX IF NOT EXISTS media_recipe_idx ON media_assets(recipe_id);
      CREATE INDEX IF NOT EXISTS media_org_idx ON media_assets(organization_id);
    `);
  }
  db.pragma("foreign_keys = ON");
  console.log(table, "migrated to nullable");
}

ensureNullable("recipes");
ensureNullable("media_assets");
db.close();
