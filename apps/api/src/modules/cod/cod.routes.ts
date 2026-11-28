import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { Role } from '@sme/shared-contracts';
import { ok, paginated } from '../../common/response.js';
import {
  confirmCodSettlementBodySchema,
  listCodSettlementsQuerySchema,
  settlementIdParamsSchema,
  submitCodSettlementBodySchema,
} from './cod.schema.js';
import {
  confirmCodSettlement,
  listCodSettlements,
  submitCodSettlement,
} from './cod.service.js';

export const codRoutes: FastifyPluginAsync = async (app) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.get(
    '/cod/settlements',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER, Role.SHIPPER)],
      schema: {
        querystring: listCodSettlementsQuerySchema,
      },
    },
    async (request, reply) => {
      const { items, total } = await listCodSettlements(request.user, request.query);
      return reply.status(200).send(paginated(items, request.query.page, request.query.limit, total));
    },
  );

  typedApp.post(
    '/cod/settlements/submit',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHIPPER)],
      schema: {
        body: submitCodSettlementBodySchema,
      },
    },
    async (request, reply) => {
      const settlement = await submitCodSettlement(request.user, request.body);
      return reply.status(201).send(ok(settlement));
    },
  );

  typedApp.post(
    '/cod/settlements/:id/confirm',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER)],
      schema: {
        params: settlementIdParamsSchema,
        body: confirmCodSettlementBodySchema,
      },
    },
    async (request, reply) => {
      const confirmed = await confirmCodSettlement(request.user, request.params.id, request.body);
      return reply.status(200).send(ok(confirmed));
    },
  );
};
