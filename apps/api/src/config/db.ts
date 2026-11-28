import knex, { type Knex } from 'knex';
import pg from 'pg';
import { Role } from '@sme/shared-contracts';
import { env } from './env.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Parse PostgreSQL BIGINT / INT8 (VND currency amounts & COUNT) into exact JS safe integers.
pg.types.setTypeParser(pg.types.builtins.INT8, (value: string) => {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new RangeError(`PostgreSQL BIGINT value "${value}" exceeds JS safe integer range`);
  }
  return parsed;
});

/**
 * Runtime Knex pool connected as non-BYPASSRLS `app_user` (DATABASE_URL).
 * Business modules MUST NEVER query this pool directly; always wrap queries in `withTenantTx`.
 */
export const db: Knex = knex({
  client: 'pg',
  connection: env.DATABASE_URL,
  pool: {
    min: env.DB_POOL_MIN,
    max: env.DB_POOL_MAX,
  },
});

export interface TenantUserContext {
  id?: string;
  role: Role;
  shopId: string | null;
}

/**
 * Executes a database transaction with PostgreSQL RLS session variables strictly scoped
 * via `set_config(..., ..., true)` (equivalent to `SET LOCAL`), guaranteeing automatic
 * reset on COMMIT/ROLLBACK across pooled connections.
 */
export async function withTenantTx<T>(
  user: TenantUserContext,
  callback: (trx: Knex.Transaction) => Promise<T>,
): Promise<T> {
  const isSuperAdmin = user.role === Role.SUPER_ADMIN;

  if (!isSuperAdmin) {
    if (!user.shopId || !UUID_REGEX.test(user.shopId)) {
      throw new Error('withTenantTx requires a valid shopId UUID for non-SUPER_ADMIN users');
    }
  }

  return db.transaction(async (trx) => {
    await trx.raw("SELECT set_config('app.is_super_admin', ?, true)", [
      isSuperAdmin ? 'true' : 'false',
    ]);
    await trx.raw("SELECT set_config('app.current_shop_id', ?, true)", [
      isSuperAdmin ? '' : (user.shopId ?? ''),
    ]);

    return callback(trx);
  });
}

/**
 * System-scoped transaction ONLY for unauthenticated auth operations (e.g., login phone lookup,
 * refresh token validation) where tenant context is not yet known.
 * NEVER use in authenticated business modules.
 */
export async function withSystemTx<T>(
  callback: (trx: Knex.Transaction) => Promise<T>,
): Promise<T> {
  return db.transaction(async (trx) => {
    await trx.raw("SELECT set_config('app.is_super_admin', 'true', true)");
    await trx.raw("SELECT set_config('app.current_shop_id', '', true)");
    return callback(trx);
  });
}

export async function closeDb(): Promise<void> {
  await db.destroy();
}
