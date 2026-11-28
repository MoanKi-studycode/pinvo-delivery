import { z } from 'zod';
import {
  coordSourceSchema,
  latLngSchema,
  orderStatusSchema,
  shippingPayerSchema,
} from '@sme/shared-contracts';

export const createOrderBodySchema = z.object({
  customerPhone: z.string().trim().min(8).max(20),
  customerName: z.string().trim().min(1).max(120).optional(),
  addressId: z.string().uuid().optional(),
  addressLabel: z.string().trim().min(1).max(50).optional(),
  addressText: z.string().trim().min(1).max(500),
  location: latLngSchema,
  coordSource: coordSourceSchema.default('MANUAL_PIN'),
  saveAddressMode: z.enum(['NEW', 'UPDATE_EXISTING']).optional(),
  codAmount: z.number().int().min(0).default(0),
  shippingFee: z.number().int().min(0).default(0),
  shippingPayer: shippingPayerSchema.default('RECEIVER'),
  timeWindowStart: z.string().datetime().optional(),
  timeWindowEnd: z.string().datetime().optional(),
  deliveryNote: z.string().trim().max(500).optional(),
});

export const listOrdersQuerySchema = z.object({
  status: orderStatusSchema.optional(),
  shipperId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const orderIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const updateOrderStatusBodySchema = z.object({
  status: orderStatusSchema,
  podPhotoKey: z.string().trim().min(1).max(500).optional(),
  failReason: z.string().trim().min(1).max(500).optional(),
  verifiedLocation: latLngSchema.optional(),
  updateCustomerCoord: z.boolean().default(false),
  clientTimestamp: z.string().datetime().optional(),
});

export const reassignOrderBodySchema = z.object({
  toShipperId: z.string().uuid(),
  reason: z.string().trim().max(500).optional(),
});

export const syncBatchEventSchema = z.object({
  idempotencyKey: z.string().trim().min(1).max(100),
  orderId: z.string().uuid(),
  action: z.enum(['PICKED_UP', 'DELIVERED', 'FAILED']),
  podPhotoKey: z.string().trim().min(1).max(500).optional(),
  failReason: z.string().trim().min(1).max(500).optional(),
  verifiedLocation: latLngSchema.optional(),
  updateCustomerCoord: z.boolean().default(false),
  clientTimestamp: z.string().datetime(),
});

export const syncBatchBodySchema = z.object({
  events: z.array(syncBatchEventSchema).min(1).max(100),
});

export type CreateOrderBody = z.infer<typeof createOrderBodySchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
export type UpdateOrderStatusBody = z.infer<typeof updateOrderStatusBodySchema>;
export type ReassignOrderBody = z.infer<typeof reassignOrderBodySchema>;
export type SyncBatchEvent = z.infer<typeof syncBatchEventSchema>;
export type SyncBatchBody = z.infer<typeof syncBatchBodySchema>;
