import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const apiDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const migrationsDirectory = resolve(apiDirectory, 'migrations');
const exportDirectory = resolve(apiDirectory, '../../output/database/Estoque-Mais-Esquema-MySQL');
const migrationNames = (await readdir(migrationsDirectory))
  .filter((name) => /^\d+_[a-z0-9][a-z0-9_-]*\.js$/i.test(name))
  .sort();
if (migrationNames.length === 0) throw new Error('Nenhuma migração versionada encontrada.');

const statements = [];
for (const name of migrationNames) {
  const migration = await import(pathToFileURL(resolve(migrationsDirectory, name)).href);
  if (typeof migration.up !== 'function' || typeof migration.down !== 'function') throw new Error(`Migração inválida: ${name}.`);
  const start = statements.length;
  await migration.up({ raw: async (sql) => { statements.push(String(sql).trim()); } });
  if (statements.length === start) throw new Error(`Migração sem DDL: ${name}.`);
  statements.splice(start, 0, `-- Migration: ${name}`);
}

const prelude = [
  '-- Estoque Mais: schema export generated from versioned migrations.',
  '-- DDL only; no application data or seed data is included.',
  '-- Target: MySQL 8.0.16+.',
  '-- Creates/selects the target schema; it does not drop existing objects.',
  'SET NAMES utf8mb4;',
  "SET time_zone = '+00:00';",
  'CREATE DATABASE IF NOT EXISTS `estoque_mais_dev` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;',
  'USE `estoque_mais_dev`;',
].join('\n');
const schema = `${prelude}\n\n${statements.join(';\n\n')};\n`;
const inspection = `-- Read-only inspection queries. Select estoque_mais_dev first.\nSELECT VERSION() AS mysql_version, DATABASE() AS selected_database;\n\nSELECT TABLE_NAME, ENGINE, TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME;\n\nSELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, EXTRA FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME, ORDINAL_POSITION;\n\nSELECT TABLE_NAME, CONSTRAINT_NAME, CONSTRAINT_TYPE FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() ORDER BY TABLE_NAME, CONSTRAINT_TYPE, CONSTRAINT_NAME;\n\nSELECT TABLE_NAME, CONSTRAINT_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME, CONSTRAINT_NAME, ORDINAL_POSITION;\n\nSELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;\n\nSELECT tc.TABLE_NAME, tc.CONSTRAINT_NAME, cc.CHECK_CLAUSE FROM information_schema.TABLE_CONSTRAINTS AS tc JOIN information_schema.CHECK_CONSTRAINTS AS cc ON cc.CONSTRAINT_SCHEMA = tc.CONSTRAINT_SCHEMA AND cc.CONSTRAINT_NAME = tc.CONSTRAINT_NAME WHERE tc.CONSTRAINT_SCHEMA = DATABASE() AND tc.CONSTRAINT_TYPE = 'CHECK' ORDER BY tc.TABLE_NAME, tc.CONSTRAINT_NAME;\n`;
const readme = `# Estoque Mais — export do esquema MySQL\n\nGerado em 2026-11-26 a partir das migrações versionadas. Inclui DDL e consultas somente leitura, sem dados de negócio.\n\n## Importar\n\nRequer MySQL 8.0.16 ou superior. Em uma instância de desenvolvimento identificada e autorizada:\n\n\`\`\`cmd\nmysql --user=<usuario> --password < schema.sql\n\`\`\`\n\nO script cria ou seleciona \`estoque_mais_dev\` e cria tabelas sem apagar objetos. Não inclua senha na linha de comando. Use uma base descartável ou previamente revisada.\n\n## Inspecionar\n\nSelecione \`estoque_mais_dev\` no MySQL Workbench e execute \`inspecao.sql\`. As consultas leem versão do servidor, tabelas, colunas, constraints, FKs, índices e CHECKs em \`information_schema\`.\n\n## Escopo\n\nInclui empresa, organização/armazéns, catálogo/rastreabilidade, saldo físico/ledger e autenticação interna: usuário, perfil, permissão, escopo por depositante, sessão revogável, limitadores e eventos de autenticação. Não inclui reservas, bloqueios, recebimento, pedido/expedição, inventário ou devolução. Não representa um banco MVP operacional. Nenhuma migração foi aplicada em banco conectado.\n\nO dump antigo \`bd_01.sql\` e os SQLs em \`banco-mysql-main/\` não foram incorporados.\n\n## Regerar\n\nNa raiz do repositório, execute \`node apps/api/scripts/export-schema.mjs\`. O script captura DDL das migrações sem conexão MySQL.\n`;

await mkdir(exportDirectory, { recursive: true });
const outputs = new Map([['schema.sql', schema], ['inspecao.sql', inspection], ['README.md', readme]]);
for (const [name, content] of outputs) await writeFile(resolve(exportDirectory, name), content, 'utf8');
const files = {};
for (const name of outputs.keys()) files[name] = createHash('sha256').update(await readFile(resolve(exportDirectory, name))).digest('hex');
await writeFile(resolve(exportDirectory, 'manifest.json'), `${JSON.stringify({
  generatedAt: '2026-11-26', database: 'estoque_mais_dev', mysqlMinimum: '8.0.16', migrations: migrationNames,
  ddlStatementCount: statements.filter((item) => !item.startsWith('-- Migration:')).length,
  containsBusinessData: false, files,
}, null, 2)}\n`, 'utf8');
process.stdout.write(`Schema export generated: ${migrationNames.length} migrations, ${statements.length} captured statements, ${exportDirectory}\n`);
