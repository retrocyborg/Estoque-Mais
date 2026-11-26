import { readDatabaseConfig } from './config.js';
import { createDatabase } from './knex.js';
import {
  createMigrationStateReader,
  readMigrationState,
  verifyMigrationBuild,
} from './status.js';
import { loadLocalEnvironment } from '../env.js';

type MigrationCommand = 'latest' | 'rollback' | 'list' | 'check' | 'verify';

async function main(): Promise<void> {
  loadLocalEnvironment();
  const command = (process.argv[2] || 'latest') as MigrationCommand;
  if (!['latest', 'rollback', 'list', 'check', 'verify'].includes(command)) {
    throw new Error('Comando inválido. Use: latest, rollback, list, check ou verify.');
  }
  if (command === 'verify') {
    const migrations = await verifyMigrationBuild();
    process.stdout.write(`Build de migrações íntegro: ${migrations.length} arquivo(s).\n`);
    return;
  }

  const config = readDatabaseConfig();
  if (!config) {
    throw new Error('Banco não configurado. Preencha as variáveis DB_* antes de executar migrações.');
  }

  const database = createDatabase(config);
  try {
    if (command === 'latest') {
      const [batch, migrations] = await database.migrate.latest();
      process.stdout.write(`Lote ${batch}; migrações aplicadas: ${migrations.length}.\n`);
      for (const migration of migrations) process.stdout.write(`- ${migration}\n`);
      return;
    }

    if (command === 'rollback') {
      const [batch, migrations] = await database.migrate.rollback();
      process.stdout.write(`Lote revertido: ${batch}; migrações: ${migrations.length}.\n`);
      for (const migration of migrations) process.stdout.write(`- ${migration}\n`);
      return;
    }

    if (command === 'check') {
      const available = await verifyMigrationBuild();
      const state = await readMigrationState(createMigrationStateReader(database), available);
      process.stdout.write(`MySQL ${state.serverVersion}.\n`);
      process.stdout.write(`Tabela knex_migrations: ${state.migrationTableExists ? 'existe' : 'ausente'}.\n`);
      process.stdout.write(`Migrações aplicadas: ${state.applied.length}; pendentes: ${state.pending.length}; registradas sem arquivo: ${state.recordedButMissing.length}.\n`);
      for (const migration of state.pending) process.stdout.write(`- pendente: ${migration}\n`);
      for (const migration of state.recordedButMissing) process.stdout.write(`- sem arquivo: ${migration}\n`);
      return;
    }

    const [completed, pending] = await database.migrate.list();
    process.stdout.write(`Concluídas: ${completed.length}; pendentes: ${pending.length}.\n`);
    for (const migration of pending) process.stdout.write(`- pendente: ${migration}\n`);
  } finally {
    await database.destroy();
  }
}

try {
  await main();
} catch (error) {
  const rawMessage = error instanceof Error ? error.message : '';
  const knownSafeMessage = /^(Configuração |Banco não configurado|Comando inválido|Build de migrações|Diretório de migrações|Migrações JavaScript|Não foi possível carregar a migração compilada|Migração compilada inválida)/.test(rawMessage);
  const message = knownSafeMessage
    ? rawMessage
    : 'Falha ao executar migrações; detalhes da conexão foram omitidos.';
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
