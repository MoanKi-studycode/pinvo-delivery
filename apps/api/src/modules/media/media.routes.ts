import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { Role } from '@sme/shared-contracts';
import { ok } from '../../common/response.js';
import { presignedUploadBodySchema } from './media.schema.js';
import { createPresignedUpload, type MediaPresignerDeps } from './media.service.js';

export interface MediaPluginOptions {
  mediaDeps?: MediaPresignerDeps;
}

export const mediaRoutes: FastifyPluginAsync<MediaPluginOptions> = async (app, opts) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.post(
    '/media/presigned-upload',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHIPPER, Role.SHOP_OWNER)],
      schema: {
        body: presignedUploadBodySchema,
      },
    },
    async (request, reply) => {
      const result = await createPresignedUpload(request.user, request.body, opts.mediaDeps);
      return reply.status(200).send(ok(result));
    },
  );
};
