import { getEnv } from "@/lib/env";

export function isSqliteDriver() {
  return getEnv().dbDriver === "sqlite";
}

export function isPostgresDriver() {
  return getEnv().dbDriver === "postgres";
}

/**
 * Dual-driver helpers.
 * MUST branch on driver explicitly — do not duck-type .get/.all/.run
 * (Postgres builders may expose unexpected methods).
 */
export async function selectOne<T>(builder: unknown): Promise<T | undefined> {
  if (isSqliteDriver()) {
    const b = builder as { get: () => T | undefined };
    return b.get();
  }
  const rows = (await builder) as T[];
  return Array.isArray(rows) ? rows[0] : undefined;
}

export async function selectMany<T>(builder: unknown): Promise<T[]> {
  if (isSqliteDriver()) {
    const b = builder as { all: () => T[] };
    return b.all();
  }
  const rows = (await builder) as T[];
  return Array.isArray(rows) ? rows : [];
}

export async function execute(builder: unknown): Promise<void> {
  if (isSqliteDriver()) {
    const b = builder as { run: () => unknown };
    b.run();
    return;
  }
  await builder;
}
