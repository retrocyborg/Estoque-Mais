import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import test from 'node:test';
import { hashPassword } from '../src/auth/crypto.js';
import { buildApp } from '../src/app.js';
import { readDatabaseConfig } from '../src/db/config.js';
import { createDatabase } from '../src/db/knex.js';

test('receiving API schedules, counts, segregates excess, posts stock once, and closes', {
  skip: process.env.MYSQL_WMS_TESTS !== '1',
}, async () => {
  const config = readDatabaseConfig();
  assert.ok(config, 'Set DB_* variables for an explicitly isolated MySQL schema.');
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(config.host), 'Integration tests require loopback MySQL.');
  assert.match(config.database, /^estoque_mais_codex_test_[a-z0-9_]+$/i, 'Refusing to run outside a disposable test schema.');
  const secret = process.env.AUTH_RATE_LIMIT_SECRET;
  assert.ok(secret && /^[A-Za-z0-9_-]{43}$/.test(secret), 'Set a temporary 32-byte AUTH_RATE_LIMIT_SECRET.');

  const database = createDatabase(config);
  const cnpj = String(randomInt(10_000_000_000_000, 99_999_999_999_999));
  const suffix = randomUUID().replaceAll('-', '').slice(0, 18);
  const email = `${suffix}@wms-integration.invalid`;
  const password = 'Temporary-wms-integration-password-2026!';
  const previousDemoMode = process.env.AUTH_DEMO_MODE;
  process.env.AUTH_DEMO_MODE = 'false';
  const app = buildApp({ host: '127.0.0.1', port: 3001, nodeEnv: 'development' }, database);

  try {
    const [companyId] = await database('empresa').insert({ razao_social: `WMS disposable ${suffix}`, cnpj });
    const [depositorId] = await database('depositante').insert({ empresa_id: companyId, razao_social: `Depositor ${suffix}` });
    const [warehouseId] = await database('armazem').insert({ empresa_id: companyId, codigo: `WMS-${suffix}`, nome: 'Test warehouse' });
    await database('depositante_armazem').insert({ empresa_id: companyId, depositante_id: depositorId, armazem_id: warehouseId });
    const [areaId] = await database('area').insert({ armazem_id: warehouseId, codigo: `AREA-${suffix}`, nome: 'Storage', tipo: 'armazenagem' });
    const [addressId] = await database('endereco').insert({ armazem_id: warehouseId, area_id: areaId, codigo: `BIN-${suffix}`, tipo: 'posicao' });
    const [quarantineAreaId] = await database('area').insert({ armazem_id: warehouseId, codigo: `QUAR-${suffix}`, nome: 'Quarantine', tipo: 'quarentena' });
    const [quarantineAddressId] = await database('endereco').insert({ armazem_id: warehouseId, area_id: quarantineAreaId, codigo: `Q-${suffix}`, tipo: 'posicao' });
    const [productId] = await database('produto').insert({ empresa_id: companyId, depositante_id: depositorId, sku: `SKU-${suffix}`, descricao: 'Disposable WMS test item', unidade_base: 'un' });
    const [userId] = await database('usuario').insert({
      empresa_id: companyId, nome: 'WMS integration user', email, email_normalizado: email,
      senha_hash: await hashPassword(password), status: 'ativo', troca_senha_obrigatoria: 0,
    });
    const [profileId] = await database('perfil').insert({ empresa_id: companyId, nome: `WMS ${suffix}`, status: 'ativo' });
    const permissions = await database('permissao').whereIn('codigo', ['wms.agendamento.gerenciar','wms.recebimento.executar','wms.estoque.consultar','wms.excesso.solicitar','wms.excesso.decidir','wms.divergencia.tratar']).select('id');
    assert.equal(permissions.length, 6);
    await database('perfil_permissao').insert(permissions.map(({ id }) => ({ empresa_id: companyId, perfil_id: profileId, permissao_id: id })));
    await database('usuario_perfil').insert({ empresa_id: companyId, usuario_id: userId, perfil_id: profileId });
    await database('usuario_depositante').insert({ empresa_id: companyId, usuario_id: userId, depositante_id: depositorId, status: 'ativo' });

    const supervisorEmail = `supervisor-${suffix}@wms-integration.invalid`;
    const [supervisorId] = await database('usuario').insert({
      empresa_id: companyId, nome: 'WMS supervisor', email: supervisorEmail, email_normalizado: supervisorEmail,
      senha_hash: await hashPassword(password), status: 'ativo', troca_senha_obrigatoria: 0,
    });
    const [supervisorProfileId] = await database('perfil').insert({ empresa_id: companyId, nome: `Supervisor ${suffix}`, status: 'ativo' });
    const supervisorPermission = await database('permissao').where({ codigo: 'wms.excesso.decidir' }).first('id');
    await database('perfil_permissao').insert({ empresa_id: companyId, perfil_id: supervisorProfileId, permissao_id: supervisorPermission.id });
    await database('usuario_perfil').insert({ empresa_id: companyId, usuario_id: supervisorId, perfil_id: supervisorProfileId });
    await database('usuario_depositante').insert({ empresa_id: companyId, usuario_id: supervisorId, depositante_id: depositorId, status: 'ativo' });

    const conferenteEmail = `conferente-${suffix}@wms-integration.invalid`;
    const [conferenteId] = await database('usuario').insert({
      empresa_id: companyId, nome: 'WMS conferente', email: conferenteEmail, email_normalizado: conferenteEmail,
      senha_hash: await hashPassword(password), status: 'ativo', troca_senha_obrigatoria: 0,
    });
    const [conferenteProfileId] = await database('perfil').insert({ empresa_id: companyId, nome: `Conferente ${suffix}`, status: 'ativo' });
    const conferentePermissions = await database('permissao').whereIn('codigo', ['wms.recebimento.executar','wms.divergencia.registrar_decisao']).select('id');
    await database('perfil_permissao').insert(conferentePermissions.map(({ id }) => ({ empresa_id: companyId, perfil_id: conferenteProfileId, permissao_id: id })));
    await database('usuario_perfil').insert({ empresa_id: companyId, usuario_id: conferenteId, perfil_id: conferenteProfileId });
    await database('usuario_depositante').insert({ empresa_id: companyId, usuario_id: conferenteId, depositante_id: depositorId, status: 'ativo' });

    const adminEmail = `admin-${suffix}@wms-integration.invalid`;
    const [adminId] = await database('usuario').insert({
      empresa_id: companyId, nome: 'WMS administrator only', email: adminEmail, email_normalizado: adminEmail,
      senha_hash: await hashPassword(password), status: 'ativo', troca_senha_obrigatoria: 0,
    });
    const [adminProfileId] = await database('perfil').insert({ empresa_id: companyId, nome: `Admin ${suffix}`, status: 'ativo' });
    const adminPermission = await database('permissao').where({ codigo: 'usuarios.gerenciar' }).first('id');
    await database('perfil_permissao').insert({ empresa_id: companyId, perfil_id: adminProfileId, permissao_id: adminPermission.id });
    await database('usuario_perfil').insert({ empresa_id: companyId, usuario_id: adminId, perfil_id: adminProfileId });

    const login = await app.inject({
      method: 'POST', url: '/api/v1/auth/login', remoteAddress: '127.0.0.1',
      payload: { cnpj, email, password },
    });
    assert.equal(login.statusCode, 200, login.body);
    const token = login.json().accessToken as string;
    const auth = { authorization: `Bearer ${token}` };
    const supervisorLogin = await app.inject({ method: 'POST', url: '/api/v1/auth/login', remoteAddress: '127.0.0.1', payload: { cnpj, email: supervisorEmail, password } });
    assert.equal(supervisorLogin.statusCode, 200, supervisorLogin.body);
    const supervisorAuth = { authorization: `Bearer ${supervisorLogin.json().accessToken as string}` };
    const conferenteLogin = await app.inject({ method: 'POST', url: '/api/v1/auth/login', remoteAddress: '127.0.0.1', payload: { cnpj, email: conferenteEmail, password } });
    assert.equal(conferenteLogin.statusCode, 200, conferenteLogin.body);
    const conferenteAuth = { authorization: `Bearer ${conferenteLogin.json().accessToken as string}` };
    const adminLogin = await app.inject({ method: 'POST', url: '/api/v1/auth/login', remoteAddress: '127.0.0.1', payload: { cnpj, email: adminEmail, password } });
    assert.equal(adminLogin.statusCode, 200, adminLogin.body);
    const adminAuth = { authorization: `Bearer ${adminLogin.json().accessToken as string}` };
    const operatorCapabilities = await app.inject({ method: 'GET', url: '/api/v1/wms/capabilities', headers: auth });
    assert.deepEqual(operatorCapabilities.json(), { canRequestExcessDisposition: true, canDecideExcessDisposition: true, canTreatDiscrepancies: true, canRecordDepositorDecision: false });
    const supervisorCapabilities = await app.inject({ method: 'GET', url: '/api/v1/wms/capabilities', headers: supervisorAuth });
    assert.deepEqual(supervisorCapabilities.json(), { canRequestExcessDisposition: false, canDecideExcessDisposition: true, canTreatDiscrepancies: false, canRecordDepositorDecision: false });
    const conferenteCapabilities = await app.inject({ method: 'GET', url: '/api/v1/wms/capabilities', headers: conferenteAuth });
    assert.deepEqual(conferenteCapabilities.json(), { canRequestExcessDisposition: false, canDecideExcessDisposition: false, canTreatDiscrepancies: false, canRecordDepositorDecision: true });
    const adminCapabilities = await app.inject({ method: 'GET', url: '/api/v1/wms/capabilities', headers: adminAuth });
    assert.deepEqual(adminCapabilities.json(), { canRequestExcessDisposition: false, canDecideExcessDisposition: false, canTreatDiscrepancies: false, canRecordDepositorDecision: false });
    const depositors = await app.inject({ method: 'GET', url: '/api/v1/wms/depositantes', headers: auth });
    assert.equal(depositors.statusCode, 200, depositors.body);
    assert.ok(depositors.json().items.some((row: { id: string }) => row.id === String(depositorId)));
    const warehouses = await app.inject({ method: 'GET', url: `/api/v1/wms/armazens?depositorId=${depositorId}`, headers: auth });
    assert.equal(warehouses.statusCode, 200, warehouses.body);
    const products = await app.inject({ method: 'GET', url: `/api/v1/wms/produtos?depositorId=${depositorId}`, headers: auth });
    assert.equal(products.statusCode, 200, products.body);
    assert.equal(products.json().items[0].controlsLot, true);
    assert.equal(products.json().items[0].controlsExpiry, false);
    const addresses = await app.inject({ method: 'GET', url: `/api/v1/wms/enderecos?depositorId=${depositorId}&warehouseId=${warehouseId}`, headers: auth });
    assert.equal(addresses.statusCode, 200, addresses.body);
    assert.ok(addresses.json().items.some((row: { id: string }) => row.id === String(addressId)));
    const startsAt = new Date(Date.now() + 60 * 60_000).toISOString();
    const endsAt = new Date(Date.now() + 2 * 60 * 60_000).toISOString();

    const scheduled = await app.inject({
      method: 'POST', url: '/api/v1/agendamentos', headers: auth,
      payload: { depositorId: String(depositorId), warehouseId: String(warehouseId), startsAt, endsAt, timeZone: 'America/Sao_Paulo', invoices: [{ reference: `NF-${suffix}` }], proof: { reference: `proof-${suffix}` } },
    });
    assert.equal(scheduled.statusCode, 201, scheduled.body);
    const appointmentId = scheduled.json().id as string;

    const rejectedMissingLot = await app.inject({
      method: 'POST', url: `/api/v1/agendamentos/${appointmentId}/recebimento`, headers: auth,
      payload: { items: [{ productId: String(productId), expectedQuantity: 5, unit: 'un' }] },
    });
    assert.equal(rejectedMissingLot.statusCode, 400, rejectedMissingLot.body);

    const started = await app.inject({
      method: 'POST', url: `/api/v1/agendamentos/${appointmentId}/recebimento`, headers: auth,
      payload: { items: [{ productId: String(productId), expectedQuantity: 5, unit: 'un', lot: `LOT-${suffix}` }] },
    });
    assert.equal(started.statusCode, 201, started.body);
    const receiptId = started.json().id as string;
    const details = await app.inject({ method: 'GET', url: `/api/v1/recebimentos/${receiptId}`, headers: auth });
    assert.equal(details.statusCode, 200, details.body);
    const itemId = details.json().items[0].id as string;

    const countKey = randomUUID();
    const countPayload = { quantity: 7, note: 'Excesso do cenário sintético.' };
    const count = await app.inject({
      method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/conferencia`, headers: { ...auth, 'idempotency-key': countKey },
      payload: countPayload,
    });
    assert.equal(count.statusCode, 200, count.body);
    assert.deepEqual(count.json().discrepancies, ['EXCESSO_QUANTIDADE']);
    const replayCount = await app.inject({ method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/conferencia`, headers: { ...auth, 'idempotency-key': countKey }, payload: countPayload });
    assert.equal(replayCount.statusCode, 200, replayCount.body);
    assert.equal(replayCount.json().replayed, true);
    const conflictingCount = await app.inject({ method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/conferencia`, headers: { ...auth, 'idempotency-key': countKey }, payload: { quantity: 6 } });
    assert.equal(conflictingCount.statusCode, 409, conflictingCount.body);
    const countedDetails = await app.inject({ method: 'GET', url: `/api/v1/recebimentos/${receiptId}`, headers: auth });
    assert.equal(countedDetails.statusCode, 200, countedDetails.body);
    assert.equal(countedDetails.json().items[0].countHistory.length, 1);
    assert.equal(Number(countedDetails.json().items[0].countHistory[0].quantity), 7);
    const discrepancyId = countedDetails.json().items[0].discrepancyRecords[0].id as string;
    const treatment = await app.inject({ method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/divergencias/${discrepancyId}/tratativas`, headers: auth, payload: { eventType: 'contato_depositante', note: 'Depositante contatado pelo canal autorizado.', evidenceReference: 'ticket-ficticio-001' } });
    assert.equal(treatment.statusCode, 201, treatment.body);
    const waiting = await app.inject({ method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/divergencias/${discrepancyId}/tratativas`, headers: auth, payload: { eventType: 'aguardando_retorno', note: 'Aguardando retorno formal.' } });
    assert.equal(waiting.statusCode, 201, waiting.body);
    const unauthorizedDecision = await app.inject({ method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/divergencias/${discrepancyId}/decisoes-depositante`, headers: auth, payload: { representative: 'Representante Fictício', decision: 'Manter segregado até análise.', decisionReceivedAt: new Date().toISOString(), evidenceReference: 'email-ficticio-001' } });
    assert.equal(unauthorizedDecision.statusCode, 403, unauthorizedDecision.body);
    const missingEvidence = await app.inject({ method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/divergencias/${discrepancyId}/decisoes-depositante`, headers: conferenteAuth, payload: { representative: 'Representante Fictício', decision: 'Manter segregado até análise.', decisionReceivedAt: new Date().toISOString() } });
    assert.equal(missingEvidence.statusCode, 400, missingEvidence.body);
    const depositorDecision = await app.inject({ method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/divergencias/${discrepancyId}/decisoes-depositante`, headers: conferenteAuth, payload: { representative: 'Representante Fictício', decision: 'Manter segregado até análise.', decisionReceivedAt: new Date().toISOString(), evidenceReference: 'email-ficticio-001' } });
    assert.equal(depositorDecision.statusCode, 201, depositorDecision.body);
    assert.equal(depositorDecision.json().stockChanged, false);
    const treatedDetails = await app.inject({ method: 'GET', url: `/api/v1/recebimentos/${receiptId}`, headers: auth });
    const treatmentHistory = treatedDetails.json().items[0].discrepancyRecords[0].treatmentHistory;
    assert.deepEqual(treatmentHistory.map((entry: { eventType: string }) => entry.eventType), ['contato_depositante','aguardando_retorno','decisao_depositante']);
    assert.equal(treatmentHistory[2].depositorRepresentative, 'Representante Fictício');

    const operationKey = randomUUID();
    const rejectedAvailable = await app.inject({
      method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/putaway`, headers: { ...auth, 'idempotency-key': operationKey },
      payload: { addressId: String(addressId), quantity: 7, condition: 'disponivel' },
    });
    assert.equal(rejectedAvailable.statusCode, 409, rejectedAvailable.body);

    const wrongDestination = await app.inject({
      method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/putaway`, headers: { ...auth, 'idempotency-key': randomUUID() },
      payload: { addressId: String(addressId), quantity: 7, condition: 'quarentena', reason: 'Must require quarantine area.' },
    });
    assert.equal(wrongDestination.statusCode, 409, wrongDestination.body);

    const putawayKey = randomUUID();
    const putawayPayload = { addressId: String(quarantineAddressId), quantity: 7, condition: 'quarentena', reason: 'Excesso do teste; manter segregado.' };
    const putaway = await app.inject({
      method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/putaway`, headers: { ...auth, 'idempotency-key': putawayKey }, payload: putawayPayload,
    });
    assert.equal(putaway.statusCode, 200, putaway.body);
    assert.equal(putaway.json().blocked, true);
    const replay = await app.inject({
      method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/putaway`, headers: { ...auth, 'idempotency-key': putawayKey }, payload: putawayPayload,
    });
    assert.equal(replay.statusCode, 200, replay.body);
    assert.equal(replay.json().replayed, true);
    assert.equal(await database('saldo_estoque').where({ empresa_id: companyId, depositante_id: depositorId, produto_id: productId }).sum({ quantity: 'quantidade_fisica' }).then((rows) => Number(rows[0]?.quantity)), 7);

    const excessRequest = await app.inject({ method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/excessos`, headers: auth, payload: { quantity: 2, reason: 'Solicitação do depositante para destinação do excesso.' } });
    assert.equal(excessRequest.statusCode, 201, excessRequest.body);
    const excessRequestId = excessRequest.json().id as string;
    const excessRequestReplay = await app.inject({ method: 'POST', url: `/api/v1/recebimentos/${receiptId}/itens/${itemId}/excessos`, headers: auth, payload: { quantity: 2, reason: 'Solicitação do depositante para destinação do excesso.' } });
    assert.equal(excessRequestReplay.statusCode, 200, excessRequestReplay.body);
    assert.equal(excessRequestReplay.json().replayed, true);
    assert.equal(excessRequestReplay.json().id, excessRequestId);
    const selfDecision = await app.inject({ method: 'POST', url: `/api/v1/recebimentos/${receiptId}/excessos/${excessRequestId}/decisao`, headers: auth, payload: { decision: 'marcar_para_entrega', reason: 'Autoaprovação inválida.' } });
    assert.equal(selfDecision.statusCode, 409, selfDecision.body);
    const decision = await app.inject({ method: 'POST', url: `/api/v1/recebimentos/${receiptId}/excessos/${excessRequestId}/decisao`, headers: supervisorAuth, payload: { decision: 'marcar_para_entrega', reason: 'Autorizado para entrega em fluxo separado.' } });
    assert.equal(decision.statusCode, 200, decision.body);
    assert.equal(decision.json().status, 'marcada_para_entrega');
    assert.equal(await database('saldo_estoque').where({ empresa_id: companyId, depositante_id: depositorId, produto_id: productId }).sum({ quantity: 'quantidade_fisica' }).then((rows) => Number(rows[0]?.quantity)), 7);
    const duplicateDecision = await app.inject({ method: 'POST', url: `/api/v1/recebimentos/${receiptId}/excessos/${excessRequestId}/decisao`, headers: supervisorAuth, payload: { decision: 'marcar_para_entrega', reason: 'Repetição.' } });
    assert.equal(duplicateDecision.statusCode, 409, duplicateDecision.body);

    const completionKey = randomUUID();
    const completed = await app.inject({
      method: 'POST', url: `/api/v1/recebimentos/${receiptId}/confirmacao`, headers: { ...auth, 'idempotency-key': completionKey }, payload: {},
    });
    assert.equal(completed.statusCode, 200, completed.body);
    const completedReplay = await app.inject({
      method: 'POST', url: `/api/v1/recebimentos/${receiptId}/confirmacao`, headers: { ...auth, 'idempotency-key': completionKey }, payload: {},
    });
    assert.equal(completedReplay.statusCode, 200, completedReplay.body);
    assert.equal(completedReplay.json().replayed, true);

    const balances = await app.inject({ method: 'GET', url: `/api/v1/saldos?depositorId=${depositorId}`, headers: auth });
    assert.equal(balances.statusCode, 200, balances.body);
    assert.equal(balances.json().items[0].condition, 'quarentena');
    assert.equal(Number(balances.json().items[0].physicalQuantity), 7);
  } finally {
    await app.close();
    if (previousDemoMode === undefined) delete process.env.AUTH_DEMO_MODE;
    else process.env.AUTH_DEMO_MODE = previousDemoMode;
  }
});
