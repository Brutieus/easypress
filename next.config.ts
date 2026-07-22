import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native / optional server packages
  serverExternalPackages: ["better-sqlite3", "postgres"],
};

export default nextConfig;
