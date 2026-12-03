import * as SecureStore from 'expo-secure-store';

const configuredBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/$/, '');
const DEFAULT_API_BASE_URL = configuredBaseUrl || 'http://127.0.0.1:3001';
const SESSION_KEY = 'estoque-mais.api-session.v1';
const LOCAL_DEMO_KEY = 'estoque-mais.local-demo.v1';
const API_BASE_URL_KEY = 'estoque-mais.api-base-url.v1';
const REQUEST_TIMEOUT_MS = 8000;
let activeApiBaseUrl = DEFAULT_API_BASE_URL;

export function getApiBaseUrl(): string {
  return activeApiBaseUrl;
}

function normalizeApiBaseUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('Informe um endereço completo, como https://api.exemplo.com.');
  }
  const loopbackHost = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopbackHost))) {
    throw new Error('Use um endereço HTTPS sem caminho; HTTP é permitido apenas para localhost.');
  }
  return url.origin;
}

export async function initializeApiBaseUrl(): Promise<string> {
  const saved = await SecureStore.getItemAsync(API_BASE_URL_KEY);
  if (saved) {
    try {
      activeApiBaseUrl = normalizeApiBaseUrl(saved);
    } catch {
      await SecureStore.deleteItemAsync(API_BASE_URL_KEY);
      activeApiBaseUrl = DEFAULT_API_BASE_URL;
    }
  }
  return activeApiBaseUrl;
}

export async function saveApiBaseUrl(value: string): Promise<string> {
  const normalized = normalizeApiBaseUrl(value);
  const previous = activeApiBaseUrl;
  activeApiBaseUrl = normalized;
  try {
    await checkApiHealth();
    await SecureStore.setItemAsync(API_BASE_URL_KEY, normalized);
    return normalized;
  } catch (error) {
    activeApiBaseUrl = previous;
    throw error;
  }
}

export class ApiConnectivityError extends Error {
  readonly kind: 'network' | 'timeout';
  constructor(kind: 'network' | 'timeout', message: string) { super(message); this.name = 'ApiConnectivityError'; this.kind = kind; }
}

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
    return await fetch(`${activeApiBaseUrl}${path}`, { ...init, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) throw new ApiConnectivityError('timeout', 'A API demorou demais para responder.');
    if (error instanceof Error && error.message === 'Network request failed') {
      throw new Error('Não foi possível alcançar a API. Confira o cabo USB e o adb reverse.');
    }
    throw new Error('Não foi possível alcançar a API. Confira o serviço e o endereço configurado.');
  } finally {
    clearTimeout(timeout);
  }
}

