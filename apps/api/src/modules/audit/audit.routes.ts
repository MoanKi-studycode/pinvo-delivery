import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { Role } from '@sme/shared-contracts';
import { paginated } from '../../common/response.js';
import { withTenantTx } from '../../config/db.js';

const listAuditLogsQuerySchema = z.object({
  action: z.string().trim().max(60).optional(),
  entityType: z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

interface AuditLogRow {
  id: number;
  shop_id: string | null;
  actor_id: string | null;
  actor_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  created_at: Date;
}

export const auditRoutes: FastifyPluginAsync = async (app) => {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  typedApp.get(
    '/audit-logs',
    {
      preHandler: [app.authenticate, app.requireRoles(Role.SHOP_OWNER, Role.SUPER_ADMIN)],
      schema: {
        querystring: listAuditLogsQuerySchema,
      },
    },
    async (request, reply) => {
      const { action, entityType, page, limit } = request.query;

      const { items, total } = await withTenantTx(request.user, async (trx) => {
        const base = trx('audit_logs as a').leftJoin('users as u', 'a.actor_id', 'u.id');
        if (action) base.where('a.action', action);
        if (entityType) base.where('a.entity_type', entityType);

        const countRow = await base.clone().count<{ count: number }>('a.id as count').first();
        const rows = (await base
          .clone()
          .select(
            'a.id',
            'a.shop_id',
            'a.actor_id',
            'u.full_name as actor_name',
            'a.action',
            'a.entity_type',
            'a.entity_id',
            'a.old_value',
            'a.new_value',
            'a.created_at',
          )
          .orderBy('a.created_at', 'desc')
          .limit(limit)
          .offset((page - 1) * limit)) as AuditLogRow[];

        return {
          items: rows.map((row) => ({
            id: Number(row.id),
            shopId: row.shop_id,
            actorId: row.actor_id,
            actorName: row.actor_name,
            action: row.action,
            entityType: row.entity_type,
            entityId: row.entity_id,
            oldValue: row.old_value,
            newValue: row.new_value,
            createdAt: new Date(row.created_at).toISOString(),
          })),
          total: Number(countRow?.count ?? 0),
        };
      });

      return reply.status(200).send(paginated(items, page, limit, total));
    },
  );
};
