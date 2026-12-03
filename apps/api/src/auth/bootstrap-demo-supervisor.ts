import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { loadLocalEnvironment } from '../env.js';
import { readConfig } from '../config.js';
import { createDatabase } from '../db/knex.js';
import { readDatabaseConfig } from '../db/config.js';
import { hashPassword, validatePassword } from './crypto.js';
import { requireLocalDemoSupervisorTarget } from './demo-supervisor-policy.js';

const fixtureUrl = new URL('../../fixtures/demo-master-data.json', import.meta.url);
const fixture = JSON.parse(await readFile(fixtureUrl, 'utf8')) as {
  company: { name: string; document?: string | null };
  depositants: { name: string }[];
};

const DEMO_EMAIL = 'supervisor.teste@demo.estoquemais.invalid';
const DEMO_PROFILE = 'DEMO - Supervisor para teste Android';
const DEMO_USER = 'DEMO - Supervisor de Teste';
const WMS_PERMISSIONS = [
  'wms.agendamento.gerenciar',
  'wms.recebimento.executar',
  'wms.divergencia.tratar',
  'wms.divergencia.registrar_decisao',
  'wms.excesso.solicitar',
  'wms.excesso.decidir',
  'wms.estoque.consultar',
] as const;

async function main(): Promise<void> {
  loadLocalEnvironment();
  const apiConfig = readConfig();
  const databaseConfig = readDatabaseConfig();
  if (!databaseConfig) throw new Error('Configure DB_* para conectar ao MySQL local.');
  requireLocalDemoSupervisorTarget(apiConfig, databaseConfig);

  const cnpj = fixture.company.document ?? '99999999999999';
  const emailNormalized = DEMO_EMAIL.normalize('NFC').toLowerCase();
  const password = `Wms-${randomBytes(24).toString('base64url')}!`;
  if (!validatePassword(password)) throw new Error('A senha aleatória não atende à política configurada.');
  const passwordHash = await hashPassword(password);
  const database = createDatabase(databaseConfig);

  try {
    const created = await database.transaction(async (trx) => {
      const company = await trx('empresa').where({ cnpj, status: 'ativo' }).first('id', 'razao_social') as
        { id: string | number; razao_social: string } | undefined;
      if (!company || company.razao_social !== fixture.company.name) {
        throw new Error('A empresa fictícia esperada não existe; carregue primeiro o fixture de demonstração.');
      }

      const existing = await trx('usuario').where({ empresa_id: company.id, email_normalizado: emailNormalized }).first('id');
      if (existing) throw new Error('A conta fictícia já existe; nenhuma senha ou perfil foi alterado.');

      const depositants = await trx('depositante')
        .where({ empresa_id: company.id, status: 'ativo' })
        .whereIn('razao_social', fixture.depositants.map(({ name }) => name))
        .select('id', 'razao_social') as { id: string | number; razao_social: string }[];
      if (depositants.length !== fixture.depositants.length) {
        throw new Error('Os depositantes fictícios esperados não estão todos ativos.');
      }

      const permissions = await trx('permissao').whereIn('codigo', WMS_PERMISSIONS).where({ status: 'ativo' }).select('id', 'codigo') as
        { id: string | number; codigo: string }[];
      if (permissions.length !== WMS_PERMISSIONS.length) {
        throw new Error('As permissões WMS esperadas não estão ativas; aplique as migrações.');
      }

      const [profileId] = await trx('perfil').insert({
        empresa_id: company.id,
        nome: DEMO_PROFILE,
        descricao: 'Perfil fictício para testar o aplicativo Android de recebimento.',
        status: 'ativo',
      });
      const [userId] = await trx('usuario').insert({
        empresa_id: company.id,
        nome: DEMO_USER,
        email: DEMO_EMAIL,
        email_normalizado: emailNormalized,
        senha_hash: passwordHash,
        status: 'ativo',
        troca_senha_obrigatoria: 0,
      });

      await trx('perfil_permissao').insert(permissions.map((permission) => ({
        empresa_id: company.id,
        perfil_id: profileId,
        permissao_id: permission.id,
      })));
      await trx('usuario_perfil').insert({ empresa_id: company.id, usuario_id: userId, perfil_id: profileId });
      await trx('usuario_depositante').insert(depositants.map((depositant) => ({
        empresa_id: company.id,
        usuario_id: userId,
        depositante_id: depositant.id,
        status: 'ativo',
      })));
      await trx('evento_autenticacao').insert({
        empresa_id: company.id,
        usuario_id: null,
        alvo_usuario_id: userId,
        acao: 'usuario_criado',
        resultado: 'sucesso',
        request_id: randomUUID(),
      });

      return { userId: String(userId), company: company.razao_social, depositants: depositants.length };
    });

    process.stdout.write(`${JSON.stringify({
      ...created,
      cnpj,
      email: DEMO_EMAIL,
      password,
      profile: DEMO_PROFILE,
      passwordChangeRequired: false,
    }, null, 2)}\n`);
  } finally {
    await database.destroy();
  }
}

try {
  await main();
} catch (error) {
  const message = error instanceof Error ? error.message : 'Falha ao criar a conta fictícia de Supervisor.';
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