async function authenticatedRequest(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) throw new Error('Entre com uma conta autenticada para acessar a operação.');
  return request(path, {
    ...init,
    headers: { Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}`, ...init.headers },
  });
}

async function readResult<T>(response: Response): Promise<T> {
  if (!response.ok) throw await readApiError(response);
  return response.status === 204 ? undefined as T : await response.json() as T;
}

export type Appointment = {
  id: string;
  depositorId: string;
  depositorName?: string;
  warehouseId: string;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  status: string;
};

export type CatalogOption = { id: string; name: string; code?: string; unit?: string; type?: string; areaType?: string; controlsLot?: boolean; controlsExpiry?: boolean; controlsSerial?: boolean };
export type WmsCapabilities = { canRequestExcessDisposition: boolean; canDecideExcessDisposition: boolean; canTreatDiscrepancies: boolean; canRecordDepositorDecision: boolean };
export type ExcessRequest = { id: string | number; itemId: string | number; quantity: number | string; requestReason: string; status: 'solicitada' | 'marcada_para_entrega' | 'rejeitada'; requestedBy: string | number; requestedAt: string; decidedBy: string | number | null; decisionReason: string | null; decidedAt: string | null };
export type DiscrepancyTreatment = { id: string | number; discrepancyId: string | number; eventType: 'contato_depositante' | 'aguardando_retorno' | 'decisao_depositante'; note: string | null; evidenceReference: string | null; depositorRepresentative: string | null; depositorDecision: string | null; decisionReceivedAt: string | null; recordedBy: string | number; recordedAt: string };
export type DiscrepancyRecord = { id: string | number; itemId: string | number; reasonCode: string; status: string; note: string | null; treatmentHistory: DiscrepancyTreatment[] };

export type ReceiptItem = {
  id: string;
  productId: string;
  expectedQuantity: number | string;
  receivedQuantity: number | string | null;
  unit: string;
  lot: string | null;
  expiry: string | null;
  serialNumber: string | null;
  discrepancies: string[];
  discrepancyRecords?: DiscrepancyRecord[];
  excessRequests?: ExcessRequest[];
};

export type Receipt = { id: string; status: string; appointmentId: string; depositorId: string; warehouseId: string; items: ReceiptItem[] };

export async function getWmsCapabilities(): Promise<WmsCapabilities> {
  return readResult(await authenticatedRequest('/api/v1/wms/capabilities'));
}

export async function recordDiscrepancyTreatment(receiptId: string, itemId: string, discrepancyId: string | number, input: { eventType: 'contato_depositante' | 'aguardando_retorno'; note?: string; evidenceReference?: string }): Promise<{ id: string; status: string }> {
  return readResult(await authenticatedRequest(`/api/v1/recebimentos/${receiptId}/itens/${itemId}/divergencias/${discrepancyId}/tratativas`, { method: 'POST', body: JSON.stringify(input) }));
}

export async function recordDepositorDecision(receiptId: string, itemId: string, discrepancyId: string | number, input: { representative: string; decision: string; decisionReceivedAt: string; evidenceReference: string }): Promise<{ id: string; status: string; stockChanged: false }> {
  return readResult(await authenticatedRequest(`/api/v1/recebimentos/${receiptId}/itens/${itemId}/divergencias/${discrepancyId}/decisoes-depositante`, { method: 'POST', body: JSON.stringify(input) }));
}

export async function listDepositors(): Promise<CatalogOption[]> {
  return (await readResult<{ items: CatalogOption[] }>(await authenticatedRequest('/api/v1/wms/depositantes'))).items;
}

export async function listWarehouses(depositorId: string): Promise<CatalogOption[]> {
  return (await readResult<{ items: CatalogOption[] }>(await authenticatedRequest(`/api/v1/wms/armazens?depositorId=${encodeURIComponent(depositorId)}`))).items;
}

export async function listProducts(depositorId: string): Promise<CatalogOption[]> {
  return (await readResult<{ items: CatalogOption[] }>(await authenticatedRequest(`/api/v1/wms/produtos?depositorId=${encodeURIComponent(depositorId)}`))).items;
}

export async function listAddresses(depositorId: string, warehouseId: string): Promise<CatalogOption[]> {
  const query = `depositorId=${encodeURIComponent(depositorId)}&warehouseId=${encodeURIComponent(warehouseId)}`;
  return (await readResult<{ items: CatalogOption[] }>(await authenticatedRequest(`/api/v1/wms/enderecos?${query}`))).items;
}

export async function listAppointments(): Promise<Appointment[]> {
  const response = await authenticatedRequest('/api/v1/agendamentos');
  const result = await readResult<{ items: Appointment[] }>(response);
  return result.items;
}

export async function createAppointment(input: {
  depositorId: string; warehouseId: string; startsAt: string; endsAt: string; timeZone: string;
  invoices: { reference: string }[]; proof: { reference: string; fileName?: string };
}): Promise<{ id: string; status: string }> {
  return readResult(await authenticatedRequest('/api/v1/agendamentos', { method: 'POST', body: JSON.stringify(input) }));
}

export async function startReceipt(appointmentId: string, items: { productId: string; expectedQuantity: number; unit: string; lot?: string; expiry?: string; serialNumber?: string }[]): Promise<{ id: string; status: string }> {
  return readResult(await authenticatedRequest(`/api/v1/agendamentos/${appointmentId}/recebimento`, { method: 'POST', body: JSON.stringify({ items }) }));
}

export async function getReceipt(id: string): Promise<Receipt> {
  return readResult(await authenticatedRequest(`/api/v1/recebimentos/${id}`));
}

export async function recordReceiptCount(receiptId: string, itemId: string, quantity: number, note: string | undefined, reasonCode: string | undefined, idempotencyKey: string): Promise<{ discrepancies: string[] }> {
  return readResult(await authenticatedRequest(`/api/v1/recebimentos/${receiptId}/itens/${itemId}/conferencia`, { method: 'POST', headers: { 'idempotency-key': idempotencyKey }, body: JSON.stringify({ quantity, note, reasonCode }) }));
}

export async function requestExcessDisposition(receiptId: string, itemId: string, quantity: number, reason: string): Promise<{ id: string; status: string }> {
  return readResult(await authenticatedRequest(`/api/v1/recebimentos/${receiptId}/itens/${itemId}/excessos`, { method: 'POST', body: JSON.stringify({ quantity, reason }) }));
}

export async function decideExcessDisposition(receiptId: string, requestId: string | number, decision: 'marcar_para_entrega' | 'manter_segregado', reason: string): Promise<{ id: string; status: string }> {
  return readResult(await authenticatedRequest(`/api/v1/recebimentos/${receiptId}/excessos/${requestId}/decisao`, { method: 'POST', body: JSON.stringify({ decision, reason }) }));
}

export function createIdempotencyKey(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

export async function putawayReceiptItem(receiptId: string, itemId: string, input: { addressId: string; quantity: number; condition: 'disponivel' | 'quarentena' | 'avariado' | 'vencido' | 'outro'; reason?: string }, idempotencyKey: string): Promise<{ status: string; saldoId: string; blocked: boolean }> {
  return readResult(await authenticatedRequest(`/api/v1/recebimentos/${receiptId}/itens/${itemId}/putaway`, {
    method: 'POST', headers: { 'idempotency-key': idempotencyKey }, body: JSON.stringify(input),
  }));
}

export async function completeReceipt(id: string, idempotencyKey: string): Promise<{ id: string; status: string }> {
  return readResult(await authenticatedRequest(`/api/v1/recebimentos/${id}/confirmacao`, {
    method: 'POST', headers: { 'idempotency-key': idempotencyKey }, body: JSON.stringify({}),
  }));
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
  return new Error(message);
}

export async function checkApiHealth(): Promise<void> {
  const response = await request('/health/ready', { headers: { Accept: 'application/json' } });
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

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const token = await SecureStore.getItemAsync(SESSION_KEY);
  if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
  const response = await request('/api/v1/auth/password/change', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (!response.ok) throw await readApiError(response);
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
      const response = await request('/api/v1/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw await readApiError(response);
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
