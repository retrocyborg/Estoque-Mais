import assert from 'node:assert/strict';
import test from 'node:test';
import { readDatabaseConfig } from '../src/db/config.js';
import { createDatabase, initializeUtcDatabaseSession } from '../src/db/knex.js';
import { createConfiguredDatabase } from '../src/server.js';

test('configura Knex com mysql2 sem converter decimais para ponto flutuante', async () => {
  const config = readDatabaseConfig({
    DB_HOST: '127.0.0.1',
    DB_PORT: '3306',
    DB_NAME: 'estoque_mais_dev',
    DB_USER: 'estoque_mais_app',
    DB_PASSWORD: 'test-only-placeholder',
  });
  assert.ok(config);

  const database = createDatabase(config);
  try {
    const client = database.client.config as unknown as {
      client: string;
      connection: Record<string, unknown>;
      pool: { min: number; max: number; afterCreate: Function };
      migrations: { directory: string; loadExtensions: string[] };
    };
    assert.equal(client.client, 'mysql2');
    assert.equal(client.connection.decimalNumbers, false);
    assert.equal(client.connection.supportBigNumbers, true);
    assert.equal(client.connection.bigNumberStrings, true);
    assert.deepEqual({ min: client.pool.min, max: client.pool.max }, { min: 0, max: 10 });
    assert.equal(client.pool.afterCreate, initializeUtcDatabaseSession);
    assert.match(client.migrations.directory, /dist[\\/]migrations$/);
    assert.deepEqual(client.migrations.loadExtensions, ['.js']);
  } finally {
    await database.destroy();
  }
});

test('bootstrap only creates a lazy Knex client when complete DB_* settings are supplied', async () => {
  assert.equal(createConfiguredDatabase({}), undefined);

  const database = createConfiguredDatabase({
    DB_HOST: '127.0.0.1',
    DB_PORT: '3306',
    DB_NAME: 'estoque_mais_dev',
    DB_USER: 'estoque_mais_app',
    DB_PASSWORD: 'test-only-placeholder',
  });
  assert.ok(database);

  try {
    const config = database.client.config as unknown as {
      client: string;
      connection: Record<string, unknown>;
      pool: { min: number; max: number; afterCreate: Function };
    };
    assert.equal(config.client, 'mysql2');
    assert.equal(config.connection.host, '127.0.0.1');
    assert.equal(config.connection.port, 3306);
    assert.equal(config.connection.database, 'estoque_mais_dev');
    assert.equal(config.connection.user, 'estoque_mais_app');
    assert.equal(config.connection.timezone, 'Z');
    assert.equal(config.connection.decimalNumbers, false);
    assert.equal(config.connection.supportBigNumbers, true);
    assert.equal(config.connection.bigNumberStrings, true);
    assert.deepEqual({ min: config.pool.min, max: config.pool.max }, { min: 0, max: 10 });
    assert.equal(config.pool.afterCreate, initializeUtcDatabaseSession);
  } finally {
    await database.destroy();
  }
});

test('initializes each MySQL session in UTC before the pool uses it', async () => {
  const calls: string[] = [];
  const connection = {
    query(sql: string, callback: (error: Error | null) => void) {
      calls.push(sql);
      callback(null);
    },
  };

  const result = await new Promise<{ error: Error | null; connection: typeof connection }>((resolve) => {
    initializeUtcDatabaseSession(connection, (error, createdConnection) => {
      resolve({ error, connection: createdConnection as typeof connection });
    });
  });

  assert.deepEqual(calls, ["SET time_zone = '+00:00'"]);
  assert.equal(result.error, null);
  assert.equal(result.connection, connection);
});
