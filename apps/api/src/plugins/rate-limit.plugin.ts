import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ErrorCode } from '@sme/shared-contracts';
import { fail } from '../common/response.js';
import { env } from '../config/env.js';
import { redis } from '../config/redis.js';

const rateLimitPluginImpl: FastifyPluginAsync = async (app: FastifyInstance) => {
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_MAX,
    timeWindow: env.RATE_LIMIT_WINDOW_MS,
    redis: env.NODE_ENV === 'test' ? undefined : redis,
    nameSpace: 'sme_rl:',
    errorResponseBuilder: () =>
      fail(ErrorCode.RATE_LIMIT_EXCEEDED, 'Too many requests, please try again later'),
  });
};

(rateLimitPluginImpl as unknown as Record<symbol, unknown>)[Symbol.for('skip-override')] = true;

export const rateLimitPlugin = rateLimitPluginImpl;
