import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../src/config.js';

test('readConfig supplies local development defaults', () => {
  assert.deepEqual(readConfig({}), {
    host: '127.0.0.1',
    port: 3001,
    nodeEnv: 'development',
  });
});

test('readConfig accepts a valid explicit configuration', () => {
  assert.deepEqual(readConfig({ HOST: '0.0.0.0', PORT: '65535', NODE_ENV: 'test' }), {
    host: '0.0.0.0',
    port: 65535,
    nodeEnv: 'test',
  });
});

test('readConfig rejects invalid port, host, and environment values', () => {
  for (const env of [
    { PORT: '0' },
    { PORT: '65536' },
    { PORT: '3.5' },
    { HOST: 'bad host' },
    { NODE_ENV: 'staging' },
  ]) {
    assert.throws(() => readConfig(env));
  }
});
