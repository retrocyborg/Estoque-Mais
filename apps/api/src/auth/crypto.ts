import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const MEMORY_KIB = 19_456;
const PASSES = 2;
const PARALLELISM = 1;
const SALT_BYTES = 16;
const HASH_BYTES = 32;
const BLOCKED_PASSWORDS = new Set([
  '123456789012345',
  'password12345678',
  'passwordpassword',
  'qwertyuiopasdfgh',
  'welcome123456789',
  'adminadminadmin',
  'letmeinletmein1',
  'iloveyouiloveyou',
  'estoquemais2026!',
  'estoquemaisestoquemais',
]);

export function normalizePassword(password: string): string {
  return password.normalize('NFC');
}

export function validatePassword(password: string): boolean {
  const normalized = normalizePassword(password);
  const length = Array.from(normalized).length;
  return length >= 15 && length <= 128 && Buffer.byteLength(normalized, 'utf8') <= 512;
}

export function isPasswordBlocklisted(password: string, context: readonly string[] = []): boolean {
  const normalized = normalizePassword(password).toLocaleLowerCase('en-US');
  if (BLOCKED_PASSWORDS.has(normalized)) return true;
  return context.some((value) => {
    const candidate = value.trim().normalize('NFC').toLocaleLowerCase('en-US');
    return candidate.length >= 15 && candidate === normalized;
  });
}

export async function hashPassword(password: string): Promise<string> {
  if (!validatePassword(password)) throw new Error('A senha deve ter entre 15 e 128 caracteres.');
  const salt = randomBytes(SALT_BYTES);
  const normalized = Buffer.from(normalizePassword(password), 'utf8');
  const derivedKey = await import('node:crypto').then(({ argon2: derive }) => new Promise<Buffer>((resolve, reject) => {
    derive('argon2id', {
      message: normalized,
      nonce: salt,
      memory: MEMORY_KIB,
      passes: PASSES,
      parallelism: PARALLELISM,
      tagLength: HASH_BYTES,
    }, (error, key) => error ? reject(error) : resolve(key));
  }));
  return `a2id$v=19$m=${MEMORY_KIB},t=${PASSES},p=${PARALLELISM}$${salt.toString('base64url')}$${derivedKey.toString('base64url')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (Buffer.byteLength(password, 'utf8') > 512) return false;
  const match = /^a2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9_-]{22})\$([A-Za-z0-9_-]{43})$/.exec(storedHash);
  if (!match || Number(match[1]) !== MEMORY_KIB || Number(match[2]) !== PASSES || Number(match[3]) !== PARALLELISM) {
    return false;
  }
  const salt = Buffer.from(match[4]!, 'base64url');
  const expected = Buffer.from(match[5]!, 'base64url');
  if (salt.length !== SALT_BYTES || expected.length !== HASH_BYTES) return false;
  const normalized = Buffer.from(normalizePassword(password), 'utf8');
  const actual = await import('node:crypto').then(({ argon2: derive }) => new Promise<Buffer>((resolve, reject) => {
    derive('argon2id', {
      message: normalized,
      nonce: salt,
      memory: MEMORY_KIB,
      passes: PASSES,
      parallelism: PARALLELISM,
      tagLength: HASH_BYTES,
    }, (error, key) => error ? reject(error) : resolve(key));
  }));
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function createSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): Buffer {
  return createHash('sha256').update(token, 'utf8').digest();
}

export function createFingerprint(secret: Buffer, value: string): Buffer {
  return createHmac('sha256', secret).update(value, 'utf8').digest();
}

export function parseBearerToken(header: string | undefined): string | undefined {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(header ?? '');
  return match?.[1];
}
