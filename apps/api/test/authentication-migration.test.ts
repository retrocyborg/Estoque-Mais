import assert from 'node:assert/strict';
import test from 'node:test';

test('authentication migration creates and drops its tables in dependency order', async () => {
  const migrationModulePath = new URL('../migrations/202611260004_create_authentication.js', import.meta.url).href;
  const migration = await import(migrationModulePath);
  const created: string[] = [];
  const dropped: string[] = [];
  const statements: string[] = [];
  const fakeKnex = {
    async raw(sql: string) {
      statements.push(sql);
      const create = sql.match(/CREATE TABLE `([^`]+)`/);
      const drop = sql.match(/DROP TABLE `([^`]+)`/);
      if (create) created.push(create[1]!);
      if (drop) dropped.push(drop[1]!);
    },
  };

  await migration.up(fakeKnex as never);
  await migration.down(fakeKnex as never);

  assert.deepEqual(created, [
    'usuario', 'perfil', 'permissao', 'usuario_perfil', 'perfil_permissao',
    'usuario_depositante', 'sessao_usuario', 'auth_login_limiter', 'evento_autenticacao',
  ]);
  assert.deepEqual(dropped, [...created].reverse());
  const sql = statements.join('\n');
  assert.match(sql, /`troca_senha_obrigatoria` TINYINT\(1\) NOT NULL DEFAULT 0/);
  assert.match(sql, /CHECK \(`troca_senha_obrigatoria` IN \(0,1\)\)/);
  assert.match(sql, /UNIQUE KEY `uq_sessao_token_hash`/);
});
