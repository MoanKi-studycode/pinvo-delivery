import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { ErrorCode, Role } from '@sme/shared-contracts';
import { AppError } from '../../common/errors.js';
import { ok, paginated } from '../../common/response.js';
import {
  createOrderBodySchema,
  listOrdersQuerySchema,
  orderIdParamsSchema,
  reassignOrderBodySchema,
  syncBatchBodySchema,
  updateOrderStatusBodySchema,
} from './order.schema.js';
import {
  createOrder,
  getOrderById,
  listOrders,
  reassignOrder,
  syncOrderBatch,
  updateOrderStatus,
} from './order.service.js';

export const ordersRoutes: FastifyPluginAsync = async (app) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.post(
    '/orders',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER)],
      schema: {
        body: createOrderBodySchema,
      },
    },
    async (request, reply) => {
      const rawKey = request.headers['idempotency-key'];
      const idempotencyKey =
        typeof rawKey === 'string' ? rawKey.trim() : Array.isArray(rawKey) ? rawKey[0]?.trim() : '';

      if (!idempotencyKey || idempotencyKey.length > 100) {
        throw new AppError(
          400,
          ErrorCode.IDEMPOTENCY_KEY_REQUIRED,
          'Header Idempotency-Key is required (1-100 characters)',
        );
      }

      const { order, created } = await createOrder(request.user, idempotencyKey, request.body);
      return reply.status(created ? 201 : 200).send(ok(order));
    },
  );

  typedApp.get(
    '/orders',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER, Role.SHIPPER)],
      schema: {
        querystring: listOrdersQuerySchema,
      },
    },
    async (request, reply) => {
      const { items, total } = await listOrders(request.user, request.query);
      return reply.status(200).send(paginated(items, request.query.page, request.query.limit, total));
    },
  );

  typedApp.post(
    '/orders/sync-batch',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHIPPER)],
      schema: {
        body: syncBatchBodySchema,
      },
    },
    async (request, reply) => {
      const result = await syncOrderBatch(request.user, request.body.events);
      return reply.status(200).send(ok(result));
    },
  );

  typedApp.get(
    '/orders/:id',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER, Role.SHIPPER)],
      schema: {
        params: orderIdParamsSchema,
      },
    },
    async (request, reply) => {
      const order = await getOrderById(request.user, request.params.id);
      return reply.status(200).send(ok(order));
    },
  );

  typedApp.patch(
    '/orders/:id/status',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHIPPER, Role.SHOP_OWNER)],
      schema: {
        params: orderIdParamsSchema,
        body: updateOrderStatusBodySchema,
      },
    },
    async (request, reply) => {
      const result = await updateOrderStatus(request.user, request.params.id, request.body);
      return reply.status(200).send(ok(result));
    },
  );

  typedApp.post(
    '/orders/:id/reassign',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER)],
      schema: {
        params: orderIdParamsSchema,
        body: reassignOrderBodySchema,
      },
    },
    async (request, reply) => {
      const result = await reassignOrder(request.user, request.params.id, request.body);
      return reply.status(200).send(ok(result));
    },
  );
};
