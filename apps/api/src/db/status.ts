import { readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Knex } from 'knex';
import { migrationsDirectory, migrationsSourceDirectory } from './knex.js';

export interface MigrationStateReader {
  serverVersion(): Promise<string>;
  hasMigrationTable(): Promise<boolean>;
  appliedMigrationNames(): Promise<string[]>;
}

export interface MigrationState {
  serverVersion: string;
  migrationTableExists: boolean;
  applied: string[];
  pending: string[];
  recordedButMissing: string[];
}

export function createMigrationStateReader(database: Knex): MigrationStateReader {
  return {
    async serverVersion() {
      const rows = await database.select(database.raw('VERSION() AS version')) as Array<{
        version?: unknown;
      }>;
      const version = rows[0]?.version;
      if (typeof version !== 'string') {
        throw new Error('A consulta de versão do MySQL retornou um formato inesperado.');
      }
      return version;
    },

    hasMigrationTable() {
      // Knex implements hasTable using information_schema; this does not create metadata tables.
      return database.schema.hasTable('knex_migrations');
    },

    async appliedMigrationNames() {
      const rows = await database('knex_migrations').select('name').orderBy('name') as Array<{
        name?: unknown;
      }>;
      return rows.flatMap((row) => typeof row.name === 'string' ? [row.name] : []);
    },
  };
}

async function readMigrationFiles(directory: string): Promise<string[]> {
  const files = await readdir(directory, { withFileTypes: true });
  const javascriptNames = files
    .filter((file) => file.isFile() && file.name.endsWith('.js'))
    .map((file) => file.name);
  const invalidNames = javascriptNames.filter((name) => !/^\d+_[a-z0-9][a-z0-9_-]*\.js$/i.test(name));
  if (invalidNames.length > 0) {
    throw new Error(`Migrações JavaScript com nome inválido em ${directory}: ${invalidNames.sort().join(', ')}.`);
  }
  return javascriptNames.sort();
}

export async function verifyMigrationBuild(
  sourceDirectory = migrationsSourceDirectory,
  compiledDirectory = migrationsDirectory,
): Promise<string[]> {
  let sourceNames: string[];
  let compiledNames: string[];
  try {
    [sourceNames, compiledNames] = await Promise.all([
      readMigrationFiles(sourceDirectory),
      readMigrationFiles(compiledDirectory),
    ]);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      throw new Error('Diretório de migrações ausente. Execute npm run build e confira migrations/.');
    }
    throw error;
  }

  const sourceSet = new Set(sourceNames);
  const compiledSet = new Set(compiledNames);
  const missingFromBuild = sourceNames.filter((name) => !compiledSet.has(name));
  const unexpectedInBuild = compiledNames.filter((name) => !sourceSet.has(name));
  if (missingFromBuild.length > 0 || unexpectedInBuild.length > 0) {
    const problems = [
      ...(missingFromBuild.length ? [`ausentes em dist: ${missingFromBuild.join(', ')}`] : []),
      ...(unexpectedInBuild.length ? [`sem origem: ${unexpectedInBuild.join(', ')}`] : []),
    ];
    throw new Error(`Build de migrações divergente (${problems.join('; ')}). Execute npm run build.`);
  }

  for (const name of compiledNames) {
    let migration: { up?: unknown; down?: unknown };
    try {
      migration = await import(pathToFileURL(resolve(compiledDirectory, name)).href);
    } catch {
      throw new Error(`Não foi possível carregar a migração compilada ${name} como ESM.`);
    }
    if (typeof migration.up !== 'function' || typeof migration.down !== 'function') {
      throw new Error(`Migração compilada inválida ${name}: exporte as funções up e down.`);
    }
  }
  return compiledNames;
}

export async function readMigrationState(
  reader: MigrationStateReader,
  available: string[],
): Promise<MigrationState> {
  const serverVersion = await reader.serverVersion();
  const migrationTableExists = await reader.hasMigrationTable();
  const applied = migrationTableExists
    ? [...new Set(await reader.appliedMigrationNames())].sort()
    : [];
  const availableNames = [...new Set(available)].sort();
  const appliedSet = new Set(applied);
  const availableSet = new Set(availableNames);

  return {
    serverVersion,
    migrationTableExists,
    applied,
    pending: availableNames.filter((name) => !appliedSet.has(name)),
    recordedButMissing: applied.filter((name) => !availableSet.has(name)),
  };
}
