import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { Role } from '@sme/shared-contracts';
import { ok, paginated } from '../../common/response.js';
import {
  createCustomerAddressBodySchema,
  customerIdParamsSchema,
  listCustomersQuerySchema,
} from './customer.schema.js';
import {
  createCustomerAddress,
  listCustomerAddresses,
  listCustomers,
} from './customer.service.js';

export const customersRoutes: FastifyPluginAsync = async (app) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.get(
    '/customers',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER)],
      schema: {
        querystring: listCustomersQuerySchema,
      },
    },
    async (request, reply) => {
      const { items, total } = await listCustomers(request.user, request.query);
      return reply.status(200).send(paginated(items, request.query.page, request.query.limit, total));
    },
  );

  typedApp.get(
    '/customers/:id/addresses',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER)],
      schema: {
        params: customerIdParamsSchema,
      },
    },
    async (request, reply) => {
      const addresses = await listCustomerAddresses(request.user, request.params.id);
      return reply.status(200).send(ok(addresses));
    },
  );

  typedApp.post(
    '/customers/:id/addresses',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER)],
      schema: {
        params: customerIdParamsSchema,
        body: createCustomerAddressBodySchema,
      },
    },
    async (request, reply) => {
      const address = await createCustomerAddress(request.user, request.params.id, request.body);
      return reply.status(201).send(ok(address));
    },
  );
};
