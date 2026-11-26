import assert from 'node:assert/strict';
import test from 'node:test';
import type { Knex } from 'knex';
import {
  createMigrationStateReader,
  readMigrationState,
  type MigrationStateReader,
  verifyMigrationBuild,
} from '../src/db/status.js';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function reader(
  values: { version?: string; tableExists?: boolean; applied?: string[] } = {},
): MigrationStateReader {
  return {
    async serverVersion() { return values.version ?? '8.4.0'; },
    async hasMigrationTable() { return values.tableExists ?? false; },
    async appliedMigrationNames() { return values.applied ?? []; },
  };
}

test('read-only migration status reports all files pending when no ledger exists', async () => {
  const state = await readMigrationState(reader(), ['002_add_users.js', '001_create_company.js']);

  assert.deepEqual(state, {
    serverVersion: '8.4.0',
    migrationTableExists: false,
    applied: [],
    pending: ['001_create_company.js', '002_add_users.js'],
    recordedButMissing: [],
  });
});

test('read-only migration status separates pending and applied entries', async () => {
  const state = await readMigrationState(
    reader({ tableExists: true, applied: ['001_create_company.js'] }),
    ['002_add_users.js', '001_create_company.js'],
  );

  assert.deepEqual(state.applied, ['001_create_company.js']);
  assert.deepEqual(state.pending, ['002_add_users.js']);
  assert.deepEqual(state.recordedButMissing, []);
});

test('read-only migration status reports history entries missing from the build', async () => {
  const state = await readMigrationState(
    reader({ tableExists: true, applied: ['001_create_company.js', '000_old_migration.js'] }),
    ['001_create_company.js'],
  );

  assert.deepEqual(state.recordedButMissing, ['000_old_migration.js']);
});

test('migration build verification matches source and compiled files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'estoque-migration-verify-'));
  const source = join(root, 'migrations');
  const compiled = join(root, 'dist', 'migrations');
  await mkdir(source, { recursive: true });
  await mkdir(compiled, { recursive: true });
  await writeFile(join(root, 'package.json'), '{"type":"module"}\n');
  const migrationModule = 'export async function up() {}\nexport async function down() {}\n';
  await writeFile(join(source, '202611250001_create_company.js'), migrationModule);
  await writeFile(join(compiled, '202611250001_create_company.js'), migrationModule);

  try {
    assert.deepEqual(await verifyMigrationBuild(source, compiled), ['202611250001_create_company.js']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('migration build verification rejects modules without up and down exports', async () => {
  const root = await mkdtemp(join(tmpdir(), 'estoque-migration-exports-'));
  const source = join(root, 'migrations');
  const compiled = join(root, 'dist', 'migrations');
  await mkdir(source, { recursive: true });
  await mkdir(compiled, { recursive: true });
  await writeFile(join(root, 'package.json'), '{"type":"module"}\n');
  await writeFile(join(source, '202611250001_create_company.js'), 'export async function up() {}\n');
  await writeFile(join(compiled, '202611250001_create_company.js'), 'export async function up() {}\n');

  try {
    await assert.rejects(
      verifyMigrationBuild(source, compiled),
      /Migração compilada inválida 202611250001_create_company\.js: exporte as funções up e down/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('migration build verification fails when compiled output is missing a source migration', async () => {
  const root = await mkdtemp(join(tmpdir(), 'estoque-migration-mismatch-'));
  const source = join(root, 'migrations');
  const compiled = join(root, 'dist', 'migrations');
  await mkdir(source, { recursive: true });
  await mkdir(compiled, { recursive: true });
  await writeFile(join(source, '202611250001_create_company.js'), 'export async function up() {}\n');

  try {
    await assert.rejects(
      verifyMigrationBuild(source, compiled),
      /Build de migrações divergente \(ausentes em dist: 202611250001_create_company\.js\)/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('migration build verification explains when compiled migrations are absent', async () => {
  const root = await mkdtemp(join(tmpdir(), 'estoque-migration-no-build-'));
  const source = join(root, 'migrations');
  const compiled = join(root, 'dist', 'migrations');
  await mkdir(source, { recursive: true });

  try {
    await assert.rejects(
      verifyMigrationBuild(source, compiled),
      /Diretório de migrações ausente\. Execute npm run build e confira migrations\//,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('migration state reader only queries server metadata and migration history', async () => {
  const calls: string[] = [];
  const historyQuery = {
    select(column: string) {
      calls.push(`select:${column}`);
      return this;
    },
    async orderBy(column: string) {
      calls.push(`orderBy:${column}`);
      return [{ name: '001_create_company.js' }];
    },
  };
  const database = Object.assign(
    () => historyQuery,
    {
      raw(sql: string) {
        calls.push(`raw:${sql}`);
        return sql;
      },
      async select(expression: string) {
        calls.push(`select:${expression}`);
        return [{ version: '8.4.0' }];
      },
      schema: {
        async hasTable(name: string) {
          calls.push(`hasTable:${name}`);
          return true;
        },
      },
      migrate: {
        async latest() { throw new Error('must not apply migrations'); },
        async rollback() { throw new Error('must not roll back migrations'); },
        async list() { throw new Error('must not invoke the migration runner'); },
      },
    },
  ) as unknown as Knex;

  const state = await readMigrationState(createMigrationStateReader(database), [
    '001_create_company.js',
    '002_add_users.js',
  ]);

  assert.equal(state.serverVersion, '8.4.0');
  assert.deepEqual(state.applied, ['001_create_company.js']);
  assert.deepEqual(state.pending, ['002_add_users.js']);
  assert.deepEqual(calls, [
    'raw:VERSION() AS version',
    'select:VERSION() AS version',
    'hasTable:knex_migrations',
    'select:name',
    'orderBy:name',
  ]);
});
