import { defineConfig } from "drizzle-kit";
import path from "path";

const databaseUrl = process.env.DATABASE_URL;
const dialect = databaseUrl ? "postgresql" : "sqlite";

export default defineConfig({
  schema:
    dialect === "postgresql"
      ? "./src/lib/db/schema.pg.ts"
      : "./src/lib/db/schema.ts",
  out: dialect === "postgresql" ? "./drizzle/pg" : "./drizzle/sqlite",
  dialect,
  dbCredentials: databaseUrl
    ? { url: databaseUrl }
    : {
        url: process.env.SQLITE_PATH || path.join("data", "presslog.db"),
      },
});
