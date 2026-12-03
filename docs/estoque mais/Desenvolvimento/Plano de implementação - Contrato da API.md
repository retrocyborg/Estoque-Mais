---
tipo: plano-de-implementacao
status: em-andamento
produto: Estoque Mais
cartao: PLAT-02
atualizado_em: 2026-12-01
---

# Plano de implementação — contrato da API (PLAT-02)

## Objetivo

Consolidar e validar o contrato REST entre o aplicativo React Native e a API Fastify, mantendo o OpenAPI em `apps/api/openapi.yaml` como especificação versionada. O contrato deve orientar a implementação sem antecipar regras de domínio ainda abertas.

**Estado atualizado em 2026-12-01:** contrato em consolidação. O OpenAPI contém as rotas de autenticação implementadas localmente e contratos para saldo, confirmação de recebimento e reserva. PLAT-03 foi aceito; isso remove a dependência decisória de autenticação, mas não finaliza PLAT-02. As rotas WMS seguem apenas no contrato, e o aceite final depende de validar regras de domínio e pontos A validar. A execução de lint registrada abaixo é histórica e não foi repetida nesta atualização.

## Referências e limites

- Cartão **PLAT-02**, no plano de desenvolvimento local `estoque mais/Desenvolvimento/Plano de desenvolvimento.md`.
- [[Contrato inicial da API]] e `apps/api/openapi.yaml`.
- Regras de produto e operação em [[Decisões vigentes]], [[Requisitos]] e [[Modelo lógico e conceitual]].
- Stack aprovada: React Native + TypeScript; Fastify/Node.js + TypeScript; Knex/mysql2; MySQL/InnoDB.
- Escopo inicial do contrato: consulta de saldo, confirmação de recebimento e criação de reserva, além de saúde do processo.
- Fora deste cartão: implementar autenticação (PLAT-03), persistência/migrações (DEV-005), endpoints funcionais, implantação (PLAT-04) ou cliente mobile (DEV-004).

## Sequência proposta

| Ordem | Etapa | Trabalho e entrega | Critério de saída |
|---|---|---|---|
| 1 | Confirmar escopo e fontes | Listar operações do MVP cobertas pelo contrato e mapear cada campo/regra às fontes canônicas. Marcar lacunas sem inferir comportamento. | **Registrado** na matriz da nota [[Contrato inicial da API]]; perfil de conclusão do recebimento e alocação automática de reserva seguem `A validar`. |
| 2 | Fechar convenções compartilhadas | Consolidar versionamento `/api/v1`, JSON, nomes, datas/fuso, identificadores, envelope de erro, códigos HTTP, `requestId` e limites de corpo. | Envelope, `requestId`, limite JSON de 1 MiB e respostas da fundação estão documentados. Autenticação já implementa respostas próprias 401/403/409; semântica e autorização das operações WMS continuam contrato, não comportamento implementado. |
| 3 | Refinar consulta de saldo | Derivar filtros e campos da posição de estoque: empresa/depositante/armazém/endereço/produto/lote/série/condição conforme escopo autorizado e regras aplicáveis. Definir ordenação determinística e paginação. | **Proposta documentada:** paginação 1/50, máximo 100, ordenação crescente pelas dimensões da posição. Validar carga do piloto. Escopo não é concedido por filtro; disponibilidade é calculada e limitada a zero ou mais. |
| 4 | Refinar confirmação de recebimento | Definir se a operação confirma um recebimento previamente conferido ou também recebe dados de confirmação; especificar caminho, cabeçalhos, corpo, resposta idempotente e erros de estado. | **Proposta documentada:** sem corpo; comando confirma dados de conferência persistidos. O endpoint descreve atomicidade e erros; perfil autorizado e divergências precisam de validação de domínio. |
| 5 | Refinar criação de reserva | Identificar a referência autorizada (item de pedido ou outra entidade aprovada), quantidade e dimensões necessárias; definir conflitos e resposta de repetição idempotente. | **Registrado:** sucesso lista reservas por posição e soma à quantidade solicitada; conflito não confirma alocação parcial. Alocação automática/manual, seleção de séries e detalhes de concorrência continuam `A validar`. |
| 6 | Definir padrões transversais ainda pendentes | Propor e registrar limites de paginação, ordenação, precisão/unidade de quantidades, formato dos IDs, enumerações de estado e comportamento para chave idempotente repetida com payload diferente. | Cada proposta está aprovada com justificativa ou permanece explicitamente `A validar`, com dependência e responsável/etapa de resolução indicados. |
| 7 | Incorporar autenticação decidida | Atualizar OpenAPI com bearer e rotas iniciais de autenticação conforme PLAT-03; conferir segurança por operação e regras do lint. | Rotas de autenticação constam no contrato; rotas WMS continuam planejadas. Rever lacunas e confirmar se security-defined pode ser reativada sem estabilizar indevidamente contratos A validar. |
| 8 | Completar OpenAPI e exemplos | Atualizar `apps/api/openapi.yaml` com parâmetros, schemas, required/nullable, limites, respostas e exemplos de sucesso, validação, não autenticado, sem escopo/permissão e conflito. | **Rascunho atualizado e lintado** para as três operações, com exemplos e extensão provisória de autenticação requerida. |
| 9 | Validar e sincronizar documentação | Executar lint OpenAPI e revisão cruzada do contrato com a nota e plano; registrar comandos, versões, resultado e pendências. Atualizar [[Contrato inicial da API]] e esta nota por readback. | Lint passou; documentação foi sincronizada e lida de volta. Aceite final de PLAT-02 permanece pendente das validações de domínio, PLAT-03 e decisões marcadas `A validar`. |

