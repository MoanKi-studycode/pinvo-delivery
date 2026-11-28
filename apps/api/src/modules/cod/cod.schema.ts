import { z } from 'zod';
import { codSettlementStatusSchema } from '@sme/shared-contracts';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const submitCodSettlementBodySchema = z.object({
  routeId: z.string().uuid().optional(),
  settlementDate: z
    .string()
    .regex(ISO_DATE_REGEX, 'settlementDate must be YYYY-MM-DD')
    .optional(),
  note: z.string().trim().max(500).optional(),
});

export const confirmCodSettlementBodySchema = z
  .object({
    note: z.string().trim().max(500).optional(),
  })
  .optional();

export const settlementIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const listCodSettlementsQuerySchema = z.object({
  status: codSettlementStatusSchema.optional(),
  shipperId: z.string().uuid().optional(),
  settlementDate: z.string().regex(ISO_DATE_REGEX).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type SubmitCodSettlementBody = z.infer<typeof submitCodSettlementBodySchema>;
export type ConfirmCodSettlementBody = z.infer<typeof confirmCodSettlementBodySchema>;
export type ListCodSettlementsQuery = z.infer<typeof listCodSettlementsQuerySchema>;
