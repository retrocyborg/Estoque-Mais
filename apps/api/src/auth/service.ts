import { randomUUID } from 'node:crypto';
import type { Knex } from 'knex';
import { createFingerprint, createSessionToken, hashPassword, hashSessionToken, isPasswordBlocklisted, normalizePassword, validatePassword, verifyPassword } from './crypto.js';

const IDLE_MS = 30 * 60 * 1000;
const ABSOLUTE_MS = 12 * 60 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ACTIVE_SESSIONS = 3;

export type AuthIdentity = {
  userId: string;
  companyId: string;
  sessionId: string;
  email: string;
  name: string;
  mustChangePassword: boolean;
  idleExpiresAt: Date;
  absoluteExpiresAt: Date;
};

export class AuthServiceError extends Error {
  constructor(
    readonly statusCode: 400 | 401 | 403 | 404 | 409 | 429 | 503,
    readonly code: 'AUTHENTICATION_FAILED' | 'RATE_LIMITED' | 'INVALID_PASSWORD' | 'AUTH_UNAVAILABLE' | 'USER_CONFLICT' | 'FORBIDDEN' | 'NOT_FOUND',
    message: string,
  ) {
    super(message);
    this.name = 'AuthServiceError';
  }
}

type LoginInput = {
  cnpj: string;
  email: string;
  password: string;
  deviceLabel?: string;
  ip: string;
  requestId: string;
};

type LoginResult = {
  accessToken: string;
  tokenType: 'Bearer';
  idleExpiresAt: string;
  absoluteExpiresAt: string;
  identity: Omit<AuthIdentity, 'idleExpiresAt' | 'absoluteExpiresAt' | 'sessionId'> & { sessionId: string };
};

type LimiterKey = { scope: 'conta' | 'ip'; hash: Buffer; limit: number };

function minutesAfter(date: Date, milliseconds: number): Date {
  return new Date(date.getTime() + milliseconds);
}

function asDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function normalizeEmail(email: string): string {
  return email.trim().normalize('NFC').toLowerCase();
}

function normalizeCnpj(cnpj: string): string {
  return cnpj.replace(/\D/g, '');
}

export class AuthService {
  private lastLimiterCleanup = 0;

  constructor(private readonly database: Knex, private readonly rateLimitSecret: Buffer) {}