## Decisões e dependências

| Ponto | Situação atual | Tratamento neste plano |
|---|---|---|
| Autenticação e ciclo de sessão | PLAT-03 aceito; código local na API e cliente de login no app | Contrato de autenticação atualizado. Validar implementação integrada; aceite não decorre apenas da decisão nem do OpenAPI. |
| Campos de domínio e restrições | Dependem de requisitos e modelo lógico | Derivar das fontes canônicas; qualquer conflito ou ausência vira `A validar`, sem completar por conveniência técnica. |
| Paginação, limites e ordenação | Proposta inicial: página 1, limite padrão 50/máximo 100, ordenação crescente pelas dimensões da posição | Não está estabilizada; confirmar com carga representativa do piloto antes de publicar contrato estável. |
| Chave de idempotência | Obrigatória nos comandos de estoque; retenção e colisão ainda pendentes | Definir escopo da chave, janela de retenção, armazenamento e resposta a payload divergente em conjunto com transação e persistência (DEV-005/implementação transacional). |
| Revisão do fluxo de confirmação de recebimento | Matriz e OpenAPI agora propõem comando sem corpo sobre conferências persistidas | Confirmar perfil com permissão de finalização e transição permitida quando há divergência. |
| Política de alocação da reserva | Endereço/lote podem restringir a posição; seleção automática não está descrita no domínio | Validar política de seleção antes de estabilizar entrada e resultado da operação. |
| Contrato versus implementação | Health checks e rotas de autenticação estão no código; operações WMS permanecem somente no OpenAPI | Não tratar contrato WMS como endpoint funcional; implementar e validar em cartões próprios. |

## Critérios de aceite de PLAT-02

- `apps/api/openapi.yaml` descreve saldo, confirmação de recebimento e criação de reserva com parâmetros, corpos quando aplicáveis, schemas, respostas e erros.
- Contrato e documentação mantêm `/api/v1`, JSON, envelope uniforme, `requestId`, confirmação explícita do servidor e idempotência nos comandos de estoque.
- Exemplos cobrem sucesso, validação, ausência de autenticação, falta de permissão/escopo e conflitos aplicáveis.
- Paginação, limites e ordenação de operações de lista estão definidos antes de sua estabilização.
- Autorização é responsabilidade do servidor e identificadores de entrada não ampliam o escopo autorizado.
- Nenhum campo ou transição contradiz as fontes canônicas; dúvidas permanecem marcadas `A validar`.
- Lint OpenAPI passa e evidências da revisão são registradas.
- A nota declara claramente que PLAT-02 define contrato; não comprova implementação, integração mobile, persistência ou homologação.

## Evidências a registrar ao executar

- Revisão de cada operação contra as fontes canônicas e decisões resultantes.
- Versões das ferramentas e comando/resultado do lint OpenAPI.
- Lista de pendências `A validar` e dependências para PLAT-03, DEV-005 e PLAT-04.
- Readback do OpenAPI e das notas alteradas.

