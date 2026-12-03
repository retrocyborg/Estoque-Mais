import { randomUUID } from 'node:crypto';
import Fastify, {
  type FastifyError,
  type FastifyInstance,
  type FastifyReply,
} from 'fastify';
import type { Knex } from 'knex';
import type { ApiConfig } from './config.js';
import { registerAuthRoutes } from './auth/routes.js';
import { registerInboundRoutes } from './wms/inbound-routes.js';

declare module 'fastify' {
  interface FastifyInstance {
    db: Knex | null;
  }
}

interface FieldError {
  field: string;
  message: string;
}

function sendError(
  reply: FastifyReply,
  requestId: string,
  statusCode: number,
  code: string,
  message: string,
  fieldErrors: FieldError[] = [],
) {
  return reply.status(statusCode).send({
    error: { code, message, requestId, fieldErrors },
  });
}

export function buildApp(config: ApiConfig, database?: Knex): FastifyInstance {
  const app = Fastify({
    bodyLimit: 1_048_576,
    trustProxy: config.trustProxy ?? false,
    genReqId: () => randomUUID(),
    logger: config.nodeEnv === 'test'
      ? false
      : { redact: ['req.headers.authorization', 'req.headers.cookie'] },
  });

  app.decorate('db', database ?? null);
  if (database) {
    app.addHook('onClose', async () => database.destroy());
  }

  app.setNotFoundHandler((request, reply) =>
    sendError(reply, request.id, 404, 'NOT_FOUND', 'A rota solicitada não foi encontrada.'),
  );

  app.setErrorHandler((error, request, reply) => {
    const apiError = error as FastifyError;

    if (apiError.validation) {
      const fieldErrors = apiError.validation.map((issue) => ({
        field: issue.instancePath || 'request',
        message: 'Campo inválido.',
      }));

      return sendError(
        reply,
        request.id,
        400,
        'VALIDATION_ERROR',
        'A requisição contém dados inválidos.',
        fieldErrors,
      );
    }

    if ((apiError.statusCode ?? 500) < 500) {
      const statusCode = apiError.statusCode ?? 400;
      const code = statusCode === 413 ? 'PAYLOAD_TOO_LARGE' : 'REQUEST_ERROR';
      const message = statusCode === 413
        ? 'O corpo da requisição excede o limite permitido.'
        : 'A requisição não pôde ser processada.';

      return sendError(reply, request.id, statusCode, code, message);
    }

    request.log.error({ err: error, requestId: request.id }, 'Falha inesperada na API.');
    return sendError(
      reply,
      request.id,
      500,
      'INTERNAL_ERROR',
      'Ocorreu um erro interno.',
    );
  });

  app.get('/health/live', async () => ({ status: 'ok' as const }));

  const requiredSchemaTables = [
    'usuario', 'perfil', 'permissao', 'usuario_perfil', 'perfil_permissao', 'usuario_depositante', 'sessao_usuario', 'auth_login_limiter', 'evento_autenticacao',
    'empresa', 'depositante', 'cliente', 'depositante_cliente', 'armazem',
    'depositante_armazem', 'area', 'endereco', 'produto', 'produto_excecao_lote',
    'codigo_barras', 'lote', 'numero_serie', 'saldo_estoque',
    'movimento_estoque', 'movimento_estoque_item',
    'agendamento_recebimento', 'documento_agendamento', 'recebimento', 'item_recebimento', 'divergencia_recebimento', 'conferencia_recebimento', 'solicitacao_excesso_recebimento', 'tratativa_divergencia_recebimento', 'putaway_recebimento',
  ];

  app.get('/health/ready', async (request, reply) => {
    if (!app.db) {
      return reply.status(503).send({
        status: 'unavailable',
        checks: { database: 'not_configured', schema: 'unknown' },
      });
    }

    try {
      await app.db.raw('SELECT 1 AS connection_ok');
      const schemaReady = (await Promise.all(
        requiredSchemaTables.map((table) => app.db!.schema.hasTable(table)),
      )).every(Boolean);
      if (!schemaReady) {
        return reply.status(503).send({
          status: 'unavailable',
          checks: { database: 'ok', schema: 'not_migrated' },
        });
      }

      return {
        status: 'ok',
        checks: { database: 'ok', schema: 'ready' },
      };
    } catch {
      request.log.warn('Verificacao de prontidao do banco falhou.');
      return reply.status(503).send({
        status: 'unavailable',
        checks: { database: 'unavailable', schema: 'unknown' },
      });
    }
  });

  registerAuthRoutes(app, config);
  registerInboundRoutes(app);

  return app;
}