  async login(input: LoginInput): Promise<LoginResult> {
    const cnpj = normalizeCnpj(input.cnpj);
    const email = normalizeEmail(input.email);
    const password = normalizePassword(input.password);
    if (!/^\d{14}$/.test(cnpj) || !email || !validatePassword(password)) {
      throw new AuthServiceError(400, 'INVALID_PASSWORD', 'Os dados de autenticaÃ§Ã£o sÃ£o invÃ¡lidos.');
    }

    const accountFingerprint = createFingerprint(this.rateLimitSecret, `conta:${cnpj}:${email}`);
    const ipFingerprint = createFingerprint(this.rateLimitSecret, `ip:${input.ip}`);
    const limiterKeys: LimiterKey[] = [
      { scope: 'conta', hash: accountFingerprint, limit: 5 },
      { scope: 'ip', hash: ipFingerprint, limit: 20 },
    ];
    await this.cleanupLimiters();
    await this.assertNotRateLimited(limiterKeys);

    const company = await this.database('empresa')
      .select('id')
      .where({ cnpj, status: 'ativo' })
      .first() as { id: string } | undefined;
    const user = company
      ? await this.database('usuario').select('id', 'empresa_id', 'nome', 'email', 'senha_hash', 'status', 'troca_senha_obrigatoria')
        .where({ empresa_id: company.id, email_normalizado: email })
        .first() as {
          id: string; empresa_id: string; nome: string; email: string; senha_hash: string;
          status: string; troca_senha_obrigatoria: number | boolean;
        } | undefined
      : undefined;

    const passwordValid = user
      ? await verifyPassword(password, user.senha_hash)
      : await this.performDummyPasswordWork(password);
    if (!company || !user || user.status !== 'ativo' || !passwordValid) {
      await this.recordFailure(limiterKeys);
      await this.recordAuthEvent({
        companyId: company?.id,
        userId: user?.status === 'ativo' ? user.id : undefined,
        action: 'login', result: 'falha', fingerprint: accountFingerprint, requestId: input.requestId,
      });
      throw new AuthServiceError(401, 'AUTHENTICATION_FAILED', 'NÃ£o foi possÃ­vel autenticar. Confira os dados ou procure o administrador.');
    }

    await this.clearLimiters(limiterKeys);
    const accessToken = createSessionToken();
    const now = new Date();
    const idleExpiresAt = minutesAfter(now, IDLE_MS);
    const absoluteExpiresAt = minutesAfter(now, ABSOLUTE_MS);
    const sessionId = await this.database.transaction(async (trx) => {
      // Serialize logins per account before counting active sessions. Locking an
      // empty session result does not prevent concurrent inserts in InnoDB.
      const lockedUser = await trx('usuario').select('id', 'senha_hash').where({
        id: user.id, empresa_id: user.empresa_id, status: 'ativo',
      }).forUpdate().first() as { id: string; senha_hash: string } | undefined;
      if (!lockedUser || lockedUser.senha_hash !== user.senha_hash) {
        throw new AuthServiceError(401, 'AUTHENTICATION_FAILED', 'A conta não está disponível.');
      }

      const active = await trx('sessao_usuario')
        .select('id')
        .where({ empresa_id: user.empresa_id, usuario_id: user.id })
        .whereNull('revogada_em')
        .where('expira_inatividade_em', '>', now)
        .where('expira_absoluta_em', '>', now)
        .orderBy('criada_em', 'asc')
        .forUpdate() as Array<{ id: string }>;

      const sessionsToRevoke = active.slice(0, Math.max(0, active.length - MAX_ACTIVE_SESSIONS + 1));
      for (const oldSession of sessionsToRevoke) {
        await trx('sessao_usuario').where({ id: oldSession.id }).update({
          revogada_em: now,
          revogada_por_usuario_id: user.id,
          motivo_revogacao: 'limite_dispositivos',
        });
        await trx('evento_autenticacao').insert({
          empresa_id: user.empresa_id, usuario_id: user.id, sessao_id: oldSession.id,
          acao: 'sessao_revogada', resultado: 'sucesso', request_id: input.requestId,
        });
      }

      const [id] = await trx('sessao_usuario').insert({
        empresa_id: user.empresa_id,
        usuario_id: user.id,
        token_hash: hashSessionToken(accessToken),
        rotulo_dispositivo: input.deviceLabel?.trim() || null,
        criada_em: now,
        last_seen_at: now,
        expira_inatividade_em: idleExpiresAt,
        expira_absoluta_em: absoluteExpiresAt,
      });
      await trx('usuario').where({ id: user.id, empresa_id: user.empresa_id }).update({ ultimo_login_em: now });
      await trx('evento_autenticacao').insert({
        empresa_id: user.empresa_id, usuario_id: user.id, sessao_id: id,
        acao: 'login', resultado: 'sucesso', request_id: input.requestId,
      });
      return String(id);
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      idleExpiresAt: idleExpiresAt.toISOString(),
      absoluteExpiresAt: absoluteExpiresAt.toISOString(),
      identity: {
        userId: user.id,
        companyId: user.empresa_id,
        email: user.email,
        name: user.nome,
        mustChangePassword: Boolean(user.troca_senha_obrigatoria),
        sessionId,
      },
    };
  }

  async authenticate(token: string): Promise<AuthIdentity | undefined> {
    const now = new Date();
    const row = await this.database('sessao_usuario as s')
      .join('usuario as u', function joinUser() {
        this.on('u.id', '=', 's.usuario_id').andOn('u.empresa_id', '=', 's.empresa_id');
      })
      .join('empresa as e', 'e.id', 's.empresa_id')
      .select(
        's.id as session_id', 's.empresa_id', 's.usuario_id', 's.last_seen_at',
        's.expira_inatividade_em', 's.expira_absoluta_em',
        'u.nome', 'u.email', 'u.status as usuario_status', 'u.troca_senha_obrigatoria',
      )
      .where('s.token_hash', hashSessionToken(token))
      .whereNull('s.revogada_em')
      .where('s.expira_inatividade_em', '>', now)
      .where('s.expira_absoluta_em', '>', now)
      .where('u.status', 'ativo')
      .where('e.status', 'ativo')
      .first() as {
        session_id: string; empresa_id: string; usuario_id: string; last_seen_at: Date | string;
        expira_inatividade_em: Date | string; expira_absoluta_em: Date | string;
        nome: string; email: string; usuario_status: string; troca_senha_obrigatoria: number | boolean;
      } | undefined;
    if (!row) return undefined;

    const lastSeenAt = asDate(row.last_seen_at);
    if (now.getTime() - lastSeenAt.getTime() >= 5 * 60 * 1000) {
      const idleExpiresAt = new Date(Math.min(now.getTime() + IDLE_MS, asDate(row.expira_absoluta_em).getTime()));
      await this.database('sessao_usuario').where({ id: row.session_id }).whereNull('revogada_em').update({
        last_seen_at: now,
        expira_inatividade_em: idleExpiresAt,
      });
      row.expira_inatividade_em = idleExpiresAt;
    }

    return {
      userId: row.usuario_id,
      companyId: row.empresa_id,
      sessionId: row.session_id,
      email: row.email,
      name: row.nome,
      mustChangePassword: Boolean(row.troca_senha_obrigatoria),
      idleExpiresAt: asDate(row.expira_inatividade_em),
      absoluteExpiresAt: asDate(row.expira_absoluta_em),
    };
  }

  async logout(token: string, requestId: string): Promise<void> {
    const now = new Date();
    const session = await this.database('sessao_usuario')
      .select('id', 'empresa_id', 'usuario_id')
      .where({ token_hash: hashSessionToken(token) })
      .whereNull('revogada_em')
      .first() as { id: string; empresa_id: string; usuario_id: string } | undefined;
    if (!session) return;
    await this.database.transaction(async (trx) => {
      await trx('sessao_usuario').where({ id: session.id }).whereNull('revogada_em').update({
        revogada_em: now,
        motivo_revogacao: 'logout',
      });
      await trx('evento_autenticacao').insert({
        empresa_id: session.empresa_id, usuario_id: session.usuario_id, sessao_id: session.id,
        acao: 'logout', resultado: 'sucesso', request_id: requestId,
      });
    });
  }

  async changePassword(identity: AuthIdentity, currentPassword: string, newPassword: string, requestId: string): Promise<void> {
    if (!validatePassword(newPassword)) {
      throw new AuthServiceError(400, 'INVALID_PASSWORD', 'A nova senha deve ter entre 15 e 128 caracteres.');
    }
    if (isPasswordBlocklisted(newPassword, [identity.email, identity.name])) {
      throw new AuthServiceError(400, 'INVALID_PASSWORD', 'Escolha uma senha mais difÃ­cil de adivinhar.');
    }
    const user = await this.database('usuario').select('senha_hash')
      .where({ id: identity.userId, empresa_id: identity.companyId, status: 'ativo' }).first() as { senha_hash: string } | undefined;
    if (!user || !(await verifyPassword(normalizePassword(currentPassword), user.senha_hash))) {
      throw new AuthServiceError(401, 'AUTHENTICATION_FAILED', 'NÃ£o foi possÃ­vel autenticar. Confira os dados ou procure o administrador.');
    }
    if (await verifyPassword(normalizePassword(newPassword), user.senha_hash)) {
      throw new AuthServiceError(400, 'INVALID_PASSWORD', 'Escolha uma senha diferente da atual.');
    }

    const now = new Date();
    const newHash = await hashPassword(newPassword);
    await this.database.transaction(async (trx) => {
      await trx('usuario').where({ id: identity.userId, empresa_id: identity.companyId }).update({
        senha_hash: newHash,
        troca_senha_obrigatoria: 0,
        updated_at: now,
      });
      await trx('sessao_usuario').where({ empresa_id: identity.companyId, usuario_id: identity.userId })
        .whereNot({ id: identity.sessionId }).whereNull('revogada_em').update({
          revogada_em: now,
          revogada_por_usuario_id: identity.userId,
          motivo_revogacao: 'senha_alterada',
        });
      await trx('sessao_usuario').where({ id: identity.sessionId }).whereNull('revogada_em').update({
        last_seen_at: now,
        expira_inatividade_em: new Date(Math.min(now.getTime() + IDLE_MS, identity.absoluteExpiresAt.getTime())),
      });
      await trx('evento_autenticacao').insert({
        empresa_id: identity.companyId, usuario_id: identity.userId, sessao_id: identity.sessionId,
        acao: 'senha_alterada', resultado: 'sucesso', request_id: requestId,
      });
    });
  }

  async createUser(
    actor: AuthIdentity,
    input: { name: string; email: string; temporaryPassword: string; profileIds: string[] },
    requestId: string,
  ): Promise<string> {
    await this.requireUserManagement(actor);
    const name = input.name.trim();
    const email = normalizeEmail(input.email);
    const password = normalizePassword(input.temporaryPassword);
    if (!name || name.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      throw new AuthServiceError(400, 'INVALID_PASSWORD', 'Os dados do usuÃ¡rio sÃ£o invÃ¡lidos.');
    }
    if (!validatePassword(password)) {
      throw new AuthServiceError(400, 'INVALID_PASSWORD', 'A senha inicial deve ter entre 15 e 128 caracteres.');
    }
    if (isPasswordBlocklisted(password, [email, (email.split('@')[0] ?? ''), name])) {
      throw new AuthServiceError(400, 'INVALID_PASSWORD', 'Escolha uma senha mais difÃ­cil de adivinhar.');
    }
    const profileIds = [...new Set(input.profileIds)];
    const profiles = profileIds.length
      ? await this.database('perfil').select('id').where({ empresa_id: actor.companyId, status: 'ativo' }).whereIn('id', profileIds)
      : [];
    if (profiles.length !== profileIds.length) {
      throw new AuthServiceError(400, 'INVALID_PASSWORD', 'Um ou mais perfis sÃ£o invÃ¡lidos.');
    }
    const senhaHash = await hashPassword(password);
    try {
      return await this.database.transaction(async (trx) => {
        const [id] = await trx('usuario').insert({
          empresa_id: actor.companyId,
          nome: name,
          email: input.email.trim(),
          email_normalizado: email,
          senha_hash: senhaHash,
          status: 'ativo',
          troca_senha_obrigatoria: 1,
        });
        if (profileIds.length > 0) {
          await trx('usuario_perfil').insert(profileIds.map((perfilId) => ({
            empresa_id: actor.companyId,
            usuario_id: id,
            perfil_id: perfilId,
          })));
        }
        await trx('evento_autenticacao').insert({
          empresa_id: actor.companyId,
          usuario_id: actor.userId,
          alvo_usuario_id: id,
          acao: 'usuario_criado',
          resultado: 'sucesso',
          request_id: requestId,
        });
        return String(id);
      });
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY') {
        throw new AuthServiceError(409, 'USER_CONFLICT', 'JÃ¡ existe uma conta com esse e-mail nesta empresa.');
      }
      throw error;
    }
  }

