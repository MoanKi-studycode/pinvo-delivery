import { z } from 'zod';

export const mediaPurposeSchema = z.enum(['POD', 'HAZARD']);

export const presignedUploadBodySchema = z.object({
  purpose: mediaPurposeSchema,
  contentType: z.string().trim().min(1).max(100),
  sizeBytes: z.number().int().positive(),
});

export type MediaPurpose = z.infer<typeof mediaPurposeSchema>;
export type PresignedUploadBody = z.infer<typeof presignedUploadBodySchema>;
