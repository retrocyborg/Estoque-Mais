import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import knex, { type Knex } from 'knex';
import type { DatabaseConfig } from './config.js';

interface MySqlConnectionLike {
  query(sql: string, callback: (error: Error | null) => void): void;
}

export function initializeUtcDatabaseSession(
  connection: MySqlConnectionLike,
  done: (error: Error | null, connection: MySqlConnectionLike) => void,
): void {
  connection.query("SET time_zone = '+00:00'", (error) => done(error, connection));
}

const apiDirectory = fileURLToPath(new URL('../../', import.meta.url));
export const migrationsSourceDirectory = resolve(apiDirectory, 'migrations');
export const migrationsDirectory = resolve(apiDirectory, 'dist/migrations');

export function createDatabase(config: DatabaseConfig): Knex {
  return knex({
    client: 'mysql2',
    connection: {
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.user,
      password: config.password,
      timezone: 'Z',
      decimalNumbers: false,
      supportBigNumbers: true,
      bigNumberStrings: true,
    },
    pool: { min: 0, max: 10, afterCreate: initializeUtcDatabaseSession },
    acquireConnectionTimeout: 10_000,
    migrations: {
      directory: resolve(migrationsDirectory),
      tableName: 'knex_migrations',
      loadExtensions: ['.js'],
      extension: 'js',
    },
  });
}
