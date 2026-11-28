import { z } from 'zod';

export const parseZaloBodySchema = z.object({
  rawText: z.string().trim().min(1).max(4000),
});

export type ParseZaloBody = z.infer<typeof parseZaloBodySchema>;
