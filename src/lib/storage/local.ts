import fs from "fs/promises";
import path from "path";
import type { ObjectStorage } from "./types";

export function createLocalStorage(rootDir: string): ObjectStorage {
  async function resolve(key: string) {
    const safe = key.replace(/\\/g, "/").replace(/^\/+/, "");
    const abs = path.join(rootDir, ...safe.split("/"));
    // Prevent path escape
    if (!abs.startsWith(path.resolve(rootDir))) {
      throw new Error("Invalid storage key");
    }
    return abs;
  }

  return {
    async put(key, body) {
      const abs = await resolve(key);
      await fs.mkdir(path.dirname(abs), { recursive: true });
      await fs.writeFile(abs, body);
    },

    async get(key) {
      try {
        const abs = await resolve(key);
        return await fs.readFile(abs);
      } catch {
        return null;
      }
    },

    async delete(key) {
      try {
        const abs = await resolve(key);
        await fs.unlink(abs);
      } catch {
        // ignore missing
      }
    },

    async deletePrefix(prefix) {
      const safe = prefix.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
      const abs = path.join(rootDir, ...safe.split("/"));
      if (!abs.startsWith(path.resolve(rootDir))) {
        throw new Error("Invalid storage prefix");
      }
      await fs.rm(abs, { recursive: true, force: true });
    },
  };
}
