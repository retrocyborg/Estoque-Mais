import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { AuthIdentity } from '../auth/service.js';
import { createHash, randomUUID } from 'node:crypto';

type ActorRequest = FastifyRequest & { authIdentity: AuthIdentity | null };

function fail(statusCode: number, message: string): never {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = statusCode;
  throw error;
}

function actorOf(request: ActorRequest): AuthIdentity {
  if (!request.authIdentity) fail(401, 'AutenticaÃ§Ã£o necessÃ¡ria.');
  return request.authIdentity;
}

async function allowed(app: FastifyInstance, actor: AuthIdentity, permission: string): Promise<boolean> {
  if (!app.db) fail(503, 'Banco de dados indisponÃ­vel.');
  const row = await app.db('usuario_perfil as up')
    .join('perfil as pf', function () { this.on('pf.id', '=', 'up.perfil_id').andOn('pf.empresa_id', '=', 'up.empresa_id'); })
    .join('perfil_permissao as pp', function () { this.on('pp.perfil_id', '=', 'pf.id').andOn('pp.empresa_id', '=', 'pf.empresa_id'); })
    .join('permissao as p', 'p.id', 'pp.permissao_id')
    .where({ 'up.empresa_id': actor.companyId, 'up.usuario_id': actor.userId, 'pf.status': 'ativo', 'p.status': 'ativo' })
    .where('p.codigo', permission).first('p.codigo');
  return Boolean(row);
}

async function requirePermission(app: FastifyInstance, actor: AuthIdentity, permission: string) {
  if (!await allowed(app, actor, permission)) fail(403, 'PermissÃ£o insuficiente.');
}

async function requireDepositor(app: FastifyInstance, actor: AuthIdentity, depositorId: string) {
  if (!app.db) fail(503, 'Banco de dados indisponÃ­vel.');
  const companyAdmin = await allowed(app, actor, 'usuarios.gerenciar');
  if (companyAdmin) return;
  const link = await app.db('usuario_depositante').where({
    empresa_id: actor.companyId, usuario_id: actor.userId, depositante_id: depositorId, status: 'ativo',
  }).first('depositante_id');
  if (!link) fail(403, 'UsuÃ¡rio sem vÃ­nculo ativo com este depositante.');
}

function validId(value: string): boolean { return /^\d{1,20}$/.test(value); }

function quantityMilli(value: unknown): bigint | undefined {
  const match = /^(\d+)(?:\.(\d{1,3}))?$/.exec(String(value));
  if (!match) return undefined;
  return BigInt(match[1] ?? '0') * 1000n + BigInt((match[2] ?? '').padEnd(3, '0') || '0');
}

