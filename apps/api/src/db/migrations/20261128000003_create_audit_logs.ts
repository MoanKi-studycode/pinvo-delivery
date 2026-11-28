import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    -- 11. Audit Logs (Append-Only)
    CREATE TABLE audit_logs (
      id BIGSERIAL PRIMARY KEY,
      shop_id UUID REFERENCES shops(id) ON DELETE SET NULL,
      actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
      action VARCHAR(60) NOT NULL,
      entity_type VARCHAR(40) NOT NULL,
      entity_id UUID,
      old_value JSONB,
      new_value JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX idx_audit_shop_time ON audit_logs(shop_id, created_at DESC);

    -- Chặn UPDATE/DELETE trên audit_logs ở tầng DB
    CREATE OR REPLACE FUNCTION prevent_audit_modification() RETURNS trigger AS $$
    BEGIN
      RAISE EXCEPTION 'audit_logs is append-only';
    END;
    $$ LANGUAGE plpgsql;

    CREATE TRIGGER trg_audit_append_only
    BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_audit_modification();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    DROP TRIGGER IF EXISTS trg_audit_append_only ON audit_logs;
    DROP TABLE IF EXISTS audit_logs;
    DROP FUNCTION IF EXISTS prevent_audit_modification();
  `);
}
