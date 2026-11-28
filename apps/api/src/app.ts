import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { ok } from './common/response.js';
import { env } from './config/env.js';
import { auditRoutes } from './modules/audit/audit.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { codRoutes } from './modules/cod/cod.routes.js';
import { customersRoutes } from './modules/customers/customer.routes.js';
import { hazardsRoutes, type HazardsPluginOptions } from './modules/hazards/hazard.routes.js';
import { mediaRoutes, type MediaPluginOptions } from './modules/media/media.routes.js';
import { ordersRoutes } from './modules/orders/order.routes.js';
import { routingRoutes, type RoutingPluginOptions } from './modules/routing/routing.routes.js';
import { shopsRoutes } from './modules/shops/shop.routes.js';
import {
  zaloParserRoutes,
  type ZaloParserPluginOptions,
} from './modules/zalo-parser/zalo-parser.routes.js';
import { authPlugin } from './plugins/auth.plugin.js';
import { errorHandlerPlugin } from './plugins/error-handler.plugin.js';
import { rateLimitPlugin } from './plugins/rate-limit.plugin.js';

export interface BuildAppOptions {
  logger?: boolean;
  zaloParserDeps?: ZaloParserPluginOptions['zaloParserDeps'];
  mediaDeps?: MediaPluginOptions['mediaDeps'];
  hazardDeps?: HazardsPluginOptions['hazardDeps'];
  routingDeps?: RoutingPluginOptions['routingDeps'];
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger:
      options.logger !== undefined
        ? options.logger
        : {
            level: env.LOG_LEVEL,
          },
    trustProxy: true,
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(cors, {
    origin: env.CORS_ORIGINS,
    credentials: true,
  });

  await app.register(rateLimitPlugin);
  await app.register(errorHandlerPlugin);
  await app.register(authPlugin);

  app.get('/health', async () => ok({ status: 'ok', timestamp: new Date().toISOString() }));

  await app.register(
    async (apiV1) => {
      await apiV1.register(authRoutes);
      await apiV1.register(shopsRoutes);
      await apiV1.register(zaloParserRoutes, {
        zaloParserDeps: options.zaloParserDeps,
      });
      await apiV1.register(customersRoutes);
      await apiV1.register(ordersRoutes);
      await apiV1.register(mediaRoutes, {
        mediaDeps: options.mediaDeps,
      });
      await apiV1.register(hazardsRoutes, {
        hazardDeps: options.hazardDeps,
      });
      await apiV1.register(routingRoutes, {
        routingDeps: options.routingDeps,
      });
      await apiV1.register(codRoutes);
      await apiV1.register(auditRoutes);
    },
    { prefix: '/api/v1' },
  );

  return app;
}
