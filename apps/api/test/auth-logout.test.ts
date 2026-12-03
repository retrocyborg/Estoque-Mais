import assert from 'node:assert/strict';
import test from 'node:test';
import type { Knex } from 'knex';
import { buildApp } from '../src/app.js';

const config = {
  host: '127.0.0.1',
  port: 3001,
  nodeEnv: 'development' as const,
};

test('logout reports that session revocation could not be confirmed', async (t) => {
  const previousSecret = process.env.AUTH_RATE_LIMIT_SECRET;
  process.env.AUTH_RATE_LIMIT_SECRET = Buffer.alloc(32, 7).toString('base64url');
  t.after(() => {
    if (previousSecret === undefined) delete process.env.AUTH_RATE_LIMIT_SECRET;
    else process.env.AUTH_RATE_LIMIT_SECRET = previousSecret;
  });

  const query = {
    select() { return this; },
    where() { return this; },
    whereNull() { return this; },
    async first() { throw new Error('private database failure'); },
  };
  const database = Object.assign(() => query, {
    async destroy() {},
  }) as unknown as Knex;
  const app = buildApp(config, database);
  t.after(() => app.close());

  const response = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/logout',
    remoteAddress: '127.0.0.1',
    headers: { authorization: `Bearer ${Buffer.alloc(32, 1).toString('base64url')}` },
  });

  assert.equal(response.statusCode, 503);
  assert.equal(response.json().error.code, 'AUTH_UNAVAILABLE');
  assert.equal(response.body.includes('private database failure'), false);
});
