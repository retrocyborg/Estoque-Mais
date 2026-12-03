import assert from 'node:assert/strict';
import test from 'node:test';
import { buildApp } from '../src/app.js';

const config = { host: '127.0.0.1', port: 3001, nodeEnv: 'test' as const };

test('password change validates required fields before attempting authentication', async (t) => {
  const previousDemoMode = process.env.AUTH_DEMO_MODE;
  delete process.env.AUTH_DEMO_MODE;
  t.after(() => {
    if (previousDemoMode === undefined) delete process.env.AUTH_DEMO_MODE;
    else process.env.AUTH_DEMO_MODE = previousDemoMode;
  });

  const app = buildApp(config);
  t.after(() => app.close());
  const response = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/password/change',
    payload: { currentPassword: 'temporary-password' },
  });

  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error.code, 'VALIDATION_ERROR');
});

test('password change fails closed when the authentication database is unavailable', async (t) => {
  const previousDemoMode = process.env.AUTH_DEMO_MODE;
  delete process.env.AUTH_DEMO_MODE;
  t.after(() => {
    if (previousDemoMode === undefined) delete process.env.AUTH_DEMO_MODE;
    else process.env.AUTH_DEMO_MODE = previousDemoMode;
  });

  const app = buildApp(config);
  t.after(() => app.close());
  const response = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/password/change',
    headers: { authorization: 'Bearer ' + Buffer.alloc(32, 1).toString('base64url') },
    payload: { currentPassword: 'old-password', newPassword: 'new-password-long-enough' },
  });

  assert.equal(response.statusCode, 503);
  assert.equal(response.json().error.code, 'AUTH_UNAVAILABLE');
});
