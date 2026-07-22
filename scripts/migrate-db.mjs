import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, "..", "data", "presslog.db");
const db = new Database(dbPath);

db.pragma("foreign_keys = ON");

db.exec(`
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

// Ensure invite_code exists
const orgCols = db.prepare("PRAGMA table_info(organizations)").all();
if (!orgCols.some((c) => c.name === "invite_code")) {
  db.exec("ALTER TABLE organizations ADD COLUMN invite_code TEXT");
}
db.exec(
  "CREATE UNIQUE INDEX IF NOT EXISTS organizations_invite_code_idx ON organizations(invite_code)",
);

db.prepare("UPDATE memberships SET role = 'member' WHERE role = 'admin'").run();

const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
  .all();
console.log("Tables:", tables.map((t) => t.name).join(", "));
console.log("Migration OK");
db.close();