  async resetUserPassword(actor: AuthIdentity, targetUserId: string, temporaryPassword: string, requestId: string): Promise<void> {
    await this.requireUserManagement(actor);
    if (actor.userId === targetUserId) {
      throw new AuthServiceError(400, 'INVALID_PASSWORD', 'Outro administrador deve redefinir esta senha.');
    }
    const password = normalizePassword(temporaryPassword);
    if (!validatePassword(password)) {
      throw new AuthServiceError(400, 'INVALID_PASSWORD', 'A senha temporÃ¡ria deve ter entre 15 e 128 caracteres.');
    }
    const targetDetails = await this.database('usuario').select('email_normalizado', 'nome')
      .where({ id: targetUserId, empresa_id: actor.companyId, status: 'ativo' }).first() as { email_normalizado: string; nome: string } | undefined;
    if (!targetDetails) throw new AuthServiceError(409, 'USER_CONFLICT', 'A conta nÃ£o estÃ¡ disponÃ­vel para redefiniÃ§Ã£o.');
    if (isPasswordBlocklisted(password, [targetDetails.email_normalizado, (targetDetails.email_normalizado.split('@')[0] ?? ''), targetDetails.nome])) {
      throw new AuthServiceError(400, 'INVALID_PASSWORD', 'Escolha uma senha mais difÃ­cil de adivinhar.');
    }
    const newHash = await hashPassword(password);
    await this.database.transaction(async (trx) => {
      const target = await trx('usuario').select('id').where({
        id: targetUserId, empresa_id: actor.companyId, status: 'ativo',
      }).forUpdate().first() as { id: string } | undefined;
      if (!target) throw new AuthServiceError(409, 'USER_CONFLICT', 'A conta nÃ£o estÃ¡ disponÃ­vel para redefiniÃ§Ã£o.');
      const now = new Date();
      await trx('usuario').where({ id: target.id, empresa_id: actor.companyId }).update({
        senha_hash: newHash, troca_senha_obrigatoria: 1, updated_at: now,
      });
      await trx('sessao_usuario').where({ empresa_id: actor.companyId, usuario_id: target.id })
        .whereNull('revogada_em').update({
          revogada_em: now, motivo_revogacao: 'administrativa',
          revogada_por_usuario_id: actor.userId,
        });
      await trx('evento_autenticacao').insert({
        empresa_id: actor.companyId, usuario_id: actor.userId, alvo_usuario_id: target.id,
        acao: 'senha_redefinida', resultado: 'sucesso', request_id: requestId,
      });
    });
  }

