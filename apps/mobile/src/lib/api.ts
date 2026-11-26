import * as SecureStore from 'expo-secure-store';

const configuredBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/$/, '');
export const API_BASE_URL = configuredBaseUrl || 'http://127.0.0.1:3001';
const SESSION_KEY = 'estoque-mais.api-session.v1';
const LOCAL_DEMO_KEY = 'estoque-mais.local-demo.v1';
const REQUEST_TIMEOUT_MS = 8000;

export type ApiHealthError = 'timeout' | 'invalid-response' | 'unreachable';

export type AuthIdentity = {
  userId: string;
  companyId: string;
  email: string;
  name: string;
  mustChangePassword: boolean;
};

export type AuthSession = {
  identity: AuthIdentity;
  mode: 'demonstration' | 'authenticated' | 'local-demo';
  idleExpiresAt: string;
  absoluteExpiresAt: string;
};

type LoginInput = { cnpj: string; email: string; password: string };
type LoginResponse = AuthSession & { accessToken: string; tokenType: 'Bearer' };

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${API_BASE_URL}${path}`, { ...init, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) throw new Error('A API demorou demais para responder.');
    if (error instanceof Error && error.message === 'Network request failed') {
      throw new Error('Não foi possível alcançar a API. Confira o cabo USB e o adb reverse.');
    }
    throw new Error('Não foi possível alcançar a API. Confira o serviço e o endereço configurado.');
  } finally {
    clearTimeout(timeout);
  }
}

async function readApiError(response: Response): Promise<Error> {
  let message = 'Não foi possível concluir a solicitação.';
  try {
    const body: unknown = await response.json();
    if (body && typeof body === 'object' && 'error' in body) {
      const details = body.error;
      if (details && typeof details === 'object' && 'message' in details && typeof details.message === 'string') {
        message = details.message;
      }
    }
  } catch {
    // Keep a generic message when the server response is not the API envelope.
  }
  if (response.status === 503) message = 'Autenticação indisponível. Verifique se a API está conectada ao banco.';
  return new Error(message);
}

export async function checkApiHealth(): Promise<void> {
  const response = await request('/health/live', { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`HTTP_${response.status}`);
  const body: unknown = await response.json();
  if (!body || typeof body !== 'object' || !('status' in body) || body.status !== 'ok') {
    throw new Error('INVALID_RESPONSE');
  }
}

export function getApiHealthError(error: unknown): ApiHealthError {
  if (error instanceof Error && error.message.includes('demorou demais')) return 'timeout';
  if (error instanceof Error && error.message === 'INVALID_RESPONSE') return 'invalid-response';
  return 'unreachable';
}

export async function login(input: LoginInput): Promise<AuthSession> {
  const response = await request('/api/v1/auth/login', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, cnpj: input.cnpj.replace(/\D/g, ''), deviceLabel: 'Android demonstração' }),
  });
  if (!response.ok) throw await readApiError(response);
  const result = await response.json() as LoginResponse;
  if (!result.accessToken || result.tokenType !== 'Bearer' || !result.identity?.userId) {
    throw new Error('A API respondeu em um formato inesperado.');
  }
  await SecureStore.setItemAsync(SESSION_KEY, result.accessToken);
  return { ...result, mode: result.mode ?? 'authenticated' };
}

export async function restoreSession(): Promise<AuthSession | null> {
  const localDemo = await SecureStore.getItemAsync(LOCAL_DEMO_KEY);
  if (localDemo === 'active') return createLocalDemoSession();

  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) return null;
  const response = await request('/api/v1/auth/session', {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  });
  if (response.status === 401) {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    return null;
  }
  if (!response.ok) throw await readApiError(response);
  const session = await response.json() as AuthSession;
  return { ...session, mode: session.mode ?? 'authenticated' };
}

export async function logout(): Promise<void> {
  const localDemo = await SecureStore.getItemAsync(LOCAL_DEMO_KEY);
  if (localDemo === 'active') {
    await SecureStore.deleteItemAsync(LOCAL_DEMO_KEY);
    return;
  }

  const token = await SecureStore.getItemAsync(SESSION_KEY);
  try {
    if (token) {
      await request('/api/v1/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  } finally {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  }
}

export async function enterLocalDemo(): Promise<AuthSession> {
  await SecureStore.deleteItemAsync(SESSION_KEY);
  await SecureStore.setItemAsync(LOCAL_DEMO_KEY, 'active');
  return createLocalDemoSession();
}

function createLocalDemoSession(): AuthSession {
  const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
  return {
    identity: {
      userId: 'local-demo-user',
      companyId: 'local-demo-company',
      email: 'demo@estoquemais.local',
      name: 'Operador Demonstração',
      mustChangePassword: false,
    },
    mode: 'local-demo',
    idleExpiresAt: expiresAt,
    absoluteExpiresAt: expiresAt,
  };
}
