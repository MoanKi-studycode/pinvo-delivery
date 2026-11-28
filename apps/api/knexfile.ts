import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Knex } from 'knex';
import { env } from './src/config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!env.DATABASE_ADMIN_URL) {
  throw new Error(
    'DATABASE_ADMIN_URL is required to run Knex migrations and seeds as database owner.',
  );
}

const config: Knex.Config = {
  client: 'pg',
  connection: env.DATABASE_ADMIN_URL,
  pool: {
    min: 1,
    max: 5,
  },
  migrations: {
    directory: path.resolve(__dirname, 'src/db/migrations'),
    tableName: 'knex_migrations',
    extension: 'ts',
    loadExtensions: ['.ts'],
  },
  seeds: {
    directory: path.resolve(__dirname, 'src/db/seeds'),
    extension: 'ts',
    loadExtensions: ['.ts'],
  },
};

export default config;
