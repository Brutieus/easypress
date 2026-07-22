import postgres from "postgres";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

// load .env.local
const envPath = path.join(root, ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([^#=]+)=(.*)$/);
    if (m) process.env[m[1].trim()] = m[2].trim();
  }
}

const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });
try {
  const neonUsers = await sql`
    SELECT email, name, created_at FROM users ORDER BY created_at DESC LIMIT 30
  `;
  console.log(`=== NEON users (${neonUsers.length}) ===`);
  for (const u of neonUsers) {
    console.log(" -", u.email, "|", u.name);
  }
} catch (e) {
  console.log("NEON error:", e.message);
} finally {
  await sql.end({ timeout: 5 });
}

const dbPath = path.join(root, "data", "presslog.db");
try {
  const db = new Database(dbPath, { readonly: true });
  const localUsers = db
    .prepare("SELECT email, name FROM users ORDER BY created_at DESC LIMIT 30")
    .all();
  console.log(`=== SQLITE users (${localUsers.length}) ===`);
  for (const u of localUsers) {
    console.log(" -", u.email, "|", u.name);
  }
  db.close();
} catch (e) {
  console.log("SQLITE error:", e.message);
}
