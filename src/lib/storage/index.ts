import { getEnv } from "@/lib/env";
import { createLocalStorage } from "./local";
import { createR2Storage } from "./r2";
import type { ObjectStorage } from "./types";

let cached: ObjectStorage | null = null;

export function getStorage(): ObjectStorage {
  if (cached) return cached;
  const env = getEnv();
  if (env.storageDriver === "r2" && env.r2) {
    cached = createR2Storage(env.r2);
  } else {
    cached = createLocalStorage(env.localUploadDir);
  }
  return cached;
}

export function getStorageDriver(): "local" | "r2" {
  return getEnv().storageDriver;
}

export type { ObjectStorage };
