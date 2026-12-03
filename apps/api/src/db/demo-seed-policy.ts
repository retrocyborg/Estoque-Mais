import type { ApiConfig } from '../config.js';
import type { DatabaseConfig } from './config.js';

const REMOTE_DEMO_DATABASE = 'estoque_mais_demo';
const REMOTE_CONFIRMATION = 'LOAD_FICTITIOUS_DATA_INTO_ESTOQUE_MAIS_DEMO';

export function requireSafeDemoTarget(
  apiConfig: Pick<ApiConfig, 'nodeEnv'>,
  databaseConfig: Pick<DatabaseConfig, 'host' | 'database'>,
  args: string[] = process.argv,
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (!args.includes('--apply-fictitious-demo-fixture')) {
    throw new Error('Confirme a carga incluindo --apply-fictitious-demo-fixture.');
  }

  const localDevelopment = apiConfig.nodeEnv === 'development'
    && ['127.0.0.1', 'localhost', '::1'].includes(databaseConfig.host)
    && /(dev|demo|test|teste)/i.test(databaseConfig.database);
  const remoteDemo = apiConfig.nodeEnv === 'production'
    && databaseConfig.database === REMOTE_DEMO_DATABASE
    && !['127.0.0.1', 'localhost', '::1'].includes(databaseConfig.host)
    && args.includes('--allow-remote-demo-target')
    && env.DEMO_SEED_CONFIRMATION === REMOTE_CONFIRMATION
    && env.AUTH_DEMO_MODE === 'false';

  if (!localDevelopment && !remoteDemo) {
    throw new Error('Carga permitida somente em dev local ou no schema remoto estoque_mais_demo, com flags e confirmação explícitas.');
  }
}
