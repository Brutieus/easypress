"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MEDIA_LIMITS } from "@/lib/media-limits";
import { formatBytes } from "@/lib/utils";
import { Button, FieldError } from "./ui";
import { ImagePlus, Upload } from "lucide-react";

async function readJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function networkErrorMessage(err: unknown, step: string): string {
  const msg = err instanceof Error ? err.message : String(err);
  // Browser CORS / network failures often surface as TypeError: Failed to fetch
  if (
    msg === "Failed to fetch" ||
    msg.includes("NetworkError") ||
    msg.includes("Load failed")
  ) {
    return (
      `${step} failed (network/CORS). ` +
      `For direct R2 uploads, add CORS on the bucket allowing PUT from this site origin. ` +
      `Trying server upload fallback when available…`
    );
  }
  return msg || `${step} failed.`;
}

export function MediaUploader({
  recipeId,
  initialUsedBytes,
  initialCount,
}: {
  recipeId: string;
  initialUsedBytes: number;
  initialCount: number;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [usedBytes, setUsedBytes] = useState(initialUsedBytes);
  const [count, setCount] = useState(initialCount);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [storageDriver, setStorageDriver] = useState<"local" | "r2">("local");
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/config")
      .then((r) => r.json())
      .then((d) => {
        if (d.storageDriver === "r2" || d.storageDriver === "local") {
          setStorageDriver(d.storageDriver);
        }
      })
      .catch(() => {});
  }, []);

  const remaining = MEDIA_LIMITS.totalPerRecipeBytes - usedBytes;
  const pct = Math.min(
    100,
    Math.round((usedBytes / MEDIA_LIMITS.totalPerRecipeBytes) * 100),
  );

  /** Always works for local; for R2 uploads via server (no browser CORS). */
  async function uploadViaServer(file: File) {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`/api/recipes/${recipeId}/media`, {
      method: "POST",
      body: form,
    });
    const data = await readJsonSafe(res);
    if (!res.ok) {
      throw new Error(
        String(data.error || `Server upload failed (${res.status})`),
      );
    }
    return data.asset as { sizeBytes: number };
  }

  async function uploadR2Direct(file: File) {
    const mimeType = file.type || "application/octet-stream";

    setStatus("Requesting upload URL…");
    const presignRes = await fetch(`/api/recipes/${recipeId}/media/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mimeType,
        fileName: file.name,
        sizeBytes: file.size,
      }),
    });
    const presign = await readJsonSafe(presignRes);
    if (!presignRes.ok) {
      throw new Error(
        String(presign.error || `Presign failed (${presignRes.status})`),
      );
    }

    const uploadUrl = String(presign.uploadUrl || "");
    const contentType = String(presign.mimeType || mimeType);
    if (!uploadUrl) {
      throw new Error("Presign response missing uploadUrl.");
    }

    setStatus("Uploading to cloud…");
    let put: Response;
    try {
      put = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": contentType,
        },
        body: file,
      });
    } catch (err) {
      // CORS / network — rethrow with context for fallback
      const e = new Error(networkErrorMessage(err, "Cloud PUT"));
      (e as Error & { causeCors?: boolean }).causeCors = true;
      throw e;
    }

    if (!put.ok) {
      const text = await put.text().catch(() => "");
      throw new Error(
        `Cloud upload rejected (${put.status}). ${text.slice(0, 200)}`,
      );
    }

    setStatus("Finalizing…");
    const completeRes = await fetch(
      `/api/recipes/${recipeId}/media/complete`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaId: presign.mediaId,
          storageKey: presign.storageKey,
          fileName: file.name,
          mimeType: contentType,
          sizeBytes: file.size,
        }),
      },
    );
    const data = await readJsonSafe(completeRes);
    if (!completeRes.ok) {
      throw new Error(
        String(data.error || `Complete failed (${completeRes.status})`),
      );
    }
    return data.asset as { sizeBytes: number };
  }

  async function uploadOne(file: File) {
    if (storageDriver !== "r2") {
      setStatus("Uploading…");
      return uploadViaServer(file);
    }

    // Prefer direct-to-R2 (better for large files). Fall back to server proxy on CORS/network.
    try {
      return await uploadR2Direct(file);
    } catch (err) {
      const cors =
        err instanceof Error &&
        ((err as Error & { causeCors?: boolean }).causeCors ||
          err.message.includes("CORS") ||
          err.message === "Failed to fetch" ||
          err.message.includes("network"));

      if (cors || (err instanceof Error && err.message.includes("Cloud PUT"))) {
        setStatus("Direct cloud upload blocked — using server fallback…");
        console.warn("[media-uploader] R2 direct PUT failed, falling back", err);
        return uploadViaServer(file);
      }
      throw err;
    }
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setStatus(null);
    setUploading(true);

    try {
      for (const file of Array.from(files)) {
        const asset = await uploadOne(file);
        setUsedBytes((u) => u + asset.sizeBytes);
        setCount((c) => c + 1);
      }
      setStatus(null);
      router.refresh();
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : "Upload failed. Check the console and R2 CORS settings.";
      setError(msg);
      setStatus(null);
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-zinc-900/50 p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Media</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Photos and short videos for the press station. Cap:{" "}
            <span className="text-zinc-200">
              {formatBytes(MEDIA_LIMITS.totalPerRecipeBytes)}
            </span>{" "}
            per recipe ({formatBytes(MEDIA_LIMITS.maxImageBytes)} / image,{" "}
            {formatBytes(MEDIA_LIMITS.maxVideoBytes)} / video, max{" "}
            {MEDIA_LIMITS.maxFilesPerRecipe} files).
            {storageDriver === "r2" ? (
              <span className="block mt-1 text-xs text-zinc-500">
                Cloud storage (R2) — direct upload with server fallback
              </span>
            ) : null}
          </p>
        </div>
        <div className="min-w-[180px] text-right text-sm text-zinc-400">
          <div className="font-medium text-zinc-200">
            {formatBytes(usedBytes)} /{" "}
            {formatBytes(MEDIA_LIMITS.totalPerRecipeBytes)}
          </div>
          <div>
            {count}/{MEDIA_LIMITS.maxFilesPerRecipe} files ·{" "}
            {formatBytes(remaining)} free
          </div>
        </div>
      </div>

      <div className="mb-4 h-2 overflow-hidden rounded-full bg-zinc-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>

      <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/15 bg-zinc-950/40 px-6 py-10 text-center transition hover:border-orange-400/40 hover:bg-zinc-950/70">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-orange-500/15 text-orange-300">
          {uploading ? (
            <Upload className="size-6 animate-pulse" />
          ) : (
            <ImagePlus className="size-6" />
          )}
        </div>
        <div>
          <p className="font-medium text-zinc-100">
            {uploading
              ? status || "Uploading…"
              : "Drop files or tap to upload"}
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            JPEG, PNG, WebP, MP4, MOV · camera capture supported on phones
          </p>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
          multiple
          capture="environment"
          disabled={uploading}
          onChange={(e) => {
            void onFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </label>

      <FieldError message={error} />

      <div className="mt-4">
        <Button
          type="button"
          variant="secondary"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
        >
          Choose files
        </Button>
      </div>
    </section>
  );
}
