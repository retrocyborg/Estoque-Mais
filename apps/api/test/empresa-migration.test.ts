import assert from 'node:assert/strict';
import test from 'node:test';

test('empresa migration defines approved fields, active CNPJ uniqueness, UTC timestamps, and a reversible drop', async () => {
  const migrationModulePath = new URL('../migrations/202611250001_create_empresa.js', import.meta.url).href;
  const migration = await import(migrationModulePath);
  const statements: string[] = [];
  const fakeKnex = {
    async raw(sql: string) {
      statements.push(sql);
    },
  };

  await migration.up(fakeKnex as never);
  await migration.down(fakeKnex as never);

  assert.equal(statements.length, 2);
  assert.match(statements[0]!, /CREATE TABLE `empresa`/);
  assert.match(statements[0]!, /`id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT/);
  assert.match(statements[0]!, /`razao_social` VARCHAR\(255\) NOT NULL/);
  assert.match(statements[0]!, /`nome_fantasia` VARCHAR\(255\) NULL/);
  assert.match(statements[0]!, /`cnpj` CHAR\(14\).*NOT NULL/s);
  assert.match(statements[0]!, /`status` VARCHAR\(16\) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo'/);
  assert.match(statements[0]!, /CHECK \(`status` IN \('ativo', 'inativo'\)\)/);
  assert.match(statements[0]!, /CHECK \(`cnpj` REGEXP '\^\[0-9\]\{14\}\$'\)/);
  assert.match(statements[0]!, /CASE WHEN `status` = 'ativo' THEN `cnpj` ELSE NULL END/);
  assert.match(statements[0]!, /UNIQUE KEY `uq_empresa_cnpj_ativo`/);
  assert.match(statements[0]!, /DATETIME\(3\) NOT NULL DEFAULT CURRENT_TIMESTAMP\(3\)/);
  assert.match(statements[0]!, /ON UPDATE CURRENT_TIMESTAMP\(3\)/);
  assert.match(statements[0]!, /ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4/);
  assert.equal(statements[1], 'DROP TABLE `empresa`');
});
