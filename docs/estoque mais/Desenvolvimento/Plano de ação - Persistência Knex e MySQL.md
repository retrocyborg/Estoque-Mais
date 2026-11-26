---
tipo: plano-de-acao-tecnica
status: parcial
produto: Estoque Mais
cartao: DEV-005
atualizado_em: 2026-11-25
---

# Plano de ação — persistência Knex e MySQL

## Objetivo

Preparar a API Fastify para acessar MySQL/InnoDB por Knex, com configuração sem segredos versionados e migrações reproduzíveis. DEV-005 só será concluído quando uma instância de desenvolvimento autorizada permitir aplicar e reverter migrações em banco limpo, com evidência registrada.

**Estado atual:** parcial. Knex/mysql2, criação opcional a partir de `DB_*`, integração ao ciclo de vida Fastify, configuração/runner, empacotamento e verificação local das migrações foram implementados. A migração versionada inicial de `empresa` está criada e coberta por teste estático. `npm run validate` passou em 2026-11-25 com Node 26.13.1/npm 12.2.3; a suíte tem 50 testes. A migração não foi aplicada em MySQL, e nenhum endpoint usa o banco.

## Etapas e evidências

| Ordem | Etapa | Estado/evidência | Critério para concluir |
|---|---|---|---|
| 1 | Adicionar Knex e mysql2 ao pacote isolado da API | Implementado. `apps/api/package.json` e lockfile declaram as dependências. `npm ci --offline` reproduziu a instalação a partir do cache disponível; auditoria reportou zero vulnerabilidades. Npm bloqueou o postinstall de esbuild, mas o binário foi verificado e a suíte passou. | Dependências reprodutíveis por `npm ci` com Node/npm suportados e validação completa. |
| 2 | Validar configuração e proteger segredos | Implementado em `apps/api/src/db/config.ts`; exige configuração completa, valida porta/nome do banco e não inclui senha em mensagens de erro. `.env.example` contém apenas valores fictícios, `.env` é carregado pelo bootstrap/runner via [API `process.loadEnvFile`](https://nodejs.org/api/process.html#processloadenvfilepath) e ignorado pelo Git. Testes de configuração e ambiente passaram. | Testes de config passam e nenhum segredo aparece em repositório/logs. |
| 3 | Criar cliente Knex | Implementado em `apps/api/src/db/knex.ts` e `createConfiguredDatabase` em `apps/api/src/server.ts`; sem `DB_*` não cria cliente, com configuração completa fornece o cliente à aplicação, `app.db` o expõe às futuras rotas e `onClose` fecha o pool. Testes cobrem criação sem consulta e fechamento normal, `SIGTERM` e falha de bind. | Política de pool/timezone confirmada no ambiente e fechamento do cliente no encerramento. A conexão MySQL real ainda não foi exercitada. |
| 4 | Criar comandos de migração e convenções | Implementado em `apps/api/src/db/migrate.ts`; scripts `db:check`, `db:migrate:list`, `db:migrate:latest` e `db:migrate:rollback`; guia em `apps/api/migrations/README.md`. `db:check` faz consultas de leitura, sem chamar o runner de migrações. | Runner carrega migrações versionadas e os comandos retornam estado/erro sem expor credenciais. |
| 5 | Confirmar ambiente de desenvolvimento | Pendente. A porta 3306 está em escuta, mas a inspeção somente leitura não conseguiu obter caminho do executável/conta do processo nem encontrou serviço Windows MySQL/MariaDB correspondente; não há vínculo comprovado com o projeto. CLI mysql, Docker e Podman não estão no PATH. | Ambiente explicitamente destinado ao projeto, acesso de desenvolvimento e processo seguro para fornecer credenciais via `.env` local. |
| 6 | Criar migrações do modelo aprovado | Primeira migração `202611250001_create_empresa.js` implementada após aprovação do mapeamento em [[Proposta de esquema físico inicial - empresa]]. InnoDB, CNPJ ativo único, CNPJ/status com `CHECK` e timestamps; aplicação real pendente. | Migração revisada contra [[Modelo lógico e conceitual]], executar e inspecionar no MySQL autorizado compatível (mínimo 8.0.16), com reversão segura documentada. |
| 7 | Demonstrar instalação, repetição, reversão e recuperação | O runbook para inspeção/reparo de falha parcial está documentado em `apps/api/migrations/README.md`; ainda não foi ensaiado. A primeira migração está versionada, mas depende de instância autorizada. | Em banco vazio: aplicar migrações, executar novamente sem duplicar mudanças, reverter lote e repetir; simular falha parcial em ambiente descartável e seguir o runbook; registrar versões, comandos e resultados. |

## Configuração local

Copiar `apps/api/.env.example` para `apps/api/.env` e preencher os dados de uma instância de desenvolvimento autorizada. Variáveis aceitas: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` e `DB_PASSWORD`. O comando de migração encerra com erro seguro quando a configuração falta ou está incompleta.

Comandos dentro de `apps/api/`:

```powershell
npm run db:check
npm run db:migrations:verify
npm run db:migrate:list
npm run db:migrate:latest
npm run db:migrate:rollback
```

Há uma primeira tabela de domínio, `empresa`; os comandos ainda não demonstram o schema completo do WMS. Não executar contra a instância local que escuta em 3306 até ela ser identificada como ambiente de desenvolvimento autorizado.

## Limites e dependências

- DEV-005 configura o mecanismo; DEV-010A e cartões posteriores definem o schema de usuários, permissões e operação.
- PLAT-03 decide o mecanismo de autenticação/sessão. Não assumir tabela de sessões nem fluxo de login no schema antes dessa decisão.
- Não conectar à instância MySQL local observada sem confirmar que é ambiente de desenvolvimento do Estoque Mais e obter credenciais pelo canal local seguro.
- `bd_01.sql` permanece schema legado de demonstração e não deve ser importado como modelo de produção.
- Migrações não substituem backup nem autorizam alteração em ambiente de cliente.
- DDL MySQL pode confirmar mudanças implicitamente; uma transação Knex não torna uma sequência de `CREATE`/`ALTER` integralmente reversível. Consultar as referências oficiais no runbook antes de desenhar migrações.

## Evidência de validação desta fatia

- Validação anterior: `npm run validate` passou com Node.js 26.13.1 e npm 12.2.3: 43 testes, typecheck, build e lint OpenAPI. Dois testes cobriram preparação da pasta `dist/migrations/`.
- `npm ci --offline` reproduziu a instalação limpa a partir do cache disponível e reportou zero vulnerabilidades.
- O binário esbuild respondeu à consulta de versão apesar do bloqueio do postinstall pela política do npm 12.
- `node dist/db/migrate.js list` sem variáveis `DB_*` encerrou com código 1 e aviso “Banco não configurado”, antes de criar conexão.
- Nenhuma consulta chegou ao processo MySQL local. A conexão, schema, aplicação repetida, rollback e recuperação de falha permanecem `A validar`.

Essa evidência cobre validação estática e lógica de configuração, não comprova conectividade nem comportamento de migrações no MySQL. A validação de integração permanece `A validar` até haver instância autorizada e schema versionado.

## Atualizacao DEV-005 - verificador de estado

Foi implementado `npm run db:check`, com leitura da versao MySQL, verificacao da tabela de historico e comparacao dos nomes aplicados com os arquivos compilados. A implementacao nao usa `migrate.list`, `latest` ou `rollback` para este comando; nao executa DDL. Testes unitarios cobrem historico ausente, migracoes pendentes e entradas registradas sem arquivo. O comando exige build e configuracao DB_* valida. Nao foi feita conexao real: a instancia local detectada anteriormente ainda nao foi identificada como ambiente autorizado do projeto. A etapa 5 (confirmar ambiente) e a evidencia de integracao da etapa 7 permanecem pendentes.


- `node dist/db/migrate.js check` sem variáveis `DB_*` encerrou com código 1 e mensagem segura antes de criar cliente/conexão.
- Teste de contrato do leitor confirma chamadas somente a VERSION, verificacao da tabela e leitura de nomes; os metodos latest/rollback/list nao sao invocados.
- Testes de ciclo de vida confirmam que o pool é fechado por `app.close()`, após `SIGTERM` e quando a porta não pode ser aberta.
- Teste de bootstrap confirma que `DB_*` ausentes não criam cliente e que valores completos criam Knex configurado sem realizar consulta ao servidor.
- Integração local inicia Fastify com o cliente Knex real, sem executar consulta SQL, e confirma que o pool fica destruído após `SIGTERM`.
- Inspeção do ambiente em 2026-11-25 encontrou listener na porta 3306, mas não identificou o executável, a conta nem um serviço proprietário; nenhuma tentativa de conexão foi feita.

## Atualização DEV-005 — inclusão de migrações no build

Foi corrigida uma lacuna entre a pasta fonte `apps/api/migrations/` e o diretório que o Knex carrega (`apps/api/dist/migrations/`). O build compila a API e copia somente arquivos JavaScript versionados; também limpa a saída gerada para não reter arquivos obsoletos. Testes isolados cobrem cópia, nomes, divergência, saída obsoleta e diretório vazio. Esta mudança valida o empacotamento local, não a conectividade nem a aplicação/reversão de DDL.

## Atualização DEV-005 — verificação de integridade do build

Adicionado `npm run db:migrations:verify`, que compara os nomes das migrações versionadas em `migrations/` e `dist/migrations/` sem conexão ao banco. O build rejeita arquivos `.js` sem nome no formato `<versão>_<descrição>.js`; diretório compilado ausente e divergência entre fonte/build agora produzem erro explícito. `db:check` executa a mesma comparação antes de consultar versão do servidor e ledger. Testes isolados cobrem igualdade, migração ausente no build e nome inválido. A saída ainda contém zero migrações e não há evidência de execução real no MySQL.

Validação da etapa anterior: `npm run validate` passou com Node.js 26.13.1 e npm 12.2.3: 47 testes, typecheck, build e lint OpenAPI. `node dist/db/migrate.js verify` retornou `Build de migrações íntegro: 0 arquivo(s)` antes da migração inicial.

## Atualização DEV-005 — migração inicial de empresa

Após aprovação da proposta pelo usuário em 2026-11-25, foi criada `apps/api/migrations/202611250001_create_empresa.js`. Ela define `BIGINT UNSIGNED` auto-incremento, razão social, nome fantasia opcional, CNPJ de 14 dígitos, status ASCII/binário ativo/inativo, unicidade do CNPJ enquanto ativo por coluna gerada indexada, timestamps `DATETIME(3)` e InnoDB/utf8mb4. A API configura `time_zone = '+00:00'` ao criar cada conexão, pois `DATETIME` não armazena fuso e `CURRENT_TIMESTAMP` usa o fuso da sessão. Constraints `CHECK` tornam MySQL 8.0.16 o mínimo requerido. `down` remove a tabela e só deve ser exercitado em banco descartável vazio.

Teste automatizado verifica o SQL produzido por `up` e `down` sem conexão. Validação após esta mudança: 50 testes, typecheck, build, lint OpenAPI e verificação do módulo ESM compilado com exports `up`/`down`. Conectividade, aplicação/repetição/rollback em servidor real e compatibilidade da versão do alvo continuam `A validar` até identificar e autorizar a instância de desenvolvimento.
