import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { copyMigrationFiles } from '../src/db/copy-migrations.js';

test('build copies only versioned JavaScript migrations and removes stale output', async () => {
  const root = await mkdtemp(join(tmpdir(), 'estoque-migrations-'));
  const source = join(root, 'source');
  const destination = join(root, 'dist', 'migrations');
  await mkdir(source, { recursive: true });
  await mkdir(destination, { recursive: true });
  await writeFile(join(source, '202611250001_create_company.js'), 'export async function up() {}\n');
  await writeFile(join(source, 'README.md'), 'Documentation only.\n');
  await writeFile(join(destination, 'stale.js'), 'Stale generated output.\n');

  try {
    const copied = await copyMigrationFiles(source, destination);
    assert.deepEqual(copied, ['202611250001_create_company.js']);
    assert.equal(
      await readFile(join(destination, '202611250001_create_company.js'), 'utf8'),
      'export async function up() {}\n',
    );
    await assert.rejects(readFile(join(destination, 'stale.js')));
    await assert.rejects(readFile(join(destination, 'README.md')));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('build rejects JavaScript migration files without a versioned name', async () => {
  const root = await mkdtemp(join(tmpdir(), 'estoque-invalid-migrations-'));
  const source = join(root, 'source');
  const destination = join(root, 'dist', 'migrations');
  await mkdir(source, { recursive: true });
  await writeFile(join(source, 'helper.js'), 'Not a migration.\n');

  try {
    await assert.rejects(
      copyMigrationFiles(source, destination),
      /Migrações JavaScript com nome inválido: helper\.js/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('build creates an empty migrations output when there are no migration files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'estoque-empty-migrations-'));
  const source = join(root, 'source');
  const destination = join(root, 'dist', 'migrations');
  await mkdir(source, { recursive: true });

  try {
    assert.deepEqual(await copyMigrationFiles(source, destination), []);
    assert.deepEqual(await readdir(destination), []);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
