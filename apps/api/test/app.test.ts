import assert from 'node:assert/strict';
import test from 'node:test';
import type { Knex } from 'knex';
import { buildApp } from '../src/app.js';

const config = {
  host: '127.0.0.1',
  port: 3001,
  nodeEnv: 'test' as const,
};

test('GET /health/live reports that the process is alive', async (t) => {
  const app = buildApp(config);
  t.after(() => app.close());
  assert.equal(app.db, null);

  const response = await app.inject({ method: 'GET', url: '/health/live' });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: 'ok' });
});

test('GET /health/ready requires both authentication and WMS schemas', async (t) => {
  const checkedTables: string[] = [];
  const database = {
    async raw() { return [{ connection_ok: 1 }]; },
    schema: { async hasTable(table: string) { checkedTables.push(table); return true; } },
    async destroy() {},
  } as unknown as Knex;
  const app = buildApp(config, database);
  t.after(() => app.close());

  const response = await app.inject({ method: 'GET', url: '/health/ready' });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: 'ok', checks: { database: 'ok', schema: 'ready' } });
  assert.ok(checkedTables.includes('usuario'));
  assert.ok(checkedTables.includes('sessao_usuario'));
  assert.ok(checkedTables.includes('saldo_estoque'));
});

test('GET /health/ready reports an incomplete authentication schema', async (t) => {
  const database = {
    async raw() { return [{ connection_ok: 1 }]; },
    schema: { async hasTable(table: string) { return table !== 'evento_autenticacao'; } },
    async destroy() {},
  } as unknown as Knex;
  const app = buildApp(config, database);
  t.after(() => app.close());

  const response = await app.inject({ method: 'GET', url: '/health/ready' });

  assert.equal(response.statusCode, 503);
  assert.deepEqual(response.json(), { status: 'unavailable', checks: { database: 'ok', schema: 'not_migrated' } });
});

test('Fastify exposes the configured database and closes its pool with the app', async () => {
  let destroyCalls = 0;
  const database = {
    async destroy() { destroyCalls += 1; },
  } as unknown as Knex;
  const app = buildApp(config, database);

  assert.equal(app.db, database);
  await app.close();
  assert.equal(destroyCalls, 1);
});

test('HTTP listener serves the health check and closes cleanly', async () => {
  const app = buildApp(config);
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const response = await fetch(`${address}/health/live`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok' });
  } finally {
    await app.close();
  }
});

test('unknown routes return the common error envelope and request id', async (t) => {
  const app = buildApp(config);
  t.after(() => app.close());

  const response = await app.inject({ method: 'GET', url: '/route-that-does-not-exist' });
  const body = response.json();

  assert.equal(response.statusCode, 404);
  assert.equal(body.error.code, 'NOT_FOUND');
  assert.match(body.error.requestId, /^[0-9a-f-]{36}$/i);
  assert.deepEqual(body.error.fieldErrors, []);
  assert.equal(typeof body.error.message, 'string');
});

test('validation failures return a safe 400 envelope', async (t) => {
  const app = buildApp(config);
  t.after(() => app.close());
  app.post('/test-validation', {
    schema: {
      body: {
        type: 'object',
        required: ['quantity'],
        properties: { quantity: { type: 'integer', minimum: 1 } },
        additionalProperties: false,
      },
    },
  }, async () => ({ accepted: true }));

  const response = await app.inject({
    method: 'POST',
    url: '/test-validation',
    payload: {},
  });
  const body = response.json();

  assert.equal(response.statusCode, 400);
  assert.equal(body.error.code, 'VALIDATION_ERROR');
  assert.match(body.error.requestId, /^[0-9a-f-]{36}$/i);
  assert.equal(body.error.message.includes('quantity'), false);
  assert.ok(body.error.fieldErrors.length > 0);
});

test('unexpected failures return a safe 500 envelope without internal details', async (t) => {
  const app = buildApp(config);
  t.after(() => app.close());
  app.get('/test-failure', async () => {
    throw new Error('private database detail');
  });

  const response = await app.inject({ method: 'GET', url: '/test-failure' });
  const body = response.json();

  assert.equal(response.statusCode, 500);
  assert.equal(body.error.code, 'INTERNAL_ERROR');
  assert.match(body.error.requestId, /^[0-9a-f-]{36}$/i);
  assert.equal(response.body.includes('private database detail'), false);
});

test('oversized JSON bodies return a safe 413 envelope', async (t) => {
  const app = buildApp(config);
  t.after(() => app.close());
  app.post('/test-large-body', async () => ({ accepted: true }));

  const response = await app.inject({
    method: 'POST',
    url: '/test-large-body',
    headers: { 'content-type': 'application/json' },
    payload: `{"value":"${'x'.repeat(1_048_576)}"}`,
  });
  const body = response.json();

  assert.equal(response.statusCode, 413);
  assert.equal(body.error.code, 'PAYLOAD_TOO_LARGE');
  assert.match(body.error.requestId, /^[0-9a-f-]{36}$/i);
  assert.equal(response.body.includes('x'.repeat(64)), false);
});
