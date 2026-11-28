import { z } from 'zod';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const autoAssignRoutesBodySchema = z.object({
  tripDate: z.string().regex(ISO_DATE_REGEX, 'tripDate must be YYYY-MM-DD'),
  orderIds: z.array(z.string().uuid()).min(1).max(200),
  shipperIds: z.array(z.string().uuid()).min(1).max(50),
});

export type AutoAssignRoutesBody = z.infer<typeof autoAssignRoutesBodySchema>;
