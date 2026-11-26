# Estoque Mais API

Fundação Fastify em TypeScript. PLAT-03 foi aceito; a autenticação e o ciclo inicial de sessão estão implementados. As rotas operacionais WMS ainda não estão implementadas.

## Requisitos

- Node.js 26 (`.node-version`; pacote requer `>=24.7.0` por usar Argon2id nativo).
- npm 10 ou superior (`engine-strict` ativo).

Execute os comandos dentro de `apps/api/`.

## Instalação

```powershell
npm ci
npm run dev
```

`npm run build` compila o serviço e verifica as migrações. `npm run typecheck` faz a checagem TypeScript. `npm run openapi:lint` valida o contrato com uma versão suportada do Node.js. `npm test` executa a suíte existente.

## Banco e migrações

Copie `.env.example` para `.env` e configure uma base de desenvolvimento identificada, com conta dedicada e permissões mínimas. Gere `AUTH_RATE_LIMIT_SECRET` com 32 bytes aleatórios em base64url (43 caracteres), diferente em cada ambiente. Nunca adicione credenciais ao Git ou ao chat.

`GET /health/ready` executa `SELECT 1` e verifica as tabelas centrais; não aplica DDL. Com build pronto:

```powershell
npm run db:check
npm run db:migrations:verify
npm run db:migrate:list
npm run db:migrate:latest
```

As migrações `202611250001` a `202611260004` criam a base física atual, incluindo usuário, perfil, permissões, escopo por depositante, sessão opaca, limitadores e eventos de autenticação. Requer MySQL 8.0.16 ou superior. Nenhuma migração é aplicada ao iniciar o serviço.

## Primeiro administrador

Após aplicar as migrações e configurar `.env`, execute `npm run auth:bootstrap` em um terminal interativo. O comando solicita CNPJ, nome, e-mail e senha sem eco; senha não é aceita por argumento ou pipe. Cria apenas o primeiro perfil `usuarios.gerenciar` da empresa e exige troca de senha no primeiro login. Não há cadastro público ou recuperação por e-mail.

## Endpoints implementados

- `GET /health/live` e `GET /health/ready`.
- `POST /api/v1/auth/login`, `GET /api/v1/auth/session`, `POST /api/v1/auth/logout`.
- `POST /api/v1/auth/password/change`.
- Criar conta, redefinir senha, revogar sessões e desativar usuário em `/api/v1/auth/users/*`.

Senhas usam Argon2id; tokens aleatórios opacos são guardados apenas como hash. Limites: 30 minutos sem atividade, 12 horas absolutos e até três sessões ativas. Contas administrativas verificam `usuarios.gerenciar`. A autorização WMS por permissão/depositante (DEV-011B), integração móvel segura (DEV-012) e TLS/topologia (PLAT-04) ainda estão pendentes. Mantenha o serviço no loopback até PLAT-04.

## Contrato e limites

[`openapi.yaml`](openapi.yaml) descreve os endpoints de autenticação e os endpoints WMS planejados. Precisão de quantidades, regras de alocação e paginação continuam `A validar`. Contrato e typecheck não comprovam comportamento integrado ao banco.
