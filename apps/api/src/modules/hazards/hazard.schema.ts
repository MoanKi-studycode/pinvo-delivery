import { z } from 'zod';
import { hazardTypeSchema, latLngSchema } from '@sme/shared-contracts';
import { env } from '../../config/env.js';

export const createHazardBodySchema = z.object({
  hazardType: hazardTypeSchema,
  location: latLngSchema,
  radiusMeters: z.number().int().min(10).max(500).default(env.HAZARD_DEFAULT_RADIUS_METERS),
  ttlMinutes: z.number().int().min(15).max(720).default(env.HAZARD_DEFAULT_TTL_MINUTES),
  photoKey: z.string().trim().min(1).max(500).optional(),
});

export const hazardIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export type CreateHazardBody = z.infer<typeof createHazardBodySchema>;
