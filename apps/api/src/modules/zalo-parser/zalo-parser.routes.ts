import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { Role } from '@sme/shared-contracts';
import { ok } from '../../common/response.js';
import { parseZaloBodySchema } from './zalo-parser.schema.js';
import { parseZaloMessage, type ParseZaloDependencies } from './zalo-parser.service.js';

export interface ZaloParserPluginOptions {
  zaloParserDeps?: ParseZaloDependencies;
}

export const zaloParserRoutes: FastifyPluginAsync<ZaloParserPluginOptions> = async (
  app,
  opts,
) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.post(
    '/orders/parse-zalo',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER)],
      schema: {
        body: parseZaloBodySchema,
      },
    },
    async (request, reply) => {
      const parsed = await parseZaloMessage(
        request.user,
        request.body.rawText,
        opts.zaloParserDeps,
      );
      return reply.status(200).send(ok(parsed));
    },
  );
};