### Evidência já coletada em 2026-11-25

- `apps/api/openapi.yaml` atualizado para OpenAPI 3.1.0, versão informativa 0.2.0, com exemplos das três operações, respostas comuns e extensão `x-authentication` que registra requisito sem escolher o mecanismo.
- Revisão cruzada feita contra [[Decisões vigentes]], [[Requisitos]], [[Modelo lógico e conceitual]], a fundação `apps/api/src/app.ts` e o backlog PLAT-02.
- A matriz aprovada já distingue operador (executa tarefas atribuídas de recebimento) e conferente (registra conferências/divergências); nenhuma das fontes define quem pode executar o comando final nem a transição permitida após `com_divergencia`. O contrato agora registra a capacidade já definida e mantém apenas essas lacunas como `A validar`.
- A busca nas notas de [[Entidades/Reserva de estoque]], [[Entidades/Item de pedido de saída]], [[Identidade Visual/Plano de interface]] e [[Orientações UX/Orientações para design de UX]] não encontrou política vigente que determine seleção automática ou escolha de posição pelo operador; a regra permanece `A validar`.
- O schema de reserva rejeita lista de séries vazia e duplicada; a descrição exige validação de quantidade inteira compatível e vínculo da série ao produto/lote autorizado. Produto serializado sempre exige lote, conforme regras vigentes do modelo.
- A resposta de reserva agora suporta múltiplas alocações por posição e documenta a soma igual à quantidade solicitada, coerente com a cardinalidade a preservar indicada em [[Referência para elaboração do modelo conceitual]]. A regra de seleção continua aberta.
- Redocly CLI 2.83.0 validou o arquivo sem erros ou avisos com Node.js v26.13.1: `npm run openapi:lint`.
- `npm run openapi:lint` com Node global v18.16.0 falha antes da validação porque a CLI exige runtime mais recente; repetido com Node 26 temporário precedendo o PATH, o script documentado concluiu com sucesso. A instalação global do operador ainda precisa ser corrigida para uso sem runtime temporário.
- `git diff --check` não encontrou erros de whitespace nos documentos/ API; exibiu apenas aviso de conversão LF/CRLF no `.gitignore`, arquivo preexistente já modificado.
- Não foram adicionados endpoints funcionais nem executados testes de aplicação nesta etapa documental.

### Evidência complementar em 2026-11-25

- A fundação DEV-003 agora tem testes automatizados versionados em `apps/api/test/`: configuração, `GET /health/live`, limite do corpo e envelopes `400`, `404`, `413` e `500` com `requestId` e mensagem interna protegida.
- Na evidência complementar original de PLAT-02, 25 testes passaram com Node.js v26.13.1 e npm 9.5.1; treze cobrem os módulos puros de disponibilidade e validação de alocação, ainda fora das rotas e do banco. A suíte atual totaliza 41 testes após a integração do cliente Knex e as verificações de estado de DEV-005; veja [[Plano de validação técnica - API]].
- A suíte não cobre regras WMS, autenticação, autorização, MySQL, transações ou concorrência. Isso não altera o status de revisão do PLAT-02 nem autoriza implementação das operações de negócio.

## Próximos passos para concluir PLAT-02

1. Validar qual perfil, dentre os papéis existentes, pode executar a conclusão e qual transição é permitida quando o recebimento está `com_divergencia`; a matriz de capacidades de operador e conferente já está refletida no contrato.
2. Definir alocação da reserva, inclusive divisão entre posições/lotes e exigência de série conforme produto.
3. Definir precisão decimal/unidade e representação de quantidades no JSON; revisar enumeração de condição e formato de identificadores.
4. Exercitar paginação e limite com volume representativo do piloto; manter 1/50/100 como proposta até haver essa evidência.
5. Fechar autenticação em PLAT-03 e trocar `x-authentication` pelo security scheme OpenAPI; reativar `security-defined`.
6. Definir persistência, escopo e retenção de `Idempotency-Key` com DEV-005 e as transações.
7. Atualizar exemplos e schemas conforme essas decisões, executar lint OpenAPI e só então registrar o aceite final de PLAT-02.

Os endpoints de negócio continuam fora do escopo documental deste cartão; sua implementação e validação transacional ocorrerão nos cartões de serviço/domínio correspondentes.