  async revokeUserSessions(actor: AuthIdentity, targetUserId: string, requestId: string): Promise<void> {
    await this.requireUserManagement(actor);
    const now = new Date();
    await this.database.transaction(async (trx) => {
      const target = await trx('usuario').select('id').where({
        id: targetUserId, empresa_id: actor.companyId, status: 'ativo',
      }).forUpdate().first() as { id: string } | undefined;
      if (!target) throw new AuthServiceError(409, 'USER_CONFLICT', 'A conta nÃ£o estÃ¡ disponÃ­vel para revogaÃ§Ã£o.');
      await trx('sessao_usuario').where({ empresa_id: actor.companyId, usuario_id: target.id })
        .whereNull('revogada_em').update({ revogada_em: now, revogada_por_usuario_id: actor.userId, motivo_revogacao: 'administrativa' });
      await trx('evento_autenticacao').insert({
        empresa_id: actor.companyId, usuario_id: actor.userId, alvo_usuario_id: target.id,
        acao: 'sessao_revogada', resultado: 'sucesso', request_id: requestId,
      });
    });
  }

  async deactivateUser(actor: AuthIdentity, targetUserId: string, requestId: string): Promise<void> {
    await this.requireUserManagement(actor);
    await this.database.transaction(async (trx) => {
      const target = await trx('usuario').select('id').where({ empresa_id: actor.companyId, id: targetUserId, status: 'ativo' }).forUpdate().first();
      if (!target) throw new AuthServiceError(404, 'NOT_FOUND', 'Usuário não encontrado.');
      await trx('usuario').where({ empresa_id: actor.companyId, id: targetUserId, status: 'ativo' }).update({ status: 'inativo' });
      await trx('sessao_usuario').where({ empresa_id: actor.companyId, usuario_id: targetUserId }).whereNull('revogada_em')
        .update({ revogada_em: trx.fn.now(3), revogada_por_usuario_id: actor.userId, motivo_revogacao: 'usuario_inativo' });
      await trx('evento_autenticacao').insert({
        empresa_id: actor.companyId, usuario_id: actor.userId, alvo_usuario_id: targetUserId,
        acao: 'usuario_desativado', resultado: 'sucesso', request_id: requestId,
      });
    });
  }

