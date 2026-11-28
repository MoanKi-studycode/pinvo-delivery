import { z } from 'zod';
import { coordSourceSchema, latLngSchema } from '@sme/shared-contracts';

export const listCustomersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const customerIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const createCustomerAddressBodySchema = z.object({
  label: z.string().trim().min(1).max(50).default('Nhà riêng'),
  addressText: z.string().trim().min(1).max(500),
  location: latLngSchema,
  coordSource: coordSourceSchema.default('MANUAL_PIN'),
  deliveryNote: z.string().trim().max(500).optional(),
  isDefault: z.boolean().default(false),
});

export type ListCustomersQuery = z.infer<typeof listCustomersQuerySchema>;
export type CreateCustomerAddressBody = z.infer<typeof createCustomerAddressBodySchema>;
