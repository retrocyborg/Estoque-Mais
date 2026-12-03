import type { FastifyInstance, FastifyReply, FastifyRequest, preHandlerHookHandler } from 'fastify';
import type { ApiConfig } from '../config.js';
import type { AuthIdentity } from './service.js';
import { AuthService, AuthServiceError } from './service.js';
import { createSessionToken, parseBearerToken } from './crypto.js';

declare module 'fastify' {
  interface FastifyRequest {
    authIdentity: AuthIdentity | null;
  }

  interface FastifyInstance {
    authenticationRequired: preHandlerHookHandler;
  }
}

function parseRateLimitSecret(value: string | undefined): Buffer | undefined {
  if (!value || !/^[A-Za-z0-9_-]{43}$/.test(value)) return undefined;
  const key = Buffer.from(value, 'base64url');
  return key.length === 32 ? key : undefined;
}

function isAllowedTransport(request: FastifyRequest, config: ApiConfig): boolean {
  if (request.protocol === 'https') return true;
  if (config.nodeEnv !== 'development') return false;
  const address = request.raw.socket.remoteAddress ?? '';
  return address === '127.0.0.1' || address === '::1' || address.startsWith('::ffff:127.');
}

function sendAuthError(
  reply: FastifyReply,
  requestId: string,
  statusCode: number,
  code: string,
  message: string,
) {
  return reply.status(statusCode).send({ error: { code, message, requestId, fieldErrors: [] } });
}

function sendServiceError(reply: FastifyReply, request: FastifyRequest, error: unknown) {
  if (error instanceof AuthServiceError) {
    if (error.statusCode === 429) reply.header('retry-after', '30');
    const code = error.statusCode === 401
      ? 'UNAUTHENTICATED'
      : error.statusCode === 403
        ? 'FORBIDDEN'
        : error.statusCode === 404
          ? 'NOT_FOUND'
        : error.statusCode === 409
          ? 'CONFLICT'
          : error.statusCode === 429
        ? 'RATE_LIMITED'
        : error.statusCode === 503
          ? 'AUTH_UNAVAILABLE'
          : 'VALIDATION_ERROR';
    return sendAuthError(reply, request.id, error.statusCode, code, error.message);
  }
  request.log.error({ requestId: request.id }, 'Falha interna no serviço de autenticação.');
  return sendAuthError(reply, request.id, 500, 'INTERNAL_ERROR', 'Ocorreu um erro interno.');
}

