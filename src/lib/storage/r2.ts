import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  DeleteObjectsCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl as s3Sign } from "@aws-sdk/s3-request-presigner";
import type { ObjectStorage } from "./types";

export type R2Credentials = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
};

/** Shared S3 client options for Cloudflare R2. */
export function createR2S3Client(opts: R2Credentials): S3Client {
  return new S3Client({
    region: "auto",
    endpoint: `https://${opts.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: opts.accessKeyId,
      secretAccessKey: opts.secretAccessKey,
    },
    // Path-style is more reliable with R2 presigned URLs
    forcePathStyle: true,
    // AWS SDK v3 default checksums break browser PUT (headers not sent / CORS)
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

export function createR2Storage(opts: R2Credentials): ObjectStorage {
  const client = createR2S3Client(opts);
  const bucket = opts.bucket;

  return {
    async put(key, body, contentType) {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key.replace(/\\/g, "/"),
          Body: body,
          ContentType: contentType || "application/octet-stream",
        }),
      );
    },

    async get(key) {
      try {
        const res = await client.send(
          new GetObjectCommand({
            Bucket: bucket,
            Key: key.replace(/\\/g, "/"),
          }),
        );
        if (!res.Body) return null;
        const bytes = await res.Body.transformToByteArray();
        return Buffer.from(bytes);
      } catch {
        return null;
      }
    },

    async delete(key) {
      await client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: key.replace(/\\/g, "/"),
        }),
      );
    },

    async deletePrefix(prefix) {
      const p = prefix.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
      let token: string | undefined;
      do {
        const listed = await client.send(
          new ListObjectsV2Command({
            Bucket: bucket,
            Prefix: p.endsWith("/") ? p : `${p}/`,
            ContinuationToken: token,
          }),
        );
        const keys = (listed.Contents ?? [])
          .map((o) => o.Key)
          .filter((k): k is string => Boolean(k));
        if (keys.length) {
          await client.send(
            new DeleteObjectsCommand({
              Bucket: bucket,
              Delete: {
                Objects: keys.map((Key) => ({ Key })),
                Quiet: true,
              },
            }),
          );
        }
        token = listed.IsTruncated
          ? listed.NextContinuationToken
          : undefined;
      } while (token);
    },

    async getSignedUrl(key, expiresInSeconds = 3600) {
      return s3Sign(
        client,
        new GetObjectCommand({
          Bucket: bucket,
          Key: key.replace(/\\/g, "/"),
        }),
        { expiresIn: expiresInSeconds },
      );
    },
  };
}

export function createR2PresignClient(opts: R2Credentials) {
  const client = createR2S3Client(opts);

  return {
    /**
     * Presign a PUT. We sign Content-Type so the browser must send the same header.
     * Bucket CORS must allow PUT from your app origin (see .env.example).
     */
    async presignPut(key: string, contentType: string, expiresIn = 900) {
      const ct = contentType || "application/octet-stream";
      const command = new PutObjectCommand({
        Bucket: opts.bucket,
        Key: key.replace(/\\/g, "/"),
        ContentType: ct,
      });
      const uploadUrl = await s3Sign(client, command, { expiresIn });
      return { uploadUrl, contentType: ct };
    },
  };
}