  private async requireUserManagement(actor: AuthIdentity): Promise<void> {
    const permission = await this.database('usuario_perfil as up')
      .join('perfil as pf', function joinProfile() {
        this.on('pf.id', '=', 'up.perfil_id').andOn('pf.empresa_id', '=', 'up.empresa_id');
      })
      .join('perfil_permissao as pp', function joinProfilePermission() {
        this.on('pp.perfil_id', '=', 'pf.id').andOn('pp.empresa_id', '=', 'pf.empresa_id');
      })
      .join('permissao as p', 'p.id', 'pp.permissao_id')
      .where({
        'up.empresa_id': actor.companyId,
        'up.usuario_id': actor.userId,
        'pf.status': 'ativo',
        'p.codigo': 'usuarios.gerenciar',
        'p.status': 'ativo',
      })
      .first('p.id');
    if (!permission) throw new AuthServiceError(403, 'FORBIDDEN', 'PermissÃ£o insuficiente.');
  }

  private async performDummyPasswordWork(password: string): Promise<boolean> {
    await hashPassword(password);
    return false;
  }

  private async cleanupLimiters(): Promise<void> {
    const now = Date.now();
    if (now - this.lastLimiterCleanup < 60 * 60 * 1000) return;
    this.lastLimiterCleanup = now;
    await this.database('auth_login_limiter').where('atualizado_em', '<', new Date(now - 24 * 60 * 60 * 1000)).delete();
  }