export function registerAuthRoutes(app: FastifyInstance, config: ApiConfig): void {
  app.decorateRequest('authIdentity', null);
  const rateLimitSecret = parseRateLimitSecret(process.env.AUTH_RATE_LIMIT_SECRET);
  const service = app.db && rateLimitSecret ? new AuthService(app.db, rateLimitSecret) : undefined;
  const authUnavailable = !service || !rateLimitSecret;
  const demoMode = process.env.AUTH_DEMO_MODE === 'true'
    && config.nodeEnv === 'development'
    && ['127.0.0.1', '::1', 'localhost'].includes(config.host);
  const demoSessions = new Map<string, { identity: AuthIdentity; idleExpiresAt: Date; absoluteExpiresAt: Date }>();

  const authenticate: preHandlerHookHandler = async (request, reply) => {
    if (demoMode) {
      const token = parseBearerToken(request.headers.authorization);
      const session = token ? demoSessions.get(token) : undefined;
      const now = new Date();
      if (!token || !session || session.idleExpiresAt <= now || session.absoluteExpiresAt <= now) {
        if (token) demoSessions.delete(token);
        sendAuthError(reply, request.id, 401, 'UNAUTHENTICATED', 'Autenticação necessária.');
        return;
      }
      session.idleExpiresAt = new Date(Math.min(now.getTime() + 30 * 60_000, session.absoluteExpiresAt.getTime()));
      request.authIdentity = { ...session.identity, idleExpiresAt: session.idleExpiresAt, absoluteExpiresAt: session.absoluteExpiresAt };
      return;
    }
    if (!service || !rateLimitSecret) {
      sendAuthError(reply, request.id, 503, 'AUTH_UNAVAILABLE', 'Autenticação indisponível.');
      return;
    }
    if (!isAllowedTransport(request, config)) {
      sendAuthError(reply, request.id, 503, 'AUTH_UNAVAILABLE', 'Autenticação exige conexão segura.');
      return;
    }
    const token = parseBearerToken(request.headers.authorization);
    if (!token) {
      sendAuthError(reply, request.id, 401, 'UNAUTHENTICATED', 'Autenticação necessária.');
      return;
    }
    try {
      const identity = await service.authenticate(token);
      if (!identity) {
        sendAuthError(reply, request.id, 401, 'UNAUTHENTICATED', 'Autenticação necessária.');
        return;
      }
      request.authIdentity = identity;
    } catch {
      request.log.error({ requestId: request.id }, 'Falha ao validar sessão de autenticação.');
      sendAuthError(reply, request.id, 503, 'AUTH_UNAVAILABLE', 'Autenticação indisponível.');
    }
  };
  app.decorate('authenticationRequired', authenticate);

  app.post('/api/v1/auth/login', {
    schema: {
      response: {
        200: {
          type: 'object',
          required: ['accessToken', 'tokenType', 'idleExpiresAt', 'absoluteExpiresAt', 'identity'],
          properties: {
            accessToken: { type: 'string' }, tokenType: { const: 'Bearer' },
            mode: { type: 'string', enum: ['demonstration', 'authenticated'] },
            idleExpiresAt: { type: 'string' }, absoluteExpiresAt: { type: 'string' },
            identity: {
              type: 'object',
              required: ['userId', 'companyId', 'email', 'name', 'mustChangePassword', 'sessionId'],
              properties: {
                userId: { type: 'string' }, companyId: { type: 'string' }, email: { type: 'string' },
                name: { type: 'string' }, mustChangePassword: { type: 'boolean' }, sessionId: { type: 'string' },
              },
            },
          },
        },
      },
      body: {
        type: 'object',
        required: ['cnpj', 'email', 'password'],
        additionalProperties: false,
        properties: {
          cnpj: { type: 'string', pattern: '^\\d{14}$' },
          email: { type: 'string', minLength: 3, maxLength: 254 },
          password: { type: 'string', minLength: 15, maxLength: 512 },
          deviceLabel: { type: 'string', maxLength: 100 },
        },
      },
    },
  }, async (request, reply) => {
    if (demoMode) {
      const body = request.body as { cnpj: string; email: string; password: string; deviceLabel?: string };
      const validDemoCredentials = body.cnpj.replace(/\D/g, '') === '00000000000000'
        && body.email.trim().toLowerCase() === 'demo@estoquemais.local'
        && body.password === 'Demo1234567890!';
      if (!validDemoCredentials) {
        return sendAuthError(reply, request.id, 401, 'AUTHENTICATION_FAILED', 'Não foi possível autenticar. Confira os dados ou procure o administrador.');
      }
      const token = createSessionToken();
      const now = new Date();
      const absoluteExpiresAt = new Date(now.getTime() + 12 * 60 * 60_000);
      const idleExpiresAt = new Date(now.getTime() + 30 * 60_000);
      const identity: AuthIdentity = {
        userId: 'demo-001', companyId: 'demo-company', sessionId: 'demo-session',
        email: 'demo@estoquemais.local', name: 'Operador de demonstração',
        mustChangePassword: false, idleExpiresAt, absoluteExpiresAt,
      };
      demoSessions.set(token, { identity, idleExpiresAt, absoluteExpiresAt });
      return reply.status(200).send({
        accessToken: token, tokenType: 'Bearer', mode: 'demonstration',
        idleExpiresAt: idleExpiresAt.toISOString(), absoluteExpiresAt: absoluteExpiresAt.toISOString(),
        identity: { userId: identity.userId, companyId: identity.companyId, email: identity.email, name: identity.name, mustChangePassword: false, sessionId: identity.sessionId },
      });
    }
    if (!service) return sendAuthError(reply, request.id, 503, 'AUTH_UNAVAILABLE', 'Autenticação indisponível.');
    if (!isAllowedTransport(request, config)) return sendAuthError(reply, request.id, 503, 'AUTH_UNAVAILABLE', 'Autenticação exige conexão segura.');
    const body = request.body as { cnpj: string; email: string; password: string; deviceLabel?: string };
    try {
      const result = await service.login({
        ...body,
        ip: request.ip,
        requestId: request.id,
      });
      return reply.status(200).send(result);
    } catch (error) {
      return sendServiceError(reply, request, error);
    }
  });

  app.get('/api/v1/auth/session', { preHandler: authenticate }, async (request, reply) => {
    const identity = request.authIdentity;
    if (!identity) return sendAuthError(reply, request.id, 401, 'UNAUTHENTICATED', 'Autenticação necessária.');
    return {
      ...(demoMode ? { mode: 'demonstration' } : {}),
      identity: {
        userId: identity.userId,
        companyId: identity.companyId,
        email: identity.email,
        name: identity.name,
        mustChangePassword: identity.mustChangePassword,
      },
      idleExpiresAt: identity.idleExpiresAt.toISOString(),
      absoluteExpiresAt: identity.absoluteExpiresAt.toISOString(),
    };
  });

  app.post('/api/v1/auth/logout', async (request, reply) => {
    if (demoMode) {
      const token = parseBearerToken(request.headers.authorization);
      if (token) demoSessions.delete(token);
      return reply.status(204).send();
    }
    if (authUnavailable) return sendAuthError(reply, request.id, 503, 'AUTH_UNAVAILABLE', 'Autenticação indisponível.');
    if (!isAllowedTransport(request, config)) return sendAuthError(reply, request.id, 503, 'AUTH_UNAVAILABLE', 'Autenticação exige conexão segura.');
    const token = parseBearerToken(request.headers.authorization);
    if (token) {
      try {
        await service.logout(token, request.id);
      } catch {
        request.log.warn({ requestId: request.id }, 'Falha ao encerrar sessão.');
        return sendAuthError(reply, request.id, 503, 'AUTH_UNAVAILABLE', 'Não foi possível confirmar o encerramento da sessão.');
      }
    }
    return reply.status(204).send();
  });

  app.post('/api/v1/auth/password/change', {
    preHandler: authenticate,
    schema: {
      body: {
        type: 'object',
        required: ['currentPassword', 'newPassword'],
        additionalProperties: false,
        properties: {
          currentPassword: { type: 'string', minLength: 1, maxLength: 512 },
          newPassword: { type: 'string', minLength: 15, maxLength: 128 },
        },
      },
    },
  }, async (request, reply) => {
    if (!service || !request.authIdentity) return sendAuthError(reply, request.id, 401, 'UNAUTHENTICATED', 'Autenticação necessária.');
    if (!isAllowedTransport(request, config)) return sendAuthError(reply, request.id, 503, 'AUTH_UNAVAILABLE', 'Autenticação exige conexão segura.');
    const body = request.body as { currentPassword: string; newPassword: string };
    try {
      await service.changePassword(request.authIdentity, body.currentPassword, body.newPassword, request.id);
      return reply.status(204).send();
    } catch (error) {
      return sendServiceError(reply, request, error);
    }
  });

  app.post('/api/v1/auth/users', {
    preHandler: authenticate,
    schema: {
      body: {
        type: 'object',
        required: ['name', 'email', 'temporaryPassword'],
        additionalProperties: false,
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 255 },
          email: { type: 'string', minLength: 3, maxLength: 254 },
          temporaryPassword: { type: 'string', minLength: 15, maxLength: 128 },
          profileIds: { type: 'array', maxItems: 20, uniqueItems: true, items: { type: 'string', pattern: '^\\d+$' } },
        },
      },
    },
  }, async (request, reply) => {
    if (!service || !request.authIdentity) return sendAuthError(reply, request.id, 401, 'UNAUTHENTICATED', 'Autenticação necessária.');
    if (!isAllowedTransport(request, config)) return sendAuthError(reply, request.id, 503, 'AUTH_UNAVAILABLE', 'Autenticação exige conexão segura.');
    if (request.authIdentity.mustChangePassword) return sendAuthError(reply, request.id, 403, 'PASSWORD_CHANGE_REQUIRED', 'Altere a senha antes de continuar.');
    const body = request.body as { name: string; email: string; temporaryPassword: string; profileIds?: string[] };
    try {
      const userId = await service.createUser(request.authIdentity, {
        ...body,
        profileIds: body.profileIds ?? [],
      }, request.id);
      return reply.status(201).send({ userId, passwordChangeRequired: true });
    } catch (error) {
      return sendServiceError(reply, request, error);
    }
  });

  app.post('/api/v1/auth/users/:userId/password/reset', {
    preHandler: authenticate,
    schema: {
      params: { type: 'object', required: ['userId'], additionalProperties: false, properties: { userId: { type: 'string', pattern: '^\\d+$' } } },
      body: {
        type: 'object', required: ['temporaryPassword'], additionalProperties: false,
        properties: { temporaryPassword: { type: 'string', minLength: 15, maxLength: 128 } },
      },
    },
  }, async (request, reply) => {
    if (!service || !request.authIdentity) return sendAuthError(reply, request.id, 401, 'UNAUTHENTICATED', 'Autenticação necessária.');
    if (!isAllowedTransport(request, config)) return sendAuthError(reply, request.id, 503, 'AUTH_UNAVAILABLE', 'Autenticação exige conexão segura.');
    if (request.authIdentity.mustChangePassword) return sendAuthError(reply, request.id, 403, 'PASSWORD_CHANGE_REQUIRED', 'Altere a senha antes de continuar.');
    const params = request.params as { userId: string };
    const body = request.body as { temporaryPassword: string };
    try {
      await service.resetUserPassword(request.authIdentity, params.userId, body.temporaryPassword, request.id);
      return reply.status(204).send();
    } catch (error) {
      return sendServiceError(reply, request, error);
    }
  });

  app.post('/api/v1/auth/users/:userId/sessions/revoke', {
    preHandler: authenticate,
    schema: {
      params: { type: 'object', required: ['userId'], additionalProperties: false, properties: { userId: { type: 'string', pattern: '^\\d+$' } } },
    },
  }, async (request, reply) => {
    if (!service || !request.authIdentity) return sendAuthError(reply, request.id, 401, 'UNAUTHENTICATED', 'Autenticação necessária.');
    if (!isAllowedTransport(request, config)) return sendAuthError(reply, request.id, 503, 'AUTH_UNAVAILABLE', 'Autenticação exige conexão segura.');
    if (request.authIdentity.mustChangePassword) return sendAuthError(reply, request.id, 403, 'PASSWORD_CHANGE_REQUIRED', 'Altere a senha antes de continuar.');
    const params = request.params as { userId: string };
    try {
      await service.revokeUserSessions(request.authIdentity, params.userId, request.id);
      return reply.status(204).send();
    } catch (error) {
      return sendServiceError(reply, request, error);
    }
  });

  app.post('/api/v1/auth/users/:userId/deactivate', {
    preHandler: authenticate,
    schema: {
      params: { type: 'object', required: ['userId'], additionalProperties: false, properties: { userId: { type: 'string', pattern: '^\\d+$' } } },
    },
  }, async (request, reply) => {
    if (!service || !request.authIdentity) return sendAuthError(reply, request.id, 401, 'UNAUTHENTICATED', 'Autenticação necessária.');
    if (!isAllowedTransport(request, config)) return sendAuthError(reply, request.id, 503, 'AUTH_UNAVAILABLE', 'Autenticação exige conexão segura.');
    if (request.authIdentity.mustChangePassword) return sendAuthError(reply, request.id, 403, 'PASSWORD_CHANGE_REQUIRED', 'Altere a senha antes de continuar.');
    try {
      await service.deactivateUser(request.authIdentity, (request.params as { userId: string }).userId, request.id);
      return reply.status(204).send();
    } catch (error) {
      return sendServiceError(reply, request, error);
    }
  });
}
