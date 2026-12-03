import assert from 'node:assert/strict';
import test from 'node:test';
import { requireSafeDemoTarget } from '../src/db/demo-seed-policy.js';

const baseArgs = ['--apply-fictitious-demo-fixture'];
const localDatabase = { host: '127.0.0.1', database: 'estoque_mais_dev' } as const;
const remoteDatabase = { host: 'db', database: 'estoque_mais_demo' } as const;

test('demo fixture accepts only explicitly named local development schemas by default', () => {
  assert.doesNotThrow(() => requireSafeDemoTarget({ nodeEnv: 'development' }, localDatabase, baseArgs, {}));
  assert.throws(() => requireSafeDemoTarget({ nodeEnv: 'development' }, { host: 'db', database: 'estoque_mais_dev' }, baseArgs, {}));
  assert.throws(() => requireSafeDemoTarget({ nodeEnv: 'development' }, { host: '127.0.0.1', database: 'production' }, baseArgs, {}));
  assert.throws(() => requireSafeDemoTarget({ nodeEnv: 'production' }, remoteDatabase, baseArgs, {}));
});

test('remote fixture requires production mode, exact demo schema, explicit flags, confirmation, and disabled auth demo mode', () => {
  const args = [...baseArgs, '--allow-remote-demo-target'];
  const env = { DEMO_SEED_CONFIRMATION: 'LOAD_FICTITIOUS_DATA_INTO_ESTOQUE_MAIS_DEMO', AUTH_DEMO_MODE: 'false' };
  assert.doesNotThrow(() => requireSafeDemoTarget({ nodeEnv: 'production' }, remoteDatabase, args, env));
  for (const missing of [
    { ...env, DEMO_SEED_CONFIRMATION: '' },
    { ...env, AUTH_DEMO_MODE: 'true' },
    { ...env, AUTH_DEMO_MODE: undefined },
  ]) assert.throws(() => requireSafeDemoTarget({ nodeEnv: 'production' }, remoteDatabase, args, missing));
  assert.throws(() => requireSafeDemoTarget({ nodeEnv: 'production' }, { host: 'db', database: 'estoque_mais_prod' }, args, env));
});
