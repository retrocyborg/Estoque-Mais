import assert from 'node:assert/strict';
import test from 'node:test';
import { readDatabaseConfig } from '../src/db/config.js';

const validEnv = {
  DB_HOST: '127.0.0.1',
  DB_PORT: '3306',
  DB_NAME: 'estoque_mais_dev',
  DB_USER: 'estoque_mais_app',
  DB_PASSWORD: 'local-placeholder',
};

test('deixa a conexão ausente quando nenhuma variável DB_* foi definida', () => {
  assert.equal(readDatabaseConfig({}), undefined);
});

test('lê configuração MySQL sem alterar a senha', () => {
  const config = readDatabaseConfig({ ...validEnv, DB_PASSWORD: ' pass with spaces ' });

  assert.deepEqual(config, {
    host: '127.0.0.1',
    port: 3306,
    database: 'estoque_mais_dev',
    user: 'estoque_mais_app',
    password: ' pass with spaces ',
  });
});

test('rejeita configuração parcial e informa somente os nomes das variáveis ausentes', () => {
  assert.throws(
    () => readDatabaseConfig({ DB_HOST: '127.0.0.1', DB_PASSWORD: 'sensitive-test-value' }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.match(error.message, /DB_PORT, DB_NAME, DB_USER/);
      assert.doesNotMatch(error.message, /sensitive-test-value/);
      return true;
    },
  );
});

test('rejeita porta inválida ou fora do intervalo permitido', () => {
  for (const DB_PORT of ['0', '65536', '-1', '3306x']) {
    assert.throws(() => readDatabaseConfig({ ...validEnv, DB_PORT }), /DB_PORT/);
  }
});

test('rejeita identificador de banco que não seja um nome MySQL simples', () => {
  assert.throws(() => readDatabaseConfig({ ...validEnv, DB_NAME: 'estoque-mais;drop' }), /DB_NAME/);
});

test('rejeita senha vazia sem expor valores de configuração', () => {
  assert.throws(
    () => readDatabaseConfig({ ...validEnv, DB_PASSWORD: '' }),
    /DB_PASSWORD/,
  );
});
