import path from "path";
import { z } from "zod";

const rawSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).optional(),
  AUTH_SECRET: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  DB_DRIVER: z.enum(["sqlite", "postgres"]).optional(),
  SQLITE_PATH: z.string().optional(),
  STORAGE_DRIVER: z.enum(["local", "r2"]).optional(),
  LOCAL_UPLOAD_DIR: z.string().optional(),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_PUBLIC_URL: z.string().optional(),
  APP_URL: z.string().optional(),
  NEXT_PUBLIC_STORAGE_DRIVER: z.enum(["local", "r2"]).optional(),
});

export type AppEnv = {
  nodeEnv: "development" | "test" | "production";
  authSecret: string;
  databaseUrl: string | null;
  dbDriver: "sqlite" | "postgres";
  sqlitePath: string;
  storageDriver: "local" | "r2";
  localUploadDir: string;
  r2: {
    accountId: string;
    accessKeyId: string;
    secretAccessKey: string;
    bucket: string;
    publicUrl: string | null;
  } | null;
  appUrl: string | null;
};

function resolveEnv(): AppEnv {
  const parsed = rawSchema.safeParse(process.env);
  const e = parsed.success ? parsed.data : {};

  const nodeEnv = e.NODE_ENV ?? "development";
  const databaseUrl = e.DATABASE_URL?.trim() || null;

  // Default SQLite for local DX. Production must set DB_DRIVER=postgres (+ DATABASE_URL).
  // (Avoid silently switching when DATABASE_URL is present in a mixed env.)
  const dbDriver: "sqlite" | "postgres" =
    e.DB_DRIVER ?? (databaseUrl && e.NODE_ENV === "production" ? "postgres" : "sqlite");

  // Default local. Only use R2 when STORAGE_DRIVER (or NEXT_PUBLIC_STORAGE_DRIVER) is explicitly "r2".
  // Having R2_* credentials present does NOT switch drivers by itself.
  const storageDriver: "local" | "r2" =
    e.STORAGE_DRIVER === "r2" || e.NEXT_PUBLIC_STORAGE_DRIVER === "r2"
      ? "r2"
      : "local";

  const authSecret =
    e.AUTH_SECRET ||
    (nodeEnv === "production"
      ? ""
      : "presslog-dev-secret-change-me-in-production");

  if (nodeEnv === "production" && !e.AUTH_SECRET) {
    console.warn(
      "[env] AUTH_SECRET is not set. Set it before deploying to production.",
    );
  }

  if (dbDriver === "postgres" && !databaseUrl) {
    throw new Error(
      "DB_DRIVER=postgres requires DATABASE_URL (e.g. Neon/Supabase Postgres).",
    );
  }

  let r2: AppEnv["r2"] = null;
  if (storageDriver === "r2") {
    const accountId = e.R2_ACCOUNT_ID ?? "";
    const accessKeyId = e.R2_ACCESS_KEY_ID ?? "";
    const secretAccessKey = e.R2_SECRET_ACCESS_KEY ?? "";
    const bucket = e.R2_BUCKET ?? "";
    if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
      if (nodeEnv === "production") {
        throw new Error(
          "STORAGE_DRIVER=r2 requires R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET.",
        );
      }
      console.warn(
        "[env] R2 storage selected but credentials incomplete — uploads will fail until set.",
      );
    }
    r2 = {
      accountId,
      accessKeyId,
      secretAccessKey,
      bucket,
      publicUrl: e.R2_PUBLIC_URL?.replace(/\/$/, "") || null,
    };
  }

  return {
    nodeEnv,
    authSecret,
    databaseUrl,
    dbDriver,
    sqlitePath:
      e.SQLITE_PATH || path.join(process.cwd(), "data", "presslog.db"),
    storageDriver,
    localUploadDir:
      e.LOCAL_UPLOAD_DIR || path.join(process.cwd(), "data", "uploads"),
    r2,
    appUrl: e.APP_URL?.replace(/\/$/, "") || null,
  };
}

let cached: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (!cached) cached = resolveEnv();
  return cached;
}

/** Test helper */
export function resetEnvCache() {
  cached = null;
}
