export interface ObjectStorage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
  /** Delete all objects under prefix (e.g. recipe folder). */
  deletePrefix(prefix: string): Promise<void>;
  /** Optional signed URL for direct client access (R2). */
  getSignedUrl?(key: string, expiresInSeconds?: number): Promise<string>;
}
