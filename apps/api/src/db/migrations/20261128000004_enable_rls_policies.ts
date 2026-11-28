import type { Knex } from 'knex';

/**
 * All tenant-scoped tables containing `shop_id`.
 * Every table here enforces Row Level Security (ENABLE + FORCE) so non-BYPASSRLS
 * `app_user` queries can only see/mutate records matching `app.current_shop_id`
 * unless `app.is_super_admin` is explicitly set to `'true'`.
 */
const RLS_TENANT_TABLES = [
  'users',
  'customers',
  'customer_addresses',
  'routes',
  'orders',
  'route_stops',
  'order_reassignments',
  'cod_settlements',
  'hazard_zones',
  'audit_logs',
] as const;

export async function up(knex: Knex): Promise<void> {
  for (const table of RLS_TENANT_TABLES) {
    await knex.raw(`
      ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;
      ALTER TABLE ${table} FORCE ROW LEVEL SECURITY;

      CREATE POLICY tenant_isolation_${table} ON ${table}
      USING (
        current_setting('app.is_super_admin', true) = 'true'
        OR shop_id = NULLIF(current_setting('app.current_shop_id', true), '')::uuid
      )
      WITH CHECK (
        current_setting('app.is_super_admin', true) = 'true'
        OR shop_id = NULLIF(current_setting('app.current_shop_id', true), '')::uuid
      );
    `);
  }
}

export async function down(knex: Knex): Promise<void> {
  for (const table of [...RLS_TENANT_TABLES].reverse()) {
    await knex.raw(`
      DROP POLICY IF EXISTS tenant_isolation_${table} ON ${table};
      ALTER TABLE ${table} NO FORCE ROW LEVEL SECURITY;
      ALTER TABLE ${table} DISABLE ROW LEVEL SECURITY;
    `);
  }
}
