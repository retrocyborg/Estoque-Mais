import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const apiDirectory = fileURLToPath(new URL('../../', import.meta.url));

export async function copyMigrationFiles(
  sourceDirectory = resolve(apiDirectory, 'migrations'),
  destinationDirectory = resolve(apiDirectory, 'dist/migrations'),
): Promise<string[]> {
  const entries = await readdir(sourceDirectory, { withFileTypes: true });
  const javascriptNames = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
    .map((entry) => entry.name);
  const invalidNames = javascriptNames.filter((name) => !/^\d+_[a-z0-9][a-z0-9_-]*\.js$/i.test(name));
  if (invalidNames.length > 0) {
    throw new Error(`Migrações JavaScript com nome inválido: ${invalidNames.sort().join(', ')}.`);
  }
  const migrationNames = javascriptNames.sort();

  await rm(destinationDirectory, { recursive: true, force: true });
  await mkdir(destinationDirectory, { recursive: true });
  await Promise.all(migrationNames.map((name) => cp(
    resolve(sourceDirectory, name),
    resolve(destinationDirectory, name),
  )));

  return migrationNames;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  try {
    const names = await copyMigrationFiles();
    process.stdout.write(`Migrações copiadas para dist: ${names.length}.\n`);
  } catch {
    process.stderr.write('Falha ao preparar os arquivos de migração para o build.\n');
    process.exitCode = 1;
  }
}
