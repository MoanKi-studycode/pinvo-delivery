import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { Role } from '@sme/shared-contracts';
import { ok } from '../../common/response.js';
import { autoAssignRoutesBodySchema } from './routing.schema.js';
import {
  autoAssignRoutes,
  getMyActiveRoute,
  type RoutingServiceDeps,
} from './routing.service.js';

export interface RoutingPluginOptions {
  routingDeps?: RoutingServiceDeps;
}

export const routingRoutes: FastifyPluginAsync<RoutingPluginOptions> = async (app, opts) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.post(
    '/routes/auto-assign',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER)],
      schema: {
        body: autoAssignRoutesBodySchema,
      },
    },
    async (request, reply) => {
      const result = await autoAssignRoutes(request.user, request.body, opts.routingDeps);
      return reply.status(200).send(ok(result));
    },
  );

  typedApp.get(
    '/routes/my-active',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHIPPER)],
    },
    async (request, reply) => {
      const activeRoute = await getMyActiveRoute(request.user);
      return reply.status(200).send(ok(activeRoute));
    },
  );
};
