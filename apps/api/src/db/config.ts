export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

const DB_VARIABLES = ['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'] as const;

export function readDatabaseConfig(
  env: NodeJS.ProcessEnv = process.env,
): DatabaseConfig | undefined {
  const configured = DB_VARIABLES.some((name) => env[name] !== undefined);
  if (!configured) return undefined;

  const missing = DB_VARIABLES
    .filter((name) => env[name] === undefined || env[name] === '')
    .map((name) => name);

  if (missing.length > 0) {
    throw new Error(`Configuração do banco incompleta. Defina: ${missing.join(', ')}.`);
  }

  const host = env.DB_HOST!.trim();
  const portText = env.DB_PORT!.trim();
  const database = env.DB_NAME!.trim();
  const user = env.DB_USER!.trim();
  const password = env.DB_PASSWORD!;

  if (!host || /[\s/\\]/.test(host)) {
    throw new Error('Configuração inválida: DB_HOST deve ser um host válido.');
  }

  if (!/^[1-9]\d*$/.test(portText)) {
    throw new Error('Configuração inválida: DB_PORT deve ser um inteiro entre 1 e 65535.');
  }

  const port = Number(portText);
  if (!Number.isSafeInteger(port) || port > 65535) {
    throw new Error('Configuração inválida: DB_PORT deve ser um inteiro entre 1 e 65535.');
  }

  if (!/^[A-Za-z0-9_]{1,64}$/.test(database)) {
    throw new Error('Configuração inválida: DB_NAME deve ter até 64 letras, números ou sublinhados.');
  }

  if (!user || /[\u0000-\u001F\u007F]/.test(user)) {
    throw new Error('Configuração inválida: DB_USER não pode estar vazio nem conter controles.');
  }

  if (!password || password === '__PREENCHER_SENHA_REAL_DO_MYSQL__' || password === 'change-this-local-placeholder') {
    throw new Error('Banco não configurado: preencha DB_PASSWORD em apps/api/.env com uma credencial local válida.');
  }

  return { host, port, database, user, password };
}
