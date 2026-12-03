import type { ApiConfig } from '../config.js';
import type { DatabaseConfig } from '../db/config.js';

export function requireLocalDemoSupervisorTarget(
  apiConfig: Pick<ApiConfig, 'nodeEnv'>,
  databaseConfig: Pick<DatabaseConfig, 'host' | 'database'>,
  args: string[] = process.argv,
): void {
  if (!args.includes('--create-fictitious-demo-supervisor')) {
    throw new Error('Confirme a criação incluindo --create-fictitious-demo-supervisor.');
  }

  const loopback = ['127.0.0.1', 'localhost', '::1'].includes(databaseConfig.host);
  const developmentSchema = /(dev|demo|test|teste)/i.test(databaseConfig.database);
  if (apiConfig.nodeEnv !== 'development' || !loopback || !developmentSchema) {
    throw new Error('A conta fictícia só pode ser criada em schema local de desenvolvimento.');
  }
}
