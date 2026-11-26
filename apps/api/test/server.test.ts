import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import type { AddressInfo } from 'node:net';
import { createServer as createTcpServer } from 'node:net';
import test from 'node:test';
import type { Knex } from 'knex';
import { buildApp } from '../src/app.js';
import {
  createConfiguredDatabase,
  registerShutdownHandlers,
  startServer,
} from '../src/server.js';

test('startServer binds a real HTTP port and shuts down on SIGTERM', { timeout: 3_000 }, async () => {
  const events = new EventEmitter();
  const signals = events as unknown as Pick<NodeJS.Process, 'once' | 'removeListener'>;
  let destroyCalls = 0;
  const database = {
    async destroy() { destroyCalls += 1; },
  } as unknown as Knex;
  const app = await startServer(
    { host: '127.0.0.1', port: 0, nodeEnv: 'test' },
    signals,
    database,
  );

  try {
    const address = app.server.address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${address.port}/health/live`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok' });

    const closed = new Promise<void>((resolve) => app.server.once('close', resolve));
    events.emit('SIGTERM');
    await closed;

    assert.equal(app.server.listening, false);
    assert.equal(destroyCalls, 1);
  } finally {
    await app.close();
  }
});

test('startServer closes the database pool when the listener cannot bind', async () => {
  const blocker = createTcpServer();
  await new Promise<void>((resolve) => blocker.listen(0, '127.0.0.1', resolve));
  const port = (blocker.address() as AddressInfo).port;
  let destroyCalls = 0;
  const database = {
    async destroy() { destroyCalls += 1; },
  } as unknown as Knex;
  const signals = new EventEmitter() as unknown as Pick<NodeJS.Process, 'once' | 'removeListener'>;

  try {
    await assert.rejects(
      startServer({ host: '127.0.0.1', port, nodeEnv: 'test' }, signals, database),
    );
    assert.equal(destroyCalls, 1);
  } finally {
    await new Promise<void>((resolve, reject) => blocker.close((error) => error ? reject(error) : resolve()));
  }
});

test('Fastify starts and closes with a real Knex client without querying MySQL', async () => {
  const events = new EventEmitter();
  const signals = events as unknown as Pick<NodeJS.Process, 'once' | 'removeListener'>;
  const database = createConfiguredDatabase({
    DB_HOST: '127.0.0.1',
    DB_PORT: '1',
    DB_NAME: 'estoque_mais_dev',
    DB_USER: 'estoque_mais_app',
    DB_PASSWORD: 'test-only-placeholder',
  });
  assert.ok(database);
  assert.ok(database.client.pool);

  const app = await startServer(
    { host: '127.0.0.1', port: 0, nodeEnv: 'test' },
    signals,
    database,
  );
  assert.equal(app.db, database);

  const closed = new Promise<void>((resolve) => app.server.once('close', resolve));
  events.emit('SIGTERM');
  await closed;
  await app.close();
  assert.equal(database.client.pool, undefined);
});

test('executable bootstrap rejects invalid configuration before listening', () => {
  const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: '0' },
    encoding: 'utf8',
    timeout: 10_000,
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /PORT deve ser um inteiro/);
  assert.equal(result.stdout, '');
});

test('SIGTERM and SIGINT close the listener only once', async () => {
  const app = buildApp({ host: '127.0.0.1', port: 3001, nodeEnv: 'test' });
  const events = new EventEmitter();
  const signals = events as unknown as Pick<NodeJS.Process, 'once' | 'removeListener'>;

  try {
    await app.listen({ host: '127.0.0.1', port: 0 });
    const lifecycle = registerShutdownHandlers(app, signals);

    events.emit('SIGTERM');
    events.emit('SIGINT');
    await lifecycle.shutdown('SIGTERM');

    assert.equal(app.server.listening, false);
    assert.equal(events.listenerCount('SIGINT'), 0);
    assert.equal(events.listenerCount('SIGTERM'), 0);
    lifecycle.dispose();
  } finally {
    await app.close();
  }
});
