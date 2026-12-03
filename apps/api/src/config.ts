export type NodeEnvironment = 'development' | 'test' | 'production';

export interface ApiConfig {
  host: string;
  port: number;
  nodeEnv: NodeEnvironment;
  trustProxy?: string[];
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const host = env.HOST?.trim() || '127.0.0.1';
  const portText = env.PORT?.trim() || '3001';
  const nodeEnvText = env.NODE_ENV?.trim() || 'development';
  const trustedProxyText = env.TRUST_PROXY?.trim();

  if (!/^[1-9]\d*$/.test(portText)) {
    throw new Error('Configuração inválida: PORT deve ser um inteiro entre 1 e 65535.');
  }

  const port = Number(portText);
  if (!Number.isSafeInteger(port) || port > 65535) {
    throw new Error('Configuração inválida: PORT deve ser um inteiro entre 1 e 65535.');
  }

  if (!host || /[\s/]/.test(host)) {
    throw new Error('Configuração inválida: HOST deve ser um endereço de host válido.');
  }

  if (!['development', 'test', 'production'].includes(nodeEnvText)) {
    throw new Error('Configuração inválida: NODE_ENV deve ser development, test ou production.');
  }

  const trustProxy = trustedProxyText?.split(',').map((entry) => entry.trim());
  if (trustProxy?.some((entry) => !entry || !/^[0-9a-fA-F:./]+$/.test(entry))) {
    throw new Error('Configuração inválida: TRUST_PROXY deve conter IPs ou CIDRs numéricos separados por vírgula.');
  }

  return {
    host,
    port,
    nodeEnv: nodeEnvText as NodeEnvironment,
    ...(trustProxy ? { trustProxy } : {}),
  };
}
