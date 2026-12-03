# Estoque Mais API

API Fastify/TypeScript com autenticação, persistência MySQL por Knex e um recorte operacional de recebimento. O app móvel acessa o banco somente por esta API.

## Requisitos e instalação

- Node.js 26 e npm 10 ou superior.
- Execute `npm ci` e os demais comandos dentro de `apps/api/`.
- `npm run dev` inicia em modo observação; `npm start` inicia o build atual.

## Banco de dados

Copie `.env.example` para `.env` e configure `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` e `DB_PASSWORD`. Defina também `AUTH_RATE_LIMIT_SECRET` com 32 bytes aleatórios codificados em base64url (43 caracteres). Não compartilhe nem versione credenciais.

Comandos disponíveis após configurar e compilar:

```powershell
npm run build
npm run db:check
npm run db:migrations:verify
npm run db:migrate:list
npm run db:migrate:latest
```

`GET /health/ready` verifica conectividade e presença do schema; não executa DDL. As migrações só são aplicadas pelo runner. É necessário MySQL 8.0.16 ou superior.

### Demonstração online

O `Dockerfile`, `compose.demo.yaml` e `Caddyfile` preparam uma VM Linux com API atrás de HTTPS e MySQL sem porta publicada. Veja [o guia de implantação](../../docs/estoque%20mais/Desenvolvimento/Guia%20de%20implanta%C3%A7%C3%A3o%20da%20demonstra%C3%A7%C3%A3o%20online.md) para pré-requisitos, comandos e pendências. Docker/Compose ainda não foi exercitado neste checkout.

### Dados de demonstração fictícios

`apps/api/fixtures/demo-master-data.json` é um dataset sintético. Para carregá-lo, use somente schema local de desenvolvimento/demo/teste, com as migrações atuais aplicadas:

```powershell
npm run db:seed:demo -- --apply-fictitious-demo-fixture
```

O comando exige `NODE_ENV=development`, host MySQL em loopback e confirmação explícita. Insere empresa, depositantes, armazém, áreas, endereços, produtos e saldos fictícios com movimentos de abertura. É idempotente para seus próprios registros; se encontrar cadastros ou saldos conflitantes, aborta sem sobrescrevê-los. Não executá-lo em produção ou em banco de cliente. Ele não cria usuários: depois da carga, `npm run auth:bootstrap` cria o primeiro administrador da empresa em terminal interativo.

Para uma base local recém-preparada, também é possível criar um único perfil e usuário Supervisor para testar o aplicativo Android:

```powershell
$env:NODE_ENV='development'
npm.cmd run auth:seed-demo-supervisor -- --create-fictitious-demo-supervisor
```

O comando só aceita host MySQL de loopback, schema com nome de desenvolvimento/teste e confirmação explícita. Exige que o fixture, as migrações e as permissões WMS estejam aplicados. Cria o usuário `supervisor.teste@demo.estoquemais.invalid`, com acesso restrito aos depositantes fictícios, e gera uma senha aleatória sem exigir troca no primeiro login. A senha é exibida uma única vez no terminal; se a conta já existir, o comando aborta sem alterar perfil ou senha. Não guarda credenciais no repositório.

## Endpoints implementados

- Saúde: `GET /health/live`, `GET /health/ready`.
- Autenticação: login, sessão, logout, troca de senha e administração de usuários em `/api/v1/auth/*`.
- Cadastros de leitura para recebimento: `GET /api/v1/wms/capabilities` informa as permissões operacionais; `GET /api/v1/wms/depositantes`, `/armazens`, `/produtos`, `/enderecos`.
- Recebimento: criar/listar agendamentos, iniciar e consultar recebimento, registrar conferência e divergências, executar putaway idempotente, solicitar destinação de excesso, decidir entre marcar para entrega futura/manter segregado, concluir e consultar saldos físicos.
- Tratativas: time de produtos registra contato e espera de retorno; conferente autorizado transcreve representante, decisão recebida, data/hora e referência de evidência. Os eventos são append-only e não alteram saldo nem liberam bloqueios.

Comandos operacionais exigem a permissão específica; `usuarios.gerenciar` não concede permissões WMS implicitamente. O escopo por depositante é aplicado no servidor, com alcance empresarial apenas para a permissão administrativa explícita. A migração de política de produto define lote obrigatório por padrão e controles explícitos de validade/série.

## Limites operacionais

A API permanece online-only. O app móvel preserva somente rascunhos locais de contagem e exige envio manual idempotente após reconexão.

Para demonstração em dispositivo na mesma LAN, configure a API para ouvir em `0.0.0.0`, libere a porta somente na rede local e use no app o IP do computador. Para acesso externo, publicar somente atrás de HTTPS e infraestrutura autorizada; a topologia de produção ainda não foi aprovada.
