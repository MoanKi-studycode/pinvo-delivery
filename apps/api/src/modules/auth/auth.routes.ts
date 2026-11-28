import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { ok } from '../../common/response.js';
import { loginBodySchema, logoutBodySchema, refreshBodySchema } from './auth.schema.js';
import { loginWithPhonePassword, logoutSession, refreshAccessToken } from './auth.service.js';

export const authRoutes: FastifyPluginAsync = async (app) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.post(
    '/auth/login',
    {
      schema: {
        body: loginBodySchema,
      },
    },
    async (request, reply) => {
      const result = await loginWithPhonePassword(app, request.body.phone, request.body.password);
      return reply.status(200).send(ok(result));
    },
  );

  typedApp.post(
    '/auth/refresh',
    {
      schema: {
        body: refreshBodySchema,
      },
    },
    async (request, reply) => {
      const result = await refreshAccessToken(app, request.body.refreshToken);
      return reply.status(200).send(ok(result));
    },
  );

  typedApp.post(
    '/auth/logout',
    {
      preHandler: [app.authenticate],
      schema: {
        body: logoutBodySchema,
      },
    },
    async (request, reply) => {
      await logoutSession(app, request.user.id, request.body.refreshToken);
      return reply.status(200).send(ok({ ok: true }));
    },
  );
};
