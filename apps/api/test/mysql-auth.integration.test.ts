import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import test from 'node:test';
import { createFingerprint, hashPassword } from '../src/auth/crypto.js';
import { buildApp } from '../src/app.js';
import { readDatabaseConfig } from '../src/db/config.js';
import { createDatabase } from '../src/db/knex.js';

test('MySQL serializes simultaneous logins and enforces the active-session limit', {
  skip: process.env.MYSQL_AUTH_TESTS !== '1',
}, async () => {
  const config = readDatabaseConfig();
  assert.ok(config, 'Set DB_* variables for an explicitly isolated MySQL schema.');
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(config.host), 'Integration tests require loopback MySQL.');
  assert.match(config.database, /^estoque_mais_codex_test_[a-z0-9_]+$/i, 'Refusing to run outside a disposable test schema.');

  const secret = process.env.AUTH_RATE_LIMIT_SECRET;
  assert.ok(secret && /^[A-Za-z0-9_-]{43}$/.test(secret), 'Set a temporary 32-byte AUTH_RATE_LIMIT_SECRET.');
  const database = createDatabase(config);
  const secretBytes = Buffer.from(secret, 'base64url');
  const cnpj = String(randomInt(10_000_000_000_000, 99_999_999_999_999));
  const email = `${randomUUID()}@integration.invalid`;
  const password = 'Integration-test-password-2026!';
  const newPassword = 'New-integration-password-2026!';
  const previousDemoMode = process.env.AUTH_DEMO_MODE;
  process.env.AUTH_DEMO_MODE = 'false';
  let companyId: string | undefined;
  let userId: string | undefined;
  let app: ReturnType<typeof buildApp> | undefined;

  try {
    const [company] = await database('empresa').insert({ razao_social: 'Codex disposable integration test', cnpj });
    companyId = String(company);
    const [user] = await database('usuario').insert({
      empresa_id: company,
      nome: 'Temporary integration user',
      email,
      email_normalizado: email,
      senha_hash: await hashPassword(password),
      status: 'ativo',
      troca_senha_obrigatoria: 1,
    });
    userId = String(user);

    app = buildApp({ host: '127.0.0.1', port: 3001, nodeEnv: 'development' }, database);
    const sessions = await Promise.all(Array.from({ length: 8 }, (_, index) => app!.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      remoteAddress: '127.0.0.1',
      payload: { cnpj, email, password, deviceLabel: `integration-${index}` },
    })));
    for (const response of sessions) {
      assert.equal(response.statusCode, 200);
      assert.equal(response.json().identity.mustChangePassword, true);
    }

    const activeSessions = await database('sessao_usuario')
      .select('id')
      .where({ empresa_id: company, usuario_id: user })
      .whereNull('revogada_em')
      .where('expira_inatividade_em', '>', new Date())
      .where('expira_absoluta_em', '>', new Date()) as Array<{ id: number | string }>;

    assert.equal(activeSessions.length, 3);
    const latestActiveId = String(activeSessions[0]!.id);
    const activeLogin = sessions.map((response) => response.json()).find((login) => login.identity.sessionId === latestActiveId);
    assert.ok(activeLogin);

    const changePassword = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/password/change',
      remoteAddress: '127.0.0.1',
      headers: { authorization: `Bearer ${activeLogin.accessToken}` },
      payload: { currentPassword: password, newPassword },
    });
    assert.equal(changePassword.statusCode, 204);

    const currentSession = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/session',
      remoteAddress: '127.0.0.1',
      headers: { authorization: `Bearer ${activeLogin.accessToken}` },
    });
    assert.equal(currentSession.statusCode, 200);
    assert.equal(currentSession.json().identity.mustChangePassword, false);
    const sessionsAfterPasswordChange = await database('sessao_usuario')
      .where({ empresa_id: company, usuario_id: user })
      .whereNull('revogada_em').count<{ count: string }[]>({ count: '*' }).first();
    assert.equal(Number(sessionsAfterPasswordChange?.count), 1);

    const oldPasswordLogin = await app.inject({
      method: 'POST', url: '/api/v1/auth/login', remoteAddress: '127.0.0.1',
      payload: { cnpj, email, password },
    });
    assert.equal(oldPasswordLogin.statusCode, 401);
    const newPasswordLogin = await app.inject({
      method: 'POST', url: '/api/v1/auth/login', remoteAddress: '127.0.0.1',
      payload: { cnpj, email, password: newPassword },
    });
    assert.equal(newPasswordLogin.statusCode, 200);
    assert.equal(newPasswordLogin.json().identity.mustChangePassword, false);
  } finally {
    if (companyId) {
      await database('evento_autenticacao').where({ empresa_id: companyId }).del();
      await database('sessao_usuario').where({ empresa_id: companyId }).del();
      if (userId) await database('usuario').where({ empresa_id: companyId, id: userId }).del();
      await database('empresa').where({ id: companyId }).del();
    }
    const accountLimiter = createFingerprint(secretBytes, `conta:${cnpj}:${email}`);
    const ipLimiter = createFingerprint(secretBytes, 'ip:127.0.0.1');
    await database('auth_login_limiter').where({ escopo: 'conta', chave_hash: accountLimiter }).del();
    await database('auth_login_limiter').where({ escopo: 'ip', chave_hash: ipLimiter }).del();
    try {
      if (app) await app.close();
      else await database.destroy();
    } finally {
      if (previousDemoMode === undefined) delete process.env.AUTH_DEMO_MODE;
      else process.env.AUTH_DEMO_MODE = previousDemoMode;
    }
  }
});
