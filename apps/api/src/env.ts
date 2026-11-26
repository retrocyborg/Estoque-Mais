import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';

const apiDirectory = fileURLToPath(new URL('../', import.meta.url));

export function loadLocalEnvironment(
  envFile = resolve(apiDirectory, '.env'),
): void {
  if (existsSync(envFile)) loadEnvFile(envFile);
}
