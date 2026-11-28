import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { Role } from '@sme/shared-contracts';
import { ok } from '../../common/response.js';
import { createHazardBodySchema, hazardIdParamsSchema } from './hazard.schema.js';
import {
  dismissHazardZone,
  listActiveHazards,
  reportHazardZone,
  type HazardServiceDeps,
} from './hazard.service.js';

export interface HazardsPluginOptions {
  hazardDeps?: HazardServiceDeps;
}

export const hazardsRoutes: FastifyPluginAsync<HazardsPluginOptions> = async (app, opts) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.post(
    '/hazards',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHIPPER, Role.SHOP_OWNER)],
      schema: {
        body: createHazardBodySchema,
      },
    },
    async (request, reply) => {
      const hazard = await reportHazardZone(request.user, request.body, opts.hazardDeps);
      return reply.status(201).send(ok(hazard));
    },
  );

  typedApp.get(
    '/hazards/active',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHIPPER, Role.SHOP_OWNER)],
    },
    async (request, reply) => {
      const hazards = await listActiveHazards(request.user);
      return reply.status(200).send(ok(hazards));
    },
  );

  typedApp.patch(
    '/hazards/:id/dismiss',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER)],
      schema: {
        params: hazardIdParamsSchema,
      },
    },
    async (request, reply) => {
      const result = await dismissHazardZone(request.user, request.params.id);
      return reply.status(200).send(ok(result));
    },
  );
};
