---
tipo: plano-de-validacao-tecnica
status: parcial-implementado
produto: Estoque Mais
cartao: DEV-007
atualizado_em: 2026-12-01
---

# Plano de validação técnica — API

## Objetivo e situação

Definir uma rotina local, repetível e vinculada ao escopo real implementado da API. Esta primeira fatia cobre a fundação Fastify e o contrato OpenAPI; não substitui a estratégia integral proposta em [Qualidade de software](../../../estoque%20mais/Desenvolvimento/Qualidade%20de%20software.md).

**Situação atual em 2026-12-01:** implementado parcialmente em `apps/api/`. O comando `npm run validate` executa testes automatizados, typecheck, build e lint OpenAPI. Os resultados e a contagem de testes registrados nesta nota são históricos; não foram executados ou recontados nesta atualização. A autenticação foi adicionada ao código depois das evidências de 2026-11-25, mas não há teste de autenticação/MySQL ponta a ponta na suíte observada. Não há pipeline CI nem validação de operações WMS ou operação no piloto.

## Rotina local

Executar em `apps/api/` com as versões requeridas no `README.md`:

```powershell
npm ci
npm run validate
```

| Verificação | Escopo atual | Evidência |
|---|---|---|
| Testes automatizados | Configuração, ciclo Fastify/Knex sem consulta MySQL, envelopes de erro, estado/empacotamento de migrações, disponibilidade e validação pura de alocação | Registro histórico de 41 testes em 2026-11-25; total atual não recontado. Não cobre integração da autenticação com MySQL, rotas WMS nem concorrência |
| Typecheck | Fontes da API e arquivos de teste | Código de saída de `tsc --noEmit -p tsconfig.test.json` |
| Build | Compilação TypeScript da API | Código de saída de `tsc -p tsconfig.json` |
| Contrato OpenAPI | Validade estrutural do `openapi.yaml` via Redocly | Resultado de `redocly lint openapi.yaml` |

Executar verificações específicas separadamente também é permitido (`npm test`, `npm run typecheck`, `npm run build`, `npm run openapi:lint`). Registrar no relatório qual comando foi executado; uma etapa isolada não equivale a `validate` completo.

## Rastreabilidade atual

| Cartão/regra | Evidência configurada | Estado |
|---|---|---|
| DEV-003 — configuração, erros e health check | Testes de configuração, envelopes de erro e `GET /health/live`; build e typecheck | Implementado e verificado nesta fundação |
| RF-010/RF-011 — saldo não negativo e cálculo de disponibilidade | Testes unitários do módulo puro `src/domain/stock-availability.ts`, com decimais em string e unidade | Cálculo implementado e testado; ainda desconectado de API, persistência e concorrência |
| RF-018 — validação de reserva elegível | Testes unitários do módulo puro `src/domain/reservation-allocation.ts`; total alocado igual ao pedido e cada parcela dentro da disponibilidade | Validação implementada; seleção de posições, transação atômica e concorrência ainda não implementadas |
| PLAT-02 — contrato da API | Lint OpenAPI e revisão documental das operações propostas | Em consolidação; aceite final depende dos pontos `A validar` e PLAT-03 |
| QUA-02/QUA-03 — integridade transacional/idempotência | Nenhuma implementação ou teste de banco | Não implementado; depende do domínio, persistência e cartões de recebimento/reserva/expedição |
| QUA-04 — autorização e isolamento | Autenticação/sessões locais existem; autorização de operações WMS e acesso a dados operacionais ainda não existem | Autorização WMS não implementada; depende de DEV-011B e testes de integração |
| QA-001 — aceite operacional | Não há fluxos WMS funcionais | Não executado; depende das operações e dados correspondentes |

## Limites e próximas etapas

- O lint valida a estrutura do contrato, não a fidelidade de cada regra de negócio nem comportamento em execução.
- A suíte atual não usa MySQL, não testa transações concorrentes, isolamento por depositante, idempotência persistida, chamadas mobile ou dispositivos de armazém.
- Não há configuração de CI no repositório; decidir pipeline e gates obrigatórios após estabelecer o fluxo de integração.
- Ao implementar cada operação, acrescentar testes unitários de domínio, integração Fastify/MySQL e cenários transacionais concorrentes conforme os critérios e fontes canônicas; QA-001 exige evidência de aceite separada.
- Atualizar este plano com requisitos, cenários, comando/ambiente, resultado e limitações observadas. Não marcar requisito como verificado com base apenas em build ou lint.

## Evidência desta etapa

- `apps/api/package.json` oferece `npm run validate` para as quatro verificações locais na ordem documentada.
- Validação após incluir DEV-005 parcial: `npm run validate` passou em 2026-11-25 com Node.js 26.13.1 e npm 12.2.3: 33 testes, typecheck, build e lint OpenAPI. O npm 12 foi executado pelo runtime Node 26; o npm global 9.5.1/Node 18.16.0 não satisfaz os engines declarados.
- `npm ci --offline` concluiu a reprodução limpa a partir do cache disponível, reportou zero vulnerabilidades e bloqueou o postinstall de esbuild; o binário esbuild respondeu à consulta de versão e a suíte passou.
- Os 8 novos testes cobrem validação de configuração `DB_*`, precedência/carregamento de `.env` e configuração do cliente Knex, sem abrir conexão. O runner de migrações sem configuração foi executado e encerrou com mensagem segura antes de tentar conexão.
- A regra `security-defined` do Redocly continua desativada até a decisão de autenticação em PLAT-03; o lint estrutural não representa aprovação de segurança.
- O módulo de disponibilidade exige unidade explícita e falha fechado se reservas mais bloqueios excederem o físico. Sua aritmética decimal interna não decide precisão de armazenamento nem representação JSON; a atomicidade e a ausência de sobreposição ainda precisam ser garantidas pelos serviços e banco.
- O validador de reserva verifica integralidade da solicitação e posição elegível antes de qualquer gravação. Só não há gravação: a garantia de “tudo ou nada” em produção depende da transação MySQL e de proteção contra concorrência ainda inexistentes.
- Validação atual em 2026-11-25 com Node.js 26.13.1 e npm 12.2.3: `npm run validate` passou com 41 testes, typecheck, build e lint OpenAPI. Os testes adicionais confirmam que o leitor de migrações não chama `list`, `latest` ou `rollback`, que a criação opcional e o ciclo Fastify/Knex não consultam o servidor e que o pool fecha no encerramento da aplicação, inclusive em falha de bind.
- `node dist/db/migrate.js check` sem `DB_*` encerrou com mensagem segura antes de criar a conexão. Não há `.env` local, credenciais ou instância MySQL autorizada confirmada; nenhuma consulta foi feita ao banco.
