import crypto from 'node:crypto';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ErrorCode } from '@sme/shared-contracts';
import { AppError } from '../../common/errors.js';
import type { TenantUserContext } from '../../config/db.js';
import { env } from '../../config/env.js';
import type { PresignedUploadBody } from './media.schema.js';

const ALLOWED_MEDIA_MIME_TYPES: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
};

export interface PresignedUploadResult {
  uploadUrl: string;
  objectKey: string;
  expiresInSeconds: number;
}

export interface MediaPresignerDeps {
  generateUploadUrl?: (params: {
    bucket: string;
    key: string;
    contentType: string;
    sizeBytes: number;
    expiresInSeconds: number;
  }) => Promise<string>;
}

let cachedS3Client: S3Client | null = null;

function getS3Client(): S3Client {
  if (!cachedS3Client) {
    cachedS3Client = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID ?? 'dev_s3_access_key',
        secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? 'dev_s3_secret_key',
      },
    });
  }
  return cachedS3Client;
}

async function defaultGenerateUploadUrl(params: {
  bucket: string;
  key: string;
  contentType: string;
  sizeBytes: number;
  expiresInSeconds: number;
}): Promise<string> {
  const client = getS3Client();
  const command = new PutObjectCommand({
    Bucket: params.bucket,
    Key: params.key,
    ContentType: params.contentType,
    ContentLength: params.sizeBytes,
  });

  return getSignedUrl(client, command, { expiresIn: params.expiresInSeconds });
}

export async function createPresignedUpload(
  user: TenantUserContext,
  input: PresignedUploadBody,
  deps: MediaPresignerDeps = {},
): Promise<PresignedUploadResult> {
  const normalizedMime = input.contentType.toLowerCase();
  const ext = ALLOWED_MEDIA_MIME_TYPES[normalizedMime];
  if (!ext) {
    throw new AppError(
      400,
      ErrorCode.INVALID_MEDIA_TYPE,
      'Only image/webp and image/jpeg uploads are allowed',
    );
  }

  if (input.sizeBytes > env.S3_MAX_UPLOAD_BYTES) {
    throw new AppError(
      400,
      ErrorCode.MEDIA_TOO_LARGE,
      `File size exceeds maximum limit of ${env.S3_MAX_UPLOAD_BYTES} bytes`,
    );
  }

  if (!user.shopId) {
    throw new AppError(403, ErrorCode.FORBIDDEN, 'Tenant shop context is required for media upload');
  }

  const folder = input.purpose === 'POD' ? 'pod' : 'hazard';
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const objectKey = `${folder}/${user.shopId}/${datePart}/${crypto.randomUUID()}.${ext}`;
  const expiresInSeconds = env.S3_PRESIGNED_EXPIRES_IN;

  const generateUrl = deps.generateUploadUrl ?? defaultGenerateUploadUrl;
  const uploadUrl = await generateUrl({
    bucket: env.S3_BUCKET,
    key: objectKey,
    contentType: normalizedMime,
    sizeBytes: input.sizeBytes,
    expiresInSeconds,
  });

  return {
    uploadUrl,
    objectKey,
    expiresInSeconds,
  };
}
