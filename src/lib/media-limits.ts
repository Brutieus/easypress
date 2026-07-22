/** Per-recipe media caps — couple photos + short video, not a film archive. */
export const MEDIA_LIMITS = {
  /** Total media size allowed per recipe */
  totalPerRecipeBytes: 250 * 1024 * 1024, // 250 MB
  maxImageBytes: 10 * 1024 * 1024, // 10 MB
  maxVideoBytes: 200 * 1024 * 1024, // 200 MB
  maxFilesPerRecipe: 10,
  allowedImageTypes: ["image/jpeg", "image/png", "image/webp"] as const,
  allowedVideoTypes: ["video/mp4", "video/quicktime", "video/webm"] as const,
} as const;

export type MediaKind = "image" | "video";

export function detectMediaKind(mimeType: string): MediaKind | null {
  if ((MEDIA_LIMITS.allowedImageTypes as readonly string[]).includes(mimeType)) {
    return "image";
  }
  if ((MEDIA_LIMITS.allowedVideoTypes as readonly string[]).includes(mimeType)) {
    return "video";
  }
  return null;
}

export function maxBytesForKind(kind: MediaKind): number {
  return kind === "image" ? MEDIA_LIMITS.maxImageBytes : MEDIA_LIMITS.maxVideoBytes;
}
