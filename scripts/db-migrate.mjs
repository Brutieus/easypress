/**
 * Apply SQL migrations for the active driver.
 *
 * Local (SQLite): tables are auto-created by the app on first request.
 * This script still helps when using drizzle-kit generated SQL.
 *
 * Production (Postgres): requires DATABASE_URL.
 * Generate migrations: npx drizzle-kit generate
 * Apply: node scripts/db-migrate.mjs
 * Or use: npx drizzle-kit migrate (when configured)
 */
import { existsSync, readdirSync, readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.log(
    "No DATABASE_URL — SQLite mode. Schema is applied automatically on app start.",
  );
  console.log("Optional: npx drizzle-kit generate  (sqlite → drizzle/sqlite)");
  process.exit(0);
}

const postgres = (await import("postgres")).default;
const sql = postgres(databaseUrl, { max: 1 });

const dir = path.join(root, "drizzle", "pg");
if (!existsSync(dir)) {
  console.log(
    "No drizzle/pg migrations yet. Run:\n  set DATABASE_URL=... && npx drizzle-kit generate\nthen re-run this script.",
  );
  // Bootstrap from schema.pg using drizzle-kit push as fallback message
  console.log("Alternatively: npx drizzle-kit push");
  await sql.end();
  process.exit(0);
}

const files = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

await sql`CREATE TABLE IF NOT EXISTS __drizzle_migrations (
  id serial PRIMARY KEY,
  hash text NOT NULL,
  created_at bigint
)`;

for (const file of files) {
  const hash = file;
  const existing = await sql`SELECT 1 FROM __drizzle_migrations WHERE hash = ${hash}`;
  if (existing.length) {
    console.log("skip", file);
    continue;
  }
  const body = readFileSync(path.join(dir, file), "utf8");
  console.log("apply", file);
  await sql.unsafe(body);
  await sql`INSERT INTO __drizzle_migrations (hash, created_at) VALUES (${hash}, ${Date.now()})`;
}

console.log("Postgres migrations complete.");
await sql.end();
