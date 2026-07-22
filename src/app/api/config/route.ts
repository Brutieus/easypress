import { NextResponse } from "next/server";
import { getStorageDriver } from "@/lib/storage";

/** Public client config (no secrets). */
export async function GET() {
  return NextResponse.json({
    storageDriver: getStorageDriver(),
  });
}
