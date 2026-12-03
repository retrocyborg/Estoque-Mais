import assert from 'node:assert/strict';
import test from 'node:test';
import { requireLocalDemoSupervisorTarget } from '../src/auth/demo-supervisor-policy.js';

const confirmation = ['--create-fictitious-demo-supervisor'];
const localTestDatabase = { host: '127.0.0.1', database: 'estoque_mais_teste' } as const;

test('demo supervisor bootstrap requires explicit confirmation and local development mode', () => {
  assert.doesNotThrow(() => requireLocalDemoSupervisorTarget({ nodeEnv: 'development' }, localTestDatabase, confirmation));
  assert.throws(() => requireLocalDemoSupervisorTarget({ nodeEnv: 'development' }, localTestDatabase, []));
  assert.throws(() => requireLocalDemoSupervisorTarget({ nodeEnv: 'production' }, localTestDatabase, confirmation));
  assert.throws(() => requireLocalDemoSupervisorTarget({ nodeEnv: 'development' }, { host: 'db', database: 'estoque_mais_teste' }, confirmation));
  assert.throws(() => requireLocalDemoSupervisorTarget({ nodeEnv: 'development' }, { host: '127.0.0.1', database: 'estoque_mais' }, confirmation));
});
