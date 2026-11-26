import { createInterface, emitKeypressEvents } from 'node:readline';
import { loadLocalEnvironment } from '../env.js';
import { readDatabaseConfig } from '../db/config.js';
import { createDatabase } from '../db/knex.js';
import { hashPassword, isPasswordBlocklisted, normalizePassword, validatePassword } from './crypto.js';

async function ask(question: string): Promise<string> {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await new Promise<string>((resolve) => prompt.question(question, (answer) => resolve(answer))).then((value) => value.trim());
  } finally {
    prompt.close();
  }
}

async function askSecret(question: string): Promise<string> {
  const input = process.stdin;
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    throw new Error('Execute o bootstrap em um terminal interativo; a senha nÃ£o serÃ¡ lida de argumentos ou pipe.');
  }
  emitKeypressEvents(input);
  input.setRawMode(true);
  input.resume();
  process.stdout.write(question);
  return new Promise((resolve, reject) => {
    let value = '';
    const finish = (error?: Error) => {
      input.removeListener('keypress', onKeypress);
      input.setRawMode(false);
      input.pause();
      process.stdout.write('\n');
      if (error) reject(error);
      else resolve(value);
    };
    const onKeypress = (character: string, key: { name?: string; ctrl?: boolean }) => {
      if (key.ctrl && key.name === 'c') return finish(new Error('OperaÃ§Ã£o cancelada.'));
      if (key.name === 'return' || key.name === 'enter') return finish();
      if (key.name === 'backspace') {
        value = Array.from(value).slice(0, -1).join('');
        return;
      }
      if (character && !key.ctrl && character !== '\u0000') value += character;
    };
    input.on('keypress', onKeypress);
  });
}

async function main(): Promise<void> {
  loadLocalEnvironment();
  const config = readDatabaseConfig();
  if (!config) throw new Error('Configure DB_* em apps/api/.env antes de criar o administrador.');
  const database = createDatabase(config);
  try {
    const cnpj = (await ask('CNPJ da empresa (14 dÃ­gitos): ')).replace(/\D/g, '');
    const nome = await ask('Nome do administrador: ');
    const email = await ask('E-mail do administrador: ');
    const password = normalizePassword(await askSecret('Senha inicial (nÃ£o serÃ¡ exibida): '));
    const confirmation = normalizePassword(await askSecret('Repita a senha: '));
    if (!/^\d{14}$/.test(cnpj) || !nome || nome.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('CNPJ, nome ou e-mail invÃ¡lido.');
    }
    if (password !== confirmation || !validatePassword(password) || isPasswordBlocklisted(password, [email, (email.split('@')[0] ?? ''), nome])) {
      throw new Error('As senhas nÃ£o coincidem, sÃ£o fracas ou nÃ£o atendem Ã  polÃ­tica.');
    }
    const company = await database('empresa').select('id').where({ cnpj, status: 'ativo' }).first() as { id: string } | undefined;
    if (!company) throw new Error('Empresa ativa nÃ£o encontrada.');
    const normalizedEmail = email.trim().normalize('NFC').toLowerCase();
    const existingAdministrator = await database('usuario_perfil as up')
      .join('usuario as u', function joinUser() {
        this.on('u.id', '=', 'up.usuario_id').andOn('u.empresa_id', '=', 'up.empresa_id');
      })
      .join('perfil as pf', function joinProfile() {
        this.on('pf.id', '=', 'up.perfil_id').andOn('pf.empresa_id', '=', 'up.empresa_id');
      })
      .join('perfil_permissao as pp', function joinProfilePermission() {
        this.on('pp.perfil_id', '=', 'pf.id').andOn('pp.empresa_id', '=', 'pf.empresa_id');
      })
      .join('permissao as p', 'p.id', 'pp.permissao_id')
      .where({ 'u.empresa_id': company.id, 'u.status': 'ativo', 'pf.status': 'ativo', 'p.codigo': 'usuarios.gerenciar', 'p.status': 'ativo' })
      .first('u.id');
    if (existingAdministrator) throw new Error('JÃ¡ existe administrador ativo nesta empresa; use as rotas administrativas autenticadas.');
    const duplicate = await database('usuario').where({ empresa_id: company.id, email_normalizado: normalizedEmail }).first('id');
    if (duplicate) throw new Error('JÃ¡ existe uma conta com esse e-mail nesta empresa.');

    const passwordHash = await hashPassword(password);
    const userId = await database.transaction(async (trx) => {
      const permission = await trx('permissao').where({ codigo: 'usuarios.gerenciar', status: 'ativo' }).first('id') as { id: string } | undefined;
      if (!permission) throw new Error('PermissÃ£o base ausente. Aplique as migraÃ§Ãµes de autenticaÃ§Ã£o.');
      const profileId = await trx('perfil').insert({
        empresa_id: company.id, nome: 'Administrador inicial', descricao: 'Provisionado pelo comando local de bootstrap', status: 'ativo',
      });
      const id = await trx('usuario').insert({
        empresa_id: company.id, nome, email: email.trim(), email_normalizado: normalizedEmail,
        senha_hash: passwordHash, status: 'ativo', troca_senha_obrigatoria: 1,
      });
      await trx('perfil_permissao').insert({ empresa_id: company.id, perfil_id: profileId, permissao_id: permission.id });
      await trx('usuario_perfil').insert({ empresa_id: company.id, usuario_id: id, perfil_id: profileId });
      await trx('evento_autenticacao').insert({
        empresa_id: company.id, usuario_id: id, alvo_usuario_id: id,
        acao: 'usuario_criado', resultado: 'sucesso',
      });
      return String(id);
    });
    process.stdout.write(`Administrador criado: usuario_id=${userId}. A senha deverÃ¡ ser alterada no primeiro login.\n`);
  } finally {
    await database.destroy();
  }
}

try {
  await main();
} catch (error) {
  const message = error instanceof Error ? error.message : 'Falha no bootstrap do administrador.';
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
