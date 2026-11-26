import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { FastifyInstance } from 'fastify';
import type { Knex } from 'knex';
import { buildApp } from './app.js';
import { readConfig, type ApiConfig } from './config.js';
import { createDatabase } from './db/knex.js';
import { readDatabaseConfig } from './db/config.js';
import { loadLocalEnvironment } from './env.js';

type ShutdownSignal = 'SIGINT' | 'SIGTERM';
type SignalSource = Pick<NodeJS.Process, 'once' | 'removeListener'>;

export function registerShutdownHandlers(
  app: FastifyInstance,
  signals: SignalSource = process,
): { shutdown: (signal: ShutdownSignal) => Promise<void>; dispose: () => void } {
  let closing: Promise<void> | undefined;
  let onSigint: () => void = () => {};
  let onSigterm: () => void = () => {};

  const shutdown = (signal: ShutdownSignal): Promise<void> => {
    if (closing) return closing;

    app.log.info({ signal }, 'Encerrando API.');
    closing = app.close()
      .catch((error: unknown) => {
        app.log.error({ err: error, signal }, 'Falha ao encerrar a API.');
        process.exitCode = 1;
      })
      .finally(() => {
        signals.removeListener('SIGINT', onSigint);
        signals.removeListener('SIGTERM', onSigterm);
      });
    return closing;
  };

  onSigint = () => { void shutdown('SIGINT'); };
  onSigterm = () => { void shutdown('SIGTERM'); };
  signals.once('SIGINT', onSigint);
  signals.once('SIGTERM', onSigterm);

  return {
    shutdown,
    dispose: () => {
      signals.removeListener('SIGINT', onSigint);
      signals.removeListener('SIGTERM', onSigterm);
    },
  };
}

export async function startServer(
  config: ApiConfig,
  signals: SignalSource = process,
  database?: Knex,
): Promise<FastifyInstance> {
  const app = buildApp(config, database);
  try {
    const address = await app.listen({ host: config.host, port: config.port });
    app.log.info({ address }, 'API iniciada.');
    registerShutdownHandlers(app, signals);
    return app;
  } catch (error) {
    app.log.error({ err: error }, 'Não foi possível iniciar a API.');
    await app.close();
    throw error;
  }
}

export function createConfiguredDatabase(
  env: NodeJS.ProcessEnv = process.env,
): Knex | undefined {
  const databaseConfig = readDatabaseConfig(env);
  return databaseConfig ? createDatabase(databaseConfig) : undefined;
}

async function main(): Promise<void> {
  let config: ApiConfig;
  let database: Knex | undefined;
  try {
    loadLocalEnvironment();
    config = readConfig();
    database = createConfiguredDatabase();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Configuração inválida.';
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
    return;
  }

  try {
    await startServer(config, process, database);
  } catch {
    process.exitCode = 1;
  }
}

const entrypoint = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : undefined;

if (entrypoint === import.meta.url) {
  await main();
}
