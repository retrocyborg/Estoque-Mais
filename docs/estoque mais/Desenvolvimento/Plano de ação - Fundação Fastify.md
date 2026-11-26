---
tipo: plano-de-acao-tecnica
status: verificado
produto: Estoque Mais
etapa: item-2
atualizado_em: 2026-11-25
---

# Plano de ação — Fundação Fastify

## Objetivo

Preparar a base mínima da API do Estoque Mais com Fastify em Node.js e TypeScript. A etapa cria o serviço, inicialização, configuração validada, endpoint de saúde e tratamento uniforme de erros. Não implementa autenticação, banco ou regras de negócio de estoque.

**Status:** implementado e verificado em 2026-11-25 para a fundação sem persistência. A stack de referência é React Native + TypeScript, Fastify/Node.js + TypeScript, Knex/mysql2 e MySQL/InnoDB. O serviço ainda não implementa autenticação, banco ou regras de negócio de estoque.

## Dependências e bloqueios

- **PLAT-02 / item 1:** o rascunho `apps/api/openapi.yaml` passou pelo lint OpenAPI. Os campos operacionais e a autenticação continuam sujeitos a revisão.
- **Organização do serviço:** `apps/api/` foi escolhido, com `package.json` e comandos próprios, preservando os scripts legados da raiz.
- **Node.js:** `.node-version` seleciona Node 26; o pacote declara Node `>=24` e npm `>=10`, com `engine-strict`. A máquina forneceu Node 18.16 no PATH; as verificações foram executadas usando Node 26.13.1 temporário, sem atualizar a instalação global.

## Ações em ordem

| Ordem | Ação | Entrega/critério |
|---|---|---|
| 1 | Gerar e revisar o rascunho OpenAPI mínimo; validar o arquivo e confirmar envelope de erro, `requestId` e códigos HTTP usados pela fundação. | `apps/api/openapi.yaml` passou pelo lint; schemas de negócio permanecem iniciais. |
| 2 | Fixar `apps/api/`, Node.js 26 e comandos isolados de instalar, desenvolver, compilar e iniciar. | Registrado em `apps/api/`; scripts do protótipo da raiz preservados. |
| 3 | Criar o pacote da API com Fastify e TypeScript, configurações de compilação e scripts de execução. | Compilação concluída com Node 26.13.1; servidor iniciou em `127.0.0.1:3001`. |
| 4 | Implementar leitura e validação da configuração de ambiente. | Porta inválida foi rejeitada; erro não exibiu valor sensível. |
| 5 | Separar criação da aplicação Fastify da abertura do listener. | `buildApp` foi exercitado por `inject`; `server.ts` inicia o listener separado. |
| 6 | Registrar o identificador de requisição e o tratamento central de exceções. | Erro inesperado retornou envelope, status `500` e `requestId`, sem mensagem interna. |
| 7 | Adicionar tratamento uniforme para rota inexistente e erro de validação de entrada. | Respostas `404` e `400` foram verificadas no formato do contrato. |
| 8 | Adicionar endpoint de saúde de processo, proposto como `GET /health/live`. | Respondeu `200` com `{"status":"ok"}`; não verifica banco. |
| 9 | Criar testes automatizados repetíveis para configuração, health check, ciclo do listener HTTP, encerramento por sinal, limite de corpo e envelopes `400`, `404`, `413` e `500`. | `npm test` cobre os casos da fundação; fluxos de negócio e persistência permanecem fora desta suíte. |
| 10 | Registrar evidências de aceite e atualizar o estado do cartão DEV-003. | Evidências registradas nesta nota; DEV-003 implementado e verificado no escopo desta fundação. |

## Propostas técnicas a confirmar na implementação

- Configuração por variáveis de ambiente, com nomes e valores padrão documentados; porta e host devem poder ser configurados sem alterar código.
- Respostas JSON e limite explícito de tamanho do corpo para requisições JSON.
- `requestId` gerado pelo servidor quando não houver identificador confiável na requisição; não confiar cegamente em valor enviado pelo cliente.
- Endpoint de saúde fora de `/api/v1`, por ser diagnóstico do processo e não recurso de negócio.
- Sem conexão ou verificação de MySQL nesta etapa. A checagem de dependências será considerada quando persistência e implantação forem implementadas.

## Evidência de aceite prevista

Registrar versão de Node.js e dependências, comandos usados e resultados observados para:

1. inicialização com configuração válida;
2. falha de inicialização com configuração inválida;
3. resposta do endpoint de saúde;
4. resposta uniforme de rota inexistente;
5. resposta segura para falha inesperada, com `requestId` e sem detalhes internos.

### Evidência registrada em 2026-11-25

- `npm install` instalou dependências; auditoria reportou zero vulnerabilidades.
- `npm run build` concluiu sem erros usando Node 26.13.1.
- `npm run typecheck` concluiu sem erros.
- `npm run openapi:lint` validou `openapi.yaml`.
- Na conclusão original de DEV-003, `npm run validate` passou com 25 testes: os casos da fundação listados acima mais 13 testes de disponibilidade e validação de alocações em módulos de domínio separados, ainda não conectados a rotas ou banco. A suíte atual totaliza 41 testes; ver [[Plano de validação técnica - API]].
- `npm run typecheck` verifica fontes e testes por `tsconfig.test.json`; `npm run build` compila a aplicação de produção.
- Testes e comandos passaram com Node 26.13.1 temporário; o script `openapi:lint` não funciona com o Node global 18.16.0.
- `npm run dev` iniciou via `tsx watch`; servidor compilado também iniciou em `127.0.0.1:3001`. `GET /health/live` respondeu `200` e `{"status":"ok"}`.
- Verificação isolada por `Fastify.inject`: rota ausente `404/NOT_FOUND`; schema inválido `400/VALIDATION_ERROR`; exceção inesperada `500/INTERNAL_ERROR` sem vazar a mensagem interna; configuração com `PORT=0` foi rejeitada.
- O Node global disponível continua em `18.16.0`; testes/compilação usaram Node 26.13.1 obtido temporariamente no cache npm. O operador deve instalar Node 26 e npm 10+ para executar os comandos normalmente.
- A regra de lint OpenAPI `security-defined` está temporariamente desativada em `redocly.yaml`, pois o esquema de autenticação depende de PLAT-03; reativá-la após escolher e documentar a autenticação.

## Fora do escopo

- autenticação, sessão, autorização e armazenamento de credenciais no React Native (PLAT-03);
- conexão Knex/mysql2 ou migrações MySQL (DEV-005);
- endpoints de saldo, recebimento, reserva ou qualquer regra transacional;
- proxy, HTTPS de produção, publicação e atualização no ambiente do cliente (PLAT-04);
- observabilidade operacional completa, métricas, alertas e integração FocusNFe.

## Relação com o backlog

Este plano detalha **DEV-003** do [[Plano de desenvolvimento]]. **PLAT-02** é pré-requisito. DEV-004 (aplicativo React Native) pode evoluir em paralelo após o contrato estar disponível, mas não altera o escopo desta fundação.
