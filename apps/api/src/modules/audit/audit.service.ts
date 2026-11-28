import type { Knex } from 'knex';

export interface AuditLogInput {
  shopId: string | null;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
}

/**
 * Appends an immutable record to `audit_logs` inside the caller's existing DB transaction.
 */
export async function writeAuditLog(
  trx: Knex.Transaction,
  input: AuditLogInput,
): Promise<number> {
  const [inserted] = await trx('audit_logs')
    .insert({
      shop_id: input.shopId,
      actor_id: input.actorId,
      action: input.action,
      entity_type: input.entityType,
      entity_id: input.entityId ?? null,
      old_value: input.oldValue ?? null,
      new_value: input.newValue ?? null,
    })
    .returning<{ id: number }[]>('id');

  return inserted!.id;
}