  private async assertNotRateLimited(keys: LimiterKey[]): Promise<void> {
    const now = new Date();
    let rateLimited = false;
    await this.database.transaction(async (trx) => {
      for (const key of [...keys].sort((a, b) => a.scope.localeCompare(b.scope))) {
        const row = await this.lockLimiterRow(trx, key, now);
        const blockedUntil = row.bloqueado_ate ? asDate(row.bloqueado_ate) : undefined;
        if (blockedUntil && blockedUntil > now) {
          rateLimited = true;
          break;
        }
        const windowStart = asDate(row.janela_inicio);
        if (now.getTime() - windowStart.getTime() >= WINDOW_MS) {
          await trx('auth_login_limiter').where({ escopo: key.scope, chave_hash: key.hash }).update({
            tentativas: 0, janela_inicio: now, bloqueado_ate: null,
          });
        } else if (Number(row.tentativas) >= key.limit) {
          const delay = Math.min(30_000, 1_000 * (2 ** Math.min(5, Number(row.tentativas) - key.limit)));
          const nextBlockedUntil = minutesAfter(now, delay);
          await trx('auth_login_limiter').where({ escopo: key.scope, chave_hash: key.hash }).update({ bloqueado_ate: nextBlockedUntil });
          rateLimited = true;
          break;
        }
      }
    });
    if (rateLimited) throw new AuthServiceError(429, 'RATE_LIMITED', 'Muitas tentativas. Aguarde e tente novamente.');
  }

  private async recordFailure(keys: LimiterKey[]): Promise<void> {
    const now = new Date();
    await this.database.transaction(async (trx) => {
      for (const key of [...keys].sort((a, b) => a.scope.localeCompare(b.scope))) {
        const row = await this.lockLimiterRow(trx, key, now);
        const inWindow = now.getTime() - asDate(row.janela_inicio).getTime() < WINDOW_MS;
        const attempts = inWindow ? Number(row.tentativas) + 1 : 1;
        const delayMs = attempts >= key.limit
          ? Math.min(30_000, 1_000 * (2 ** Math.min(5, attempts - key.limit)))
          : 0;
        await trx('auth_login_limiter').where({ escopo: key.scope, chave_hash: key.hash }).update({
          tentativas: attempts,
          janela_inicio: inWindow ? row.janela_inicio : now,
          bloqueado_ate: delayMs ? minutesAfter(now, delayMs) : null,
        });
      }
    });
  }

  private async clearLimiters(keys: LimiterKey[]): Promise<void> {
    await this.database.transaction(async (trx) => {
      for (const key of keys) {
        await trx('auth_login_limiter').where({ escopo: key.scope, chave_hash: key.hash }).delete();
      }
    });
  }

  private async lockLimiterRow(trx: Knex.Transaction, key: LimiterKey, now: Date): Promise<{
    tentativas: number; janela_inicio: Date | string; bloqueado_ate: Date | string | null;
  }> {
    await trx.raw(
      'INSERT INTO `auth_login_limiter` (`escopo`,`chave_hash`,`tentativas`,`janela_inicio`) VALUES (?,?,0,?) ON DUPLICATE KEY UPDATE `chave_hash` = VALUES(`chave_hash`)',
      [key.scope, key.hash, now],
    );
    const row = await trx('auth_login_limiter').select('tentativas', 'janela_inicio', 'bloqueado_ate')
      .where({ escopo: key.scope, chave_hash: key.hash }).forUpdate().first();
    if (!row) throw new Error('NÃ£o foi possÃ­vel ler o limitador de autenticaÃ§Ã£o.');
    row.janela_inicio = asDate(row.janela_inicio);
    row.bloqueado_ate = row.bloqueado_ate ? asDate(row.bloqueado_ate) : null;
    return row as { tentativas: number; janela_inicio: Date | string; bloqueado_ate: Date | string | null };
  }

  private async recordAuthEvent(input: {
    companyId: string | undefined; userId: string | undefined; action: 'login'; result: 'falha'; fingerprint: Buffer; requestId: string;
  }): Promise<void> {
    await this.database('evento_autenticacao').insert({
      empresa_id: input.companyId ?? null,
      usuario_id: input.companyId && input.userId ? input.userId : null,
      acao: input.action,
      resultado: input.result,
      login_fingerprint: input.fingerprint,
      request_id: input.requestId || randomUUID(),
    });
  }
}
