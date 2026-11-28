import { z } from 'zod';
import { latLngSchema, shopPlanTierSchema, shopStatusSchema } from '@sme/shared-contracts';

export const createShopBodySchema = z.object({
  name: z.string().trim().min(2).max(150),
  phone: z.string().trim().min(8).max(20),
  addressText: z.string().trim().max(500).optional(),
  depotLocation: latLngSchema.optional(),
  planTier: shopPlanTierSchema.default('BASIC'),
  ownerFullName: z.string().trim().min(2).max(120),
  ownerPhone: z.string().trim().min(8).max(20).optional(),
  ownerPassword: z.string().min(6).max(128),
});

export const updateShopBodySchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  addressText: z.string().trim().max(500).nullable().optional(),
  depotLocation: latLngSchema.nullable().optional(),
  planTier: shopPlanTierSchema.optional(),
  status: shopStatusSchema.optional(),
});

export const listShopsQuerySchema = z.object({
  status: shopStatusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const shopIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const createShipperBodySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  password: z.string().min(6).max(128),
});

export const shipperIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export type CreateShopBody = z.infer<typeof createShopBodySchema>;
export type UpdateShopBody = z.infer<typeof updateShopBodySchema>;
export type ListShopsQuery = z.infer<typeof listShopsQuerySchema>;
export type CreateShipperBody = z.infer<typeof createShipperBodySchema>;