export function registerInboundRoutes(app: FastifyInstance): void {
  const authenticated = { preHandler: app.authenticationRequired };

  app.get('/api/v1/wms/capabilities', authenticated, async (request) => {
    const actor = actorOf(request as ActorRequest);
    if (!app.db) fail(503, 'Banco de dados indisponÃ­vel.');
    return {
      canRequestExcessDisposition: await allowed(app, actor, 'wms.excesso.solicitar'),
      canDecideExcessDisposition: await allowed(app, actor, 'wms.excesso.decidir'),
      canTreatDiscrepancies: await allowed(app, actor, 'wms.divergencia.tratar'),
      canRecordDepositorDecision: await allowed(app, actor, 'wms.divergencia.registrar_decisao'),
    };
  });

  app.get('/api/v1/wms/depositantes', authenticated, async (request) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.agendamento.gerenciar');
    if (!app.db) fail(503, 'Banco de dados indisponível.');
    const query = app.db('depositante').where({ empresa_id: actor.companyId, status: 'ativo' });
    if (!await allowed(app, actor, 'usuarios.gerenciar')) query.whereIn('id', app.db('usuario_depositante').select('depositante_id').where({ empresa_id: actor.companyId, usuario_id: actor.userId, status: 'ativo' }));
    const rows = await query.select('id','razao_social as name').orderBy('razao_social').limit(200);
    return { items: rows.map((row) => ({ ...row, id: String(row.id) })) };
  });

  app.get('/api/v1/wms/armazens', { ...authenticated, schema: { querystring: { type: 'object', required: ['depositorId'], additionalProperties: false, properties: { depositorId: { type: 'string', pattern: '^\\d+$' } } } } }, async (request) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.agendamento.gerenciar');
    if (!app.db) fail(503, 'Banco de dados indisponível.');
    const { depositorId } = request.query as { depositorId: string }; await requireDepositor(app, actor, depositorId);
    const rows = await app.db('depositante_armazem as da').join('armazem as a', function () { this.on('a.id', '=', 'da.armazem_id').andOn('a.empresa_id', '=', 'da.empresa_id'); })
      .where({ 'da.empresa_id': actor.companyId, 'da.depositante_id': depositorId, 'da.status': 'ativo', 'a.status': 'ativo' }).select('a.id','a.codigo as code','a.nome as name').orderBy('a.codigo');
    return { items: rows.map((row) => ({ ...row, id: String(row.id) })) };
  });

  app.get('/api/v1/wms/produtos', { ...authenticated, schema: { querystring: { type: 'object', required: ['depositorId'], additionalProperties: false, properties: { depositorId: { type: 'string', pattern: '^\\d+$' } } } } }, async (request) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.recebimento.executar');
    if (!app.db) fail(503, 'Banco de dados indisponível.');
    const { depositorId } = request.query as { depositorId: string }; await requireDepositor(app, actor, depositorId);
    const rows = await app.db('produto').where({ empresa_id: actor.companyId, depositante_id: depositorId, status: 'ativo' }).select('id','sku','descricao as name','unidade_base as unit','controla_lote as controlsLot','controla_validade as controlsExpiry','controla_serie as controlsSerial').orderBy('sku').limit(500);
    return { items: rows.map((row) => ({ ...row, id: String(row.id), controlsLot: Boolean(row.controlsLot), controlsExpiry: Boolean(row.controlsExpiry), controlsSerial: Boolean(row.controlsSerial) })) };
  });

  app.get('/api/v1/wms/enderecos', { ...authenticated, schema: { querystring: { type: 'object', required: ['depositorId','warehouseId'], additionalProperties: false, properties: { depositorId: { type: 'string', pattern: '^\\d+$' }, warehouseId: { type: 'string', pattern: '^\\d+$' } } } } }, async (request) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.recebimento.executar');
    if (!app.db) fail(503, 'Banco de dados indisponível.');
    const { depositorId, warehouseId } = request.query as { depositorId: string; warehouseId: string }; await requireDepositor(app, actor, depositorId);
    const warehouseLink = await app.db('depositante_armazem').where({ empresa_id: actor.companyId, depositante_id: depositorId, armazem_id: warehouseId, status: 'ativo' }).first('armazem_id');
    if (!warehouseLink) fail(403, 'Armazém fora do escopo autorizado.');
    const rows = await app.db('endereco as e').join('area as ar', function () { this.on('ar.id', '=', 'e.area_id').andOn('ar.armazem_id', '=', 'e.armazem_id'); })
      .where({ 'e.armazem_id': warehouseId, 'e.status': 'ativo' }).select('e.id','e.codigo as code','e.tipo as type','ar.tipo as areaType').orderBy('e.codigo').limit(500);
    return { items: rows.map((row) => ({ ...row, id: String(row.id) })) };
  });

  app.post('/api/v1/agendamentos', { ...authenticated, schema: {
    body: { type: 'object', additionalProperties: false, required: ['depositorId','warehouseId','startsAt','endsAt','timeZone','invoices','proof'], properties: {
      depositorId: { type: 'string', pattern: '^\\d+$' }, warehouseId: { type: 'string', pattern: '^\\d+$' },
      startsAt: { type: 'string', format: 'date-time' }, endsAt: { type: 'string', format: 'date-time' }, timeZone: { type: 'string', minLength: 1, maxLength: 64 },
      invoices: { type: 'array', minItems: 1, items: { type: 'object', additionalProperties: false, required: ['reference'], properties: { reference: { type: 'string', minLength: 1, maxLength: 255 } } } },
      proof: { type: 'object', additionalProperties: false, required: ['reference'], properties: { reference: { type: 'string', minLength: 1, maxLength: 255 }, fileName: { type: 'string', maxLength: 255 }, storageKey: { type: 'string', maxLength: 512 }, sha256: { type: 'string', pattern: '^[a-fA-F0-9]{64}$' } } },
    } },
  } }, async (request, reply) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.agendamento.gerenciar');
    const body = request.body as { depositorId: string; warehouseId: string; startsAt: string; endsAt: string; timeZone: string; invoices: { reference: string }[]; proof: { reference: string; fileName?: string; storageKey?: string; sha256?: string } };
    if (!app.db) fail(503, 'Banco de dados indisponÃ­vel.');
    if (!validId(body.depositorId) || !validId(body.warehouseId) || new Date(body.endsAt) <= new Date(body.startsAt)) fail(400, 'Janela ou identificadores invÃ¡lidos.');
    await requireDepositor(app, actor, body.depositorId);
    const linked = await app.db('depositante_armazem').where({ empresa_id: actor.companyId, depositante_id: body.depositorId, armazem_id: body.warehouseId, status: 'ativo' }).first('depositante_id');
    if (!linked) fail(400, 'ArmazÃ©m nÃ£o vinculado ao depositante.');
    const createdId = await app.db.transaction(async (trx) => {
      const [id] = await trx('agendamento_recebimento').insert({ empresa_id: actor.companyId, depositante_id: body.depositorId, armazem_id: body.warehouseId, inicio_previsto: new Date(body.startsAt), fim_previsto: new Date(body.endsAt), fuso_horario: body.timeZone, status: 'agendado', criado_por: actor.userId });
      await trx('documento_agendamento').insert([
        ...body.invoices.map((invoice) => ({ empresa_id: actor.companyId, agendamento_id: id, tipo: 'nf', referencia: invoice.reference, criado_por: actor.userId })),
        { empresa_id: actor.companyId, agendamento_id: id, tipo: 'comprovante', referencia: body.proof.reference, nome_arquivo: body.proof.fileName ?? null, storage_key: body.proof.storageKey ?? null, sha256: body.proof.sha256 ?? null, criado_por: actor.userId },
      ]);
      return String(id);
    });
    return reply.status(201).send({ id: createdId, status: 'agendado' });
  });

  app.get('/api/v1/agendamentos', authenticated, async (request) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.agendamento.gerenciar');
    if (!app.db) fail(503, 'Banco de dados indisponÃ­vel.');
    const query = app.db('agendamento_recebimento as a').join('depositante as d', function () { this.on('d.id', '=', 'a.depositante_id').andOn('d.empresa_id', '=', 'a.empresa_id'); })
      .where('a.empresa_id', actor.companyId);
    if (!await allowed(app, actor, 'usuarios.gerenciar')) query.whereIn('a.depositante_id', app.db('usuario_depositante').select('depositante_id').where({ empresa_id: actor.companyId, usuario_id: actor.userId, status: 'ativo' }));
    const rows = await query.select('a.id','a.depositante_id as depositorId','d.razao_social as depositorName','a.armazem_id as warehouseId','a.inicio_previsto as startsAt','a.fim_previsto as endsAt','a.fuso_horario as timeZone','a.status')
      .orderBy('a.inicio_previsto', 'desc').limit(100);
    return { items: rows };
  });

  app.post('/api/v1/agendamentos/:id/recebimento', { ...authenticated, schema: {
    params: { type: 'object', required: ['id'], properties: { id: { type: 'string', pattern: '^\\d+$' } } },
    body: { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', minItems: 1, items: { type: 'object', additionalProperties: false, required: ['productId','expectedQuantity','unit'], properties: { productId: { type: 'string', pattern: '^\\d+$' }, expectedQuantity: { type: 'number', minimum: 0 }, unit: { type: 'string', minLength: 1, maxLength: 16 }, lot: { type: 'string', maxLength: 64 }, expiry: { type: 'string', format: 'date' }, serialNumber: { type: 'string', maxLength: 100 } } } } } },
  } }, async (request, reply) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.recebimento.executar');
    const { id } = request.params as { id: string }; const body = request.body as { items: { productId: string; expectedQuantity: number; unit: string; lot?: string; expiry?: string; serialNumber?: string }[] };
    if (!app.db) fail(503, 'Banco de dados indisponÃ­vel.');
    const result = await app.db.transaction(async (trx) => {
      const appointment = await trx('agendamento_recebimento').where({ empresa_id: actor.companyId, id }).forUpdate().first();
      if (!appointment) fail(404, 'Agendamento nÃ£o encontrado.');
      await requireDepositor(app, actor, String(appointment.depositante_id));
      if (!['agendado','confirmado'].includes(appointment.status)) fail(409, 'Agendamento nÃ£o pode iniciar recebimento neste estado.');
      const existing = await trx('recebimento').where({ empresa_id: actor.companyId, agendamento_id: id }).first('id');
      if (existing) fail(409, 'Este agendamento jÃ¡ possui recebimento.');
      const productIds = [...new Set(body.items.map((item) => item.productId))];
      const products = await trx('produto').where({ empresa_id: actor.companyId, depositante_id: appointment.depositante_id, status: 'ativo' }).whereIn('id', productIds).select('id','unidade_base','controla_lote','controla_validade','controla_serie');
      if (products.length !== productIds.length) fail(400, 'Um ou mais produtos nÃ£o pertencem ao depositante ou estÃ£o inativos.');
      const productMap = new Map(products.map((product) => [String(product.id), product]));
      for (const item of body.items) {
        const product = productMap.get(item.productId)!;
        if (item.unit !== product.unidade_base) fail(400, `Use a unidade base ${product.unidade_base} do produto ${item.productId}.`);
        if (product.controla_lote && !item.lot) fail(400, 'Este produto exige lote.');
        if (product.controla_validade && !item.expiry) fail(400, 'Este produto exige validade.');
        if (item.expiry && !item.lot) fail(400, 'Validade exige identificaÃ§Ã£o de lote.');
        if (product.controla_serie && (!item.serialNumber || !item.lot || item.expectedQuantity !== 1)) fail(400, 'Produto serializado exige lote, nÃºmero de sÃ©rie e quantidade esperada igual a 1.');
      }
      const [receiptId] = await trx('recebimento').insert({ empresa_id: actor.companyId, agendamento_id: id, status: 'em_conferencia', iniciado_por: actor.userId });
      await trx('item_recebimento').insert(body.items.map((item) => ({ empresa_id: actor.companyId, recebimento_id: receiptId, produto_id: item.productId, quantidade_esperada: item.expectedQuantity, unidade: item.unit, lote: item.lot ?? null, validade: item.expiry ?? null, numero_serie: item.serialNumber ?? null })));
      await trx('agendamento_recebimento').where({ empresa_id: actor.companyId, id }).update({ status: 'em_recebimento' });
      return String(receiptId);
    });
    return reply.status(201).send({ id: result, status: 'em_conferencia' });
  });

  app.post('/api/v1/recebimentos/:id/itens/:itemId/conferencia', { ...authenticated, schema: {
    params: { type: 'object', required: ['id','itemId'], properties: { id: { type: 'string', pattern: '^\\d+$' }, itemId: { type: 'string', pattern: '^\\d+$' } } },
    headers: { type: 'object', required: ['idempotency-key'], properties: { 'idempotency-key': { type: 'string', format: 'uuid' } } },
    body: { type: 'object', additionalProperties: false, required: ['quantity'], properties: { quantity: { type: 'number', minimum: 0 }, note: { type: 'string', maxLength: 1000 }, reasonCode: { type: 'string', enum: ['AVARIA','SUSPEITA_QUALIDADE','PRODUTO_DIVERGENTE','LOTE_DIVERGENTE','SERIE_DIVERGENTE','VALIDADE_DIVERGENTE','UNIDADE_DIVERGENTE'] } } },
  } }, async (request) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.recebimento.executar');
    const { id, itemId } = request.params as { id: string; itemId: string }; const body = request.body as { quantity: number; note?: string; reasonCode?: string }; const operationId = request.headers['idempotency-key'] as string;
    if (!app.db) fail(503, 'Banco de dados indisponÃ­vel.');
    return app.db.transaction(async (trx) => {
      const row = await trx('item_recebimento as i').join('recebimento as r', function () { this.on('r.id', '=', 'i.recebimento_id').andOn('r.empresa_id', '=', 'i.empresa_id'); })
        .join('agendamento_recebimento as a', function () { this.on('a.id', '=', 'r.agendamento_id').andOn('a.empresa_id', '=', 'r.empresa_id'); })
        .where({ 'r.empresa_id': actor.companyId, 'r.id': id, 'i.id': itemId }).forUpdate().first('i.id','i.quantidade_esperada','i.produto_id','i.lote','i.validade','i.numero_serie','r.status','a.depositante_id');
      if (!row) fail(404, 'Item de recebimento nÃ£o encontrado.');
      await requireDepositor(app, actor, String(row.depositante_id));
      if (row.status === 'concluido' || row.status === 'cancelado') fail(409, 'Recebimento encerrado.');
      const payloadHash = createHash('sha256').update(JSON.stringify({ receiptId: id, itemId, quantity: body.quantity, note: body.note ?? null, reasonCode: body.reasonCode ?? null })).digest();
      const previous = await trx('conferencia_recebimento').where({ empresa_id: actor.companyId, operacao_id: operationId }).first('item_id','payload_sha256','quantidade','motivos_json');
      if (previous) {
        if (String(previous.item_id) !== itemId || !Buffer.from(previous.payload_sha256).equals(payloadHash)) fail(409, 'Chave de idempotÃªncia reutilizada com dados diferentes.');
        return { itemId, quantity: Number(previous.quantidade), discrepancies: typeof previous.motivos_json === 'string' ? JSON.parse(previous.motivos_json) : previous.motivos_json, replayed: true };
      }
      const reasons = [
        body.quantity < Number(row.quantidade_esperada) ? 'FALTA_QUANTIDADE' : body.quantity > Number(row.quantidade_esperada) ? 'EXCESSO_QUANTIDADE' : null,
        body.reasonCode ?? null,
      ].filter((reason): reason is string => Boolean(reason));
      await trx('conferencia_recebimento').insert({ empresa_id: actor.companyId, item_id: itemId, operacao_id: operationId, payload_sha256: payloadHash, quantidade: body.quantity, motivos_json: JSON.stringify(reasons), observacao: body.note ?? null, registrada_por: actor.userId });
      await trx('divergencia_recebimento').where({ empresa_id: actor.companyId, item_id: itemId }).whereNot({ status: 'anulada' }).update({ status: 'anulada' });
      await trx('item_recebimento').where({ empresa_id: actor.companyId, id: itemId }).update({ quantidade_recebida: body.quantity, conferido_por: actor.userId, conferido_em: trx.fn.now(3) });
      if (reasons.length) await trx('divergencia_recebimento').insert(reasons.map((reason) => ({ empresa_id: actor.companyId, item_id: itemId, codigo_motivo: reason, quantidade_esperada: row.quantidade_esperada, quantidade_recebida: body.quantity, observacao: body.note ?? null, registrada_por: actor.userId })));
      const hasDiscrepancy = await trx('divergencia_recebimento as d').join('item_recebimento as i', function () { this.on('i.id', '=', 'd.item_id').andOn('i.empresa_id', '=', 'd.empresa_id'); })
        .where({ 'i.empresa_id': actor.companyId, 'i.recebimento_id': id }).whereNot({ 'd.status': 'anulada' }).first('d.id');
      await trx('recebimento').where({ empresa_id: actor.companyId, id }).update({ status: hasDiscrepancy || reasons.length ? 'com_divergencia' : 'em_conferencia' });
      return { itemId, quantity: body.quantity, discrepancies: reasons };
    });
  });

  app.post('/api/v1/recebimentos/:id/confirmacao', { ...authenticated, schema: {
    params: { type: 'object', required: ['id'], properties: { id: { type: 'string', pattern: '^\\d+$' } } },
    headers: { type: 'object', required: ['idempotency-key'], properties: { 'idempotency-key': { type: 'string', format: 'uuid' } } },
    body: { type: 'object', additionalProperties: false, properties: {} },
  } }, async (request) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.recebimento.executar');
    const { id } = request.params as { id: string }; const operationId = request.headers['idempotency-key'] as string;
    if (!app.db) fail(503, 'Banco de dados indisponÃ­vel.');
    return app.db.transaction(async (trx) => {
      const receipt = await trx('recebimento as r').join('agendamento_recebimento as a', function () { this.on('a.id', '=', 'r.agendamento_id').andOn('a.empresa_id', '=', 'r.empresa_id'); })
        .where({ 'r.empresa_id': actor.companyId, 'r.id': id }).forUpdate().first('r.id','r.status','r.operacao_id','a.id as appointmentId','a.depositante_id');
      if (!receipt) fail(404, 'Recebimento nÃ£o encontrado.');
      await requireDepositor(app, actor, String(receipt.depositante_id));
      if (receipt.status === 'concluido') {
        if (receipt.operacao_id === operationId) return { id, status: 'concluido', replayed: true };
        fail(409, 'Recebimento jÃ¡ concluÃ­do com outra operaÃ§Ã£o.');
      }
      if (receipt.status === 'cancelado') fail(409, 'Recebimento cancelado.');
      const pending = await trx('item_recebimento').where({ empresa_id: actor.companyId, recebimento_id: id }).whereNull('quantidade_recebida').first('id');
      if (pending) fail(409, 'Todos os itens precisam de conferÃªncia antes de concluir.');
      const items = await trx('item_recebimento').where({ empresa_id: actor.companyId, recebimento_id: id }).select('id','quantidade_recebida');
      const putaways = items.length ? await trx('putaway_recebimento').where({ empresa_id: actor.companyId }).whereIn('item_id', items.map((item) => item.id)).groupBy('item_id').sum({ quantity: 'quantidade' }).select('item_id') as unknown as { item_id: string | number; quantity: number | string }[] : [];
      const putawayTotals = new Map(putaways.map((row) => [String(row.item_id), Number(row.quantity)]));
      if (items.some((item) => (putawayTotals.get(String(item.id)) ?? 0) < Number(item.quantidade_recebida))) fail(409, 'Enderece toda a quantidade fisicamente recebida antes de concluir.');
      await trx('recebimento').where({ empresa_id: actor.companyId, id }).update({ status: 'concluido', concluido_por: actor.userId, concluido_em: trx.fn.now(3), operacao_id: operationId });
      await trx('agendamento_recebimento').where({ empresa_id: actor.companyId, id: receipt.appointmentId }).update({ status: 'concluido' });
      return { id, status: 'concluido', estoqueAtualizado: true };
    });
  });

  app.get('/api/v1/saldos', { ...authenticated, schema: {
    querystring: { type: 'object', additionalProperties: false, properties: { depositorId: { type: 'string', pattern: '^\\d+$' }, warehouseId: { type: 'string', pattern: '^\\d+$' }, productId: { type: 'string', pattern: '^\\d+$' } } },
  } }, async (request) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.estoque.consultar');
    if (!app.db) fail(503, 'Banco de dados indisponível.');
    const query = request.query as { depositorId?: string; warehouseId?: string; productId?: string };
    if (query.depositorId) await requireDepositor(app, actor, query.depositorId);
    const rowsQuery = app.db('saldo_estoque as s').join('produto as p', function () { this.on('p.id', '=', 's.produto_id').andOn('p.empresa_id', '=', 's.empresa_id').andOn('p.depositante_id', '=', 's.depositante_id'); })
      .join('endereco as e', function () { this.on('e.id', '=', 's.endereco_id').andOn('e.armazem_id', '=', 's.armazem_id'); })
      .where('s.empresa_id', actor.companyId);
    if (query.depositorId) rowsQuery.where('s.depositante_id', query.depositorId);
    else if (!await allowed(app, actor, 'usuarios.gerenciar')) rowsQuery.whereIn('s.depositante_id', app.db('usuario_depositante').select('depositante_id').where({ empresa_id: actor.companyId, usuario_id: actor.userId, status: 'ativo' }));
    if (query.warehouseId) rowsQuery.where('s.armazem_id', query.warehouseId);
    if (query.productId) rowsQuery.where('s.produto_id', query.productId);
    const rows = await rowsQuery.select('s.depositante_id as depositorId','s.armazem_id as warehouseId','e.codigo as address','p.id as productId','p.sku','p.descricao as productName','s.lote_id as lotId','s.serie_id as serialId','s.condicao as condition','s.quantidade_fisica as physicalQuantity').orderBy('p.sku').limit(500);
    return { items: rows, availableQuantity: null, availabilityNote: 'Disponibilidade líquida depende da integração de reservas; quantidade física e condição são exibidas sem dedução.' };
  });

  app.get('/api/v1/recebimentos/:id', { ...authenticated, schema: {
    params: { type: 'object', required: ['id'], properties: { id: { type: 'string', pattern: '^\\d+$' } } },
  } }, async (request) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.recebimento.executar');
    const { id } = request.params as { id: string };
    if (!app.db) fail(503, 'Banco de dados indisponÃ­vel.');
    const receipt = await app.db('recebimento as r').join('agendamento_recebimento as a', function () { this.on('a.id', '=', 'r.agendamento_id').andOn('a.empresa_id', '=', 'r.empresa_id'); })
      .where({ 'r.empresa_id': actor.companyId, 'r.id': id }).first('r.id','r.status','r.iniciado_em as startedAt','r.concluido_em as completedAt','a.id as appointmentId','a.depositante_id as depositorId','a.armazem_id as warehouseId');
    if (!receipt) fail(404, 'Recebimento nÃ£o encontrado.');
    await requireDepositor(app, actor, String(receipt.depositorId));
    const items = await app.db('item_recebimento as i').where({ 'i.empresa_id': actor.companyId, 'i.recebimento_id': id })
      .select('i.id','i.produto_id as productId','i.quantidade_esperada as expectedQuantity','i.quantidade_recebida as receivedQuantity','i.unidade as unit','i.lote as lot','i.validade as expiry','i.numero_serie as serialNumber');
    if (items.length) {
      const itemIds = items.map((item) => item.id);
      const discrepancies = await app.db('divergencia_recebimento').where({ empresa_id: actor.companyId }).whereIn('item_id', itemIds).whereNot({ status: 'anulada' }).select('item_id','codigo_motivo');
      const reasons = new Map<string, string[]>();
      for (const entry of discrepancies) reasons.set(String(entry.item_id), [...(reasons.get(String(entry.item_id)) ?? []), entry.codigo_motivo]);
      for (const item of items) Object.assign(item, { discrepancies: reasons.get(String(item.id)) ?? [] });
      const history = await app.db('conferencia_recebimento').where({ empresa_id: actor.companyId }).whereIn('item_id', itemIds).orderBy('registrada_em').select('id','item_id as itemId','quantidade as quantity','motivos_json as discrepancies','observacao as note','registrada_por as recordedBy','registrada_em as recordedAt');
      for (const entry of history) Object.assign(entry, { discrepancies: typeof entry.discrepancies === 'string' ? JSON.parse(entry.discrepancies) : entry.discrepancies });
      for (const item of items) Object.assign(item, { countHistory: history.filter((entry) => String(entry.itemId) === String(item.id)) });
      const discrepancyRows = await app.db('divergencia_recebimento').where({ empresa_id: actor.companyId }).whereIn('item_id', itemIds).whereNot({ status: 'anulada' }).select('id','item_id as itemId','codigo_motivo as reasonCode','status','observacao as note','registrada_por as recordedBy','registrada_em as recordedAt');
      const treatmentHistory = await app.db('tratativa_divergencia_recebimento as t').join('divergencia_recebimento as d', function () { this.on('d.id', '=', 't.divergencia_id').andOn('d.empresa_id', '=', 't.empresa_id'); })
        .where({ 't.empresa_id': actor.companyId }).whereIn('d.item_id', itemIds).orderBy('t.registrada_em').select('t.id','t.divergencia_id as discrepancyId','t.tipo_evento as eventType','t.observacao as note','t.referencia_evidencia as evidenceReference','t.representante_depositante as depositorRepresentative','t.decisao_depositante as depositorDecision','t.decisao_recebida_em as decisionReceivedAt','t.registrada_por as recordedBy','t.registrada_em as recordedAt');
      for (const discrepancy of discrepancyRows) Object.assign(discrepancy, { treatmentHistory: treatmentHistory.filter((entry) => String(entry.discrepancyId) === String(discrepancy.id)) });
      for (const item of items) Object.assign(item, { discrepancyRecords: discrepancyRows.filter((entry) => String(entry.itemId) === String(item.id)) });
      const excessRequests = await app.db('solicitacao_excesso_recebimento').where({ empresa_id: actor.companyId }).whereIn('item_id', itemIds).orderBy('solicitada_em').select('id','item_id as itemId','quantidade as quantity','motivo_solicitacao as requestReason','status','solicitada_por as requestedBy','solicitada_em as requestedAt','decidida_por as decidedBy','motivo_decisao as decisionReason','decidida_em as decidedAt');
      for (const item of items) Object.assign(item, { excessRequests: excessRequests.filter((entry) => String(entry.itemId) === String(item.id)) });
    }
    return { ...receipt, items };
  });

  app.post('/api/v1/recebimentos/:id/itens/:itemId/divergencias/:discrepancyId/tratativas', { ...authenticated, schema: {
    params: { type: 'object', required: ['id','itemId','discrepancyId'], properties: { id: { type: 'string', pattern: '^\\d+$' }, itemId: { type: 'string', pattern: '^\\d+$' }, discrepancyId: { type: 'string', pattern: '^\\d+$' } } },
    body: { type: 'object', additionalProperties: false, required: ['eventType'], properties: { eventType: { type: 'string', enum: ['contato_depositante','aguardando_retorno'] }, note: { type: 'string', maxLength: 1000 }, evidenceReference: { type: 'string', maxLength: 512 } } },
  } }, async (request, reply) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.divergencia.tratar');
    const { id, itemId, discrepancyId } = request.params as { id: string; itemId: string; discrepancyId: string };
    const body = request.body as { eventType: 'contato_depositante' | 'aguardando_retorno'; note?: string; evidenceReference?: string };
    if (!body.note?.trim() && !body.evidenceReference?.trim()) fail(400, 'Registre uma observação ou referência de evidência da tratativa.');
    if (!app.db) fail(503, 'Banco de dados indisponível.');
    return app.db.transaction(async (trx) => {
      const discrepancy = await trx('divergencia_recebimento as d').join('item_recebimento as i', function () { this.on('i.id', '=', 'd.item_id').andOn('i.empresa_id', '=', 'd.empresa_id'); })
        .join('recebimento as r', function () { this.on('r.id', '=', 'i.recebimento_id').andOn('r.empresa_id', '=', 'i.empresa_id'); })
        .join('agendamento_recebimento as a', function () { this.on('a.id', '=', 'r.agendamento_id').andOn('a.empresa_id', '=', 'r.empresa_id'); })
        .where({ 'd.empresa_id': actor.companyId, 'd.id': discrepancyId, 'i.id': itemId, 'r.id': id }).forUpdate().first('d.id','d.status','a.depositante_id');
      if (!discrepancy) fail(404, 'Divergência não encontrada.');
      await requireDepositor(app, actor, String(discrepancy.depositante_id));
      if (discrepancy.status === 'anulada' || discrepancy.status === 'resolvida') fail(409, 'A divergência não aceita novas tratativas neste estado.');
      const nextStatus = body.eventType === 'aguardando_retorno' ? 'aguardando_decisao' : 'em_tratativa';
      const [eventId] = await trx('tratativa_divergencia_recebimento').insert({ empresa_id: actor.companyId, divergencia_id: discrepancyId, tipo_evento: body.eventType, observacao: body.note?.trim() || null, referencia_evidencia: body.evidenceReference?.trim() || null, registrada_por: actor.userId });
      await trx('divergencia_recebimento').where({ empresa_id: actor.companyId, id: discrepancyId }).update({ status: nextStatus });
      return reply.status(201).send({ id: String(eventId), discrepancyId, status: nextStatus });
    });
  });

  app.post('/api/v1/recebimentos/:id/itens/:itemId/divergencias/:discrepancyId/decisoes-depositante', { ...authenticated, schema: {
    params: { type: 'object', required: ['id','itemId','discrepancyId'], properties: { id: { type: 'string', pattern: '^\\d+$' }, itemId: { type: 'string', pattern: '^\\d+$' }, discrepancyId: { type: 'string', pattern: '^\\d+$' } } },
    body: { type: 'object', additionalProperties: false, required: ['representative','decision','decisionReceivedAt','evidenceReference'], properties: { representative: { type: 'string', minLength: 1, maxLength: 160 }, decision: { type: 'string', minLength: 1, maxLength: 1000 }, decisionReceivedAt: { type: 'string', format: 'date-time' }, evidenceReference: { type: 'string', minLength: 1, maxLength: 512 } } },
  } }, async (request, reply) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.divergencia.registrar_decisao');
    const { id, itemId, discrepancyId } = request.params as { id: string; itemId: string; discrepancyId: string };
    const body = request.body as { representative: string; decision: string; decisionReceivedAt: string; evidenceReference: string };
    if (!body.representative.trim() || !body.decision.trim() || !body.evidenceReference.trim()) fail(400, 'Informe representante, decisão recebida e referência da evidência.');
    if (!app.db) fail(503, 'Banco de dados indisponível.');
    return app.db.transaction(async (trx) => {
      const discrepancy = await trx('divergencia_recebimento as d').join('item_recebimento as i', function () { this.on('i.id', '=', 'd.item_id').andOn('i.empresa_id', '=', 'd.empresa_id'); })
        .join('recebimento as r', function () { this.on('r.id', '=', 'i.recebimento_id').andOn('r.empresa_id', '=', 'i.empresa_id'); })
        .join('agendamento_recebimento as a', function () { this.on('a.id', '=', 'r.agendamento_id').andOn('a.empresa_id', '=', 'r.empresa_id'); })
        .where({ 'd.empresa_id': actor.companyId, 'd.id': discrepancyId, 'i.id': itemId, 'r.id': id }).forUpdate().first('d.id','d.status','a.depositante_id');
      if (!discrepancy) fail(404, 'Divergência não encontrada.');
      await requireDepositor(app, actor, String(discrepancy.depositante_id));
      if (discrepancy.status === 'anulada' || discrepancy.status === 'resolvida') fail(409, 'A divergência não aceita novas decisões neste estado.');
      const [eventId] = await trx('tratativa_divergencia_recebimento').insert({ empresa_id: actor.companyId, divergencia_id: discrepancyId, tipo_evento: 'decisao_depositante', referencia_evidencia: body.evidenceReference.trim(), representante_depositante: body.representative.trim(), decisao_depositante: body.decision.trim(), decisao_recebida_em: new Date(body.decisionReceivedAt), registrada_por: actor.userId });
      await trx('divergencia_recebimento').where({ empresa_id: actor.companyId, id: discrepancyId }).update({ status: 'em_tratativa' });
      return reply.status(201).send({ id: String(eventId), discrepancyId, status: 'em_tratativa', stockChanged: false });
    });
  });

  app.post('/api/v1/recebimentos/:id/itens/:itemId/excessos', { ...authenticated, schema: {
    params: { type: 'object', required: ['id','itemId'], properties: { id: { type: 'string', pattern: '^\\d+$' }, itemId: { type: 'string', pattern: '^\\d+$' } } },
    body: { type: 'object', additionalProperties: false, required: ['quantity','reason'], properties: { quantity: { type: 'number', exclusiveMinimum: 0 }, reason: { type: 'string', minLength: 1, maxLength: 1000 } } },
  } }, async (request, reply) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.excesso.solicitar');
    const { id, itemId } = request.params as { id: string; itemId: string };
    const body = request.body as { quantity: number; reason: string };
    const requestedMilli = quantityMilli(body.quantity);
    if (!body.reason.trim()) fail(400, 'Informe o motivo da solicitaÃ§Ã£o.');
    if (!requestedMilli || requestedMilli <= 0n) fail(400, 'A quantidade deve ter no mÃ¡ximo trÃªs casas decimais e ser positiva.');
    if (!app.db) fail(503, 'Banco de dados indisponÃ­vel.');
    const created = await app.db.transaction(async (trx) => {
      const item = await trx('item_recebimento as i').join('recebimento as r', function () { this.on('r.id', '=', 'i.recebimento_id').andOn('r.empresa_id', '=', 'i.empresa_id'); })
        .join('agendamento_recebimento as a', function () { this.on('a.id', '=', 'r.agendamento_id').andOn('a.empresa_id', '=', 'r.empresa_id'); })
        .where({ 'r.empresa_id': actor.companyId, 'r.id': id, 'i.id': itemId }).forUpdate().first('i.quantidade_esperada','i.quantidade_recebida','r.status','a.depositante_id');
      if (!item) fail(404, 'Item de recebimento nÃ£o encontrado.');
      await requireDepositor(app, actor, String(item.depositante_id));
      if (item.status === 'concluido' || item.status === 'cancelado') fail(409, 'Recebimento encerrado.');
      if (item.quantidade_recebida === null) fail(409, 'Registre a conferÃªncia antes de solicitar a destinaÃ§Ã£o do excesso.');
      const excessMilli = quantityMilli(item.quantidade_recebida)! - quantityMilli(item.quantidade_esperada)!;
      if (excessMilli <= 0n || requestedMilli > excessMilli) fail(409, 'A quantidade solicitada ultrapassa o excesso conferido.');
      const segregated = await trx('putaway_recebimento').where({ empresa_id: actor.companyId, item_id: itemId, condicao: 'quarentena' }).sum({ quantity: 'quantidade' }).first();
      if (requestedMilli > (quantityMilli(segregated?.quantity ?? 0) ?? 0n)) fail(409, 'Enderece o excesso em quarentena antes de solicitar sua destinaÃ§Ã£o.');
      const pending = await trx('solicitacao_excesso_recebimento').where({ empresa_id: actor.companyId, item_id: itemId, status: 'solicitada' }).first('id','solicitada_por','quantidade','motivo_solicitacao');
      if (pending) {
        if (String(pending.solicitada_por) === String(actor.userId) && quantityMilli(pending.quantidade) === requestedMilli && pending.motivo_solicitacao === body.reason.trim()) {
          return { id: String(pending.id), status: 'solicitada', replayed: true };
        }
        fail(409, 'JÃ¡ existe uma solicitaÃ§Ã£o de excesso aguardando decisÃ£o.');
      }
      const active = await trx('solicitacao_excesso_recebimento').where({ empresa_id: actor.companyId, item_id: itemId }).whereIn('status', ['solicitada','marcada_para_entrega']).sum({ quantity: 'quantidade' }).first();
      const activeMilli = quantityMilli(active?.quantity ?? 0) ?? 0n;
      if (activeMilli + requestedMilli > excessMilli) fail(409, 'A quantidade ativa de solicitaÃ§Ãµes jÃ¡ cobre o excesso disponÃ­vel.');
      const [requestId] = await trx('solicitacao_excesso_recebimento').insert({ empresa_id: actor.companyId, item_id: itemId, quantidade: body.quantity, motivo_solicitacao: body.reason.trim(), solicitada_por: actor.userId });
      return { id: String(requestId), status: 'solicitada', replayed: false };
    });
    return reply.status(created.replayed ? 200 : 201).send(created);
  });

  app.post('/api/v1/recebimentos/:id/excessos/:requestId/decisao', { ...authenticated, schema: {
    params: { type: 'object', required: ['id','requestId'], properties: { id: { type: 'string', pattern: '^\\d+$' }, requestId: { type: 'string', pattern: '^\\d+$' } } },
    body: { type: 'object', additionalProperties: false, required: ['decision','reason'], properties: { decision: { type: 'string', enum: ['marcar_para_entrega','manter_segregado'] }, reason: { type: 'string', minLength: 1, maxLength: 1000 } } },
  } }, async (request) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.excesso.decidir');
    const { id, requestId } = request.params as { id: string; requestId: string };
    const body = request.body as { decision: 'marcar_para_entrega' | 'manter_segregado'; reason: string };
    if (!body.reason.trim()) fail(400, 'Informe o motivo da decisÃ£o.');
    if (!app.db) fail(503, 'Banco de dados indisponÃ­vel.');
    return app.db.transaction(async (trx) => {
      const excessRequest = await trx('solicitacao_excesso_recebimento as s').join('item_recebimento as i', function () { this.on('i.id', '=', 's.item_id').andOn('i.empresa_id', '=', 's.empresa_id'); })
        .join('recebimento as r', function () { this.on('r.id', '=', 'i.recebimento_id').andOn('r.empresa_id', '=', 'i.empresa_id'); })
        .join('agendamento_recebimento as a', function () { this.on('a.id', '=', 'r.agendamento_id').andOn('a.empresa_id', '=', 'r.empresa_id'); })
        .where({ 's.empresa_id': actor.companyId, 's.id': requestId, 'r.id': id }).forUpdate().first('s.id','s.status','s.solicitada_por','s.item_id','s.quantidade','a.depositante_id');
      if (!excessRequest) fail(404, 'SolicitaÃ§Ã£o de excesso nÃ£o encontrada.');
      await requireDepositor(app, actor, String(excessRequest.depositante_id));
      if (excessRequest.status !== 'solicitada') fail(409, 'A solicitaÃ§Ã£o jÃ¡ recebeu uma decisÃ£o.');
      if (String(excessRequest.solicitada_por) === String(actor.userId)) fail(409, 'Quem solicitou nÃ£o pode decidir a prÃ³pria destinaÃ§Ã£o.');
      const status = body.decision === 'marcar_para_entrega' ? 'marcada_para_entrega' : 'rejeitada';
      await trx('solicitacao_excesso_recebimento').where({ empresa_id: actor.companyId, id: requestId, status: 'solicitada' }).update({ status, decidida_por: actor.userId, motivo_decisao: body.reason.trim(), decidida_em: trx.fn.now(3) });
      return { id: String(requestId), itemId: String(excessRequest.item_id), quantity: Number(excessRequest.quantidade), status };
    });
  });

  app.post('/api/v1/recebimentos/:id/itens/:itemId/putaway', { ...authenticated, schema: {
    params: { type: 'object', required: ['id','itemId'], properties: { id: { type: 'string', pattern: '^\\d+$' }, itemId: { type: 'string', pattern: '^\\d+$' } } },
    headers: { type: 'object', required: ['idempotency-key'], properties: { 'idempotency-key': { type: 'string', format: 'uuid' } } },
    body: { type: 'object', additionalProperties: false, required: ['addressId','quantity','condition'], properties: { addressId: { type: 'string', pattern: '^\\d+$' }, quantity: { type: 'number', exclusiveMinimum: 0 }, condition: { type: 'string', enum: ['disponivel','quarentena','avariado','vencido','outro'] }, reason: { type: 'string', maxLength: 1000 } } },
  } }, async (request) => {
    const actor = actorOf(request as ActorRequest); await requirePermission(app, actor, 'wms.recebimento.executar');
    const { id, itemId } = request.params as { id: string; itemId: string };
    const operationId = request.headers['idempotency-key'] as string;
    const body = request.body as { addressId: string; quantity: number; condition: 'disponivel' | 'quarentena' | 'avariado' | 'vencido' | 'outro'; reason?: string };
    if (!app.db) fail(503, 'Banco de dados indisponível.');
    return app.db.transaction(async (trx) => {
      const item = await trx('item_recebimento as i').join('recebimento as r', function () { this.on('r.id', '=', 'i.recebimento_id').andOn('r.empresa_id', '=', 'i.empresa_id'); })
        .join('agendamento_recebimento as a', function () { this.on('a.id', '=', 'r.agendamento_id').andOn('a.empresa_id', '=', 'r.empresa_id'); })
        .join('produto as p', 'p.id', 'i.produto_id').where({ 'i.empresa_id': actor.companyId, 'i.id': itemId, 'r.id': id })
        .forUpdate().first('i.*','r.status as receipt_status','a.depositante_id','a.armazem_id','p.controla_lote','p.controla_validade','p.controla_serie','p.unidade_base');
      if (!item) fail(404, 'Item de recebimento não encontrado.');
      await requireDepositor(app, actor, String(item.depositante_id));
      if (!item.quantidade_recebida || Number(item.quantidade_recebida) <= 0) fail(409, 'Registre a conferência antes do putaway.');
      if (item.receipt_status === 'concluido' || item.receipt_status === 'cancelado') fail(409, 'Recebimento encerrado.');
      const payload = JSON.stringify({ itemId, addressId: body.addressId, quantity: body.quantity, condition: body.condition, reason: body.reason ?? null });
      const payloadHash = createHash('sha256').update(payload).digest();
      const previous = await trx('putaway_recebimento').where({ empresa_id: actor.companyId, operacao_id: operationId }).first('payload_sha256','movimento_id');
      if (previous) {
        if (!Buffer.from(previous.payload_sha256).equals(payloadHash)) fail(409, 'Chave de idempotência reutilizada com dados diferentes.');
        return { status: 'registrado', replayed: true, movementId: String(previous.movimento_id) };
      }
      const already = await trx('putaway_recebimento').where({ empresa_id: actor.companyId, item_id: itemId }).sum({ quantity: 'quantidade' }).first();
      if (Number(already?.quantity ?? 0) + body.quantity > Number(item.quantidade_recebida)) fail(409, 'A quantidade endereçada ultrapassa o total conferido.');
      const available = await trx('putaway_recebimento').where({ empresa_id: actor.companyId, item_id: itemId, condicao: 'disponivel' }).sum({ quantity: 'quantidade' }).first();
      if (body.condition === 'disponivel' && Number(available?.quantity ?? 0) + body.quantity > Number(item.quantidade_esperada)) fail(409, 'O excesso permanece segregado até autorização do supervisor.');
      if (body.condition !== 'disponivel' && !body.reason?.trim()) fail(400, 'Informe o motivo da segregação ou bloqueio.');
      const address = await trx('endereco as e').join('area as ar', function () { this.on('ar.id', '=', 'e.area_id').andOn('ar.armazem_id', '=', 'e.armazem_id'); })
        .where({ 'e.id': body.addressId, 'e.armazem_id': item.armazem_id, 'e.status': 'ativo' }).first('e.id','e.tipo as addressType','ar.tipo as areaType');
      if (!address) fail(400, 'Endereço inativo ou fora do armazém do recebimento.');
      if (body.condition === 'disponivel' && (address.areaType !== 'armazenagem' || address.addressType !== 'posicao')) fail(409, 'Estoque disponível exige endereço de armazenagem ativo.');
      if (body.condition !== 'disponivel' && address.areaType !== 'quarentena') fail(409, 'Produto bloqueado deve ir para área de quarentena configurada.');
      let lotId: string | null = null;
      if (item.controla_lote && !item.lote) fail(409, 'Este produto exige lote.');
      if (item.controla_validade && !item.validade) fail(409, 'Este produto exige validade.');
      if (item.validade && !item.lote) fail(409, 'Validade exige identificação de lote.');
      if (item.lote) {
        await trx('lote').insert({ empresa_id: actor.companyId, depositante_id: item.depositante_id, produto_id: item.produto_id, codigo: item.lote, valido_ate: item.validade ?? null }).onConflict(['produto_id','codigo']).ignore();
        const lot = await trx('lote').where({ produto_id: item.produto_id, codigo: item.lote }).first('id','valido_ate');
        const storedExpiry = lot.valido_ate instanceof Date ? lot.valido_ate.toISOString().slice(0, 10) : lot.valido_ate;
        if (item.validade && storedExpiry && String(storedExpiry).slice(0, 10) !== String(item.validade).slice(0, 10)) fail(409, 'A validade diverge do lote já cadastrado.');
        lotId = String(lot.id);
      }
      let serialId: string | null = null;
      if (item.controla_serie) {
        if (!item.numero_serie || !lotId || Number(item.quantidade_recebida) !== 1 || body.quantity !== 1) fail(409, 'Produto serializado exige lote, número de série e quantidade 1.');
        const existingSerial = await trx('numero_serie').where({ produto_id: item.produto_id, codigo: item.numero_serie }).first('id');
        if (existingSerial) fail(409, 'Número de série já registrado.');
        const [createdSerialId] = await trx('numero_serie').insert({ empresa_id: actor.companyId, depositante_id: item.depositante_id, produto_id: item.produto_id, lote_id: lotId, codigo: item.numero_serie });
        serialId = String(createdSerialId);
      }
      await trx('saldo_estoque').insert({ empresa_id: actor.companyId, depositante_id: item.depositante_id, armazem_id: item.armazem_id, endereco_id: body.addressId, produto_id: item.produto_id, lote_id: lotId, serie_id: serialId, condicao: body.condition, quantidade_fisica: body.quantity })
        .onConflict(['depositante_id','endereco_id','produto_id','lote_chave','serie_chave','condicao']).merge({ quantidade_fisica: trx.raw('`quantidade_fisica` + VALUES(`quantidade_fisica`)'), versao: trx.raw('`versao` + 1') });
      const saldoQuery = trx('saldo_estoque').where({ depositante_id: item.depositante_id, endereco_id: body.addressId, produto_id: item.produto_id, condicao: body.condition });
      if (lotId) saldoQuery.where('lote_id', lotId); else saldoQuery.whereNull('lote_id');
      if (serialId) saldoQuery.where('serie_id', serialId); else saldoQuery.whereNull('serie_id');
      const saldo = await saldoQuery.first('id');
      if (!saldo) fail(500, 'Não foi possível identificar o saldo após o putaway.');
      const [movementId] = await trx('movimento_estoque').insert({ empresa_id: actor.companyId, tipo: 'entrada', operacao_id: randomUUID(), payload_sha256: payloadHash, origem_tipo: 'putaway', origem_id: itemId, ator_usuario_id: actor.userId, motivo: body.reason ?? 'Putaway de recebimento' });
      await trx('movimento_estoque_item').insert({ empresa_id: actor.companyId, movimento_id: movementId, saldo_id: saldo.id, direcao: 'entrada', quantidade: body.quantity, unidade: item.unidade_base });
      await trx('putaway_recebimento').insert({ empresa_id: actor.companyId, item_id: itemId, saldo_id: saldo.id, movimento_id: movementId, operacao_id: operationId, payload_sha256: payloadHash, quantidade: body.quantity, condicao: body.condition, ator_usuario_id: actor.userId });
      return { status: 'registrado', movementId: String(movementId), saldoId: String(saldo.id), stockUpdated: true, blocked: body.condition !== 'disponivel' };
    });
  });
}
