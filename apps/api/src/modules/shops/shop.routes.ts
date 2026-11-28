import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { Role } from '@sme/shared-contracts';
import { ok, paginated } from '../../common/response.js';
import {
  createShipperBodySchema,
  createShopBodySchema,
  listShopsQuerySchema,
  shipperIdParamsSchema,
  shopIdParamsSchema,
  updateShopBodySchema,
} from './shop.schema.js';
import {
  createShopShipper,
  createShopWithOwner,
  getShopById,
  listShopShippers,
  listShops,
  revokeShopShipper,
  updateShop,
} from './shop.service.js';

export const shopsRoutes: FastifyPluginAsync = async (app) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // --- SHOP_OWNER Shipper Management ---
  typedApp.get(
    '/shops/shippers',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER)],
    },
    async (request, reply) => {
      const shippers = await listShopShippers(request.user);
      return reply.status(200).send(ok(shippers));
    },
  );

  typedApp.post(
    '/shops/shippers',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER)],
      schema: {
        body: createShipperBodySchema,
      },
    },
    async (request, reply) => {
      const shipper = await createShopShipper(request.user, request.body);
      return reply.status(201).send(ok(shipper));
    },
  );

  typedApp.post(
    '/shops/shippers/:id/revoke',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER)],
      schema: {
        params: shipperIdParamsSchema,
      },
    },
    async (request, reply) => {
      const result = await revokeShopShipper(request.user, request.params.id);
      return reply.status(200).send(ok(result));
    },
  );

  // --- SUPER_ADMIN Shop CRUD ---
  typedApp.get(
    '/shops',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SUPER_ADMIN)],
      schema: {
        querystring: listShopsQuerySchema,
      },
    },
    async (request, reply) => {
      const { items, total } = await listShops(request.user, request.query);
      return reply.status(200).send(paginated(items, request.query.page, request.query.limit, total));
    },
  );

  typedApp.post(
    '/shops',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SUPER_ADMIN)],
      schema: {
        body: createShopBodySchema,
      },
    },
    async (request, reply) => {
      const created = await createShopWithOwner(request.user, request.body);
      return reply.status(201).send(ok(created));
    },
  );

  typedApp.get(
    '/shops/:id',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SUPER_ADMIN)],
      schema: {
        params: shopIdParamsSchema,
      },
    },
    async (request, reply) => {
      const shop = await getShopById(request.user, request.params.id);
      return reply.status(200).send(ok(shop));
    },
  );

  typedApp.patch(
    '/shops/:id',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SUPER_ADMIN)],
      schema: {
        params: shopIdParamsSchema,
        body: updateShopBodySchema,
      },
    },
    async (request, reply) => {
      const updated = await updateShop(request.user, request.params.id, request.body);
      return reply.status(200).send(ok(updated));
    },
  );
};
