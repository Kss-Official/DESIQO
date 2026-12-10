import { neon } from "files-sdk/neon";

const bucketName = process.env.NEON_BUCKET_UPLOADS || "uploads";

/**
 * Neon S3-compatible object storage adapter scoped to the configured bucket.
 * Reads AWS_ENDPOINT_URL_S3, AWS_REGION, AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY.
 */
export const uploadsStorage = neon({
  bucket: bucketName,
  defaultUrlExpiresIn: 3600,
});

export function getUploadsBucketName(): string {
  return bucketName;
}

export function sanitizeStorageKey(filename: string, startupId = "DSQ-STARTUP-0001"): string {
  const safeBase = filename
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
  const cleanStartup = startupId.replace(/[^a-zA-Z0-9_-]/g, "");
  return `${cleanStartup}/${Date.now()}-${safeBase || "asset.bin"}`;
}
