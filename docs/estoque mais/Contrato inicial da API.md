---
tipo: contrato-api
status: em-consolidacao
produto: Estoque Mais
etapa: item-1
atualizado_em: 2026-11-26
---

# Contrato inicial da API

## Recorte de implementação — 2026-11-26

Para iniciar a integração entre API e aplicativo sem assumir uma mutação de estoque, a primeira fatia WMS a ser refinada tecnicamente é **consulta de saldo** (`GET /api/v1/saldos`). Esta é uma prioridade de engenharia proposta para a primeira leitura ponta a ponta; não substitui a validação do fluxo prioritário com produto/operação nem constitui aceite do piloto.

O contrato candidato recebe filtros opcionais de depositante, armazém, endereço, produto, lote e número de série, sempre limitados pelo escopo obtido no servidor. A resposta paginada distingue quantidade física, reservas ativas, bloqueios não sobrepostos e disponibilidade calculada, além da unidade de medida. Sem correspondência, responde `200` com lista vazia. Página 1, limite padrão 50, máximo proposto 100 e ordenação por dimensões da posição permanecem propostas sujeitas a carga representativa.

Antes de estabilizar e implementar o endpoint, permanecem **A validar**: representação JSON e precisão de quantidades; unidade/conversão; enumeração de condição; formato de IDs; semântica de continuação da página e limites sob carga; autenticação e permissão exata de leitura por perfil. A validação não pode ser inferida apenas do schema OpenAPI. A rota não está implementada.

## Objetivo e status

Esta nota documenta a etapa 1 do plano de desenvolvimento: definir o contrato mínimo entre o aplicativo React Native e a API Fastify executada em Node.js antes da implementação dos endpoints de negócio.

O usuário aprovou manter esta estrutura como norte inicial. Este documento registra a proposta de contrato para revisão e implementação; não declara que a API ou seus comportamentos já estejam implementados, testados ou homologados. As regras de produto e estoque continuam subordinadas a [[Decisões vigentes]], [[Requisitos]] e [[Modelo lógico e conceitual]].

## Matriz de operações — revisão PLAT-02

Esta matriz consolida o escopo das três operações antes de estabilizar seus schemas. Ela deriva regras de [[Decisões vigentes]], [[Requisitos]] e [[Modelo lógico e conceitual]]; onde essas fontes não fecham um detalhe, a lacuna fica explícita.

| Operação | Ator e escopo | Pré-condições | Entrada | Resultado confirmado | Erros de domínio relevantes | Fonte e pendências |
|---|---|---|---|---|---|---|
| `GET /api/v1/saldos` | Usuário autenticado com leitura no perfil e no depositante; o servidor aplica empresa/depositantes autorizados. | Posição e vínculos compatíveis com o escopo; filtros nunca concedem acesso. | Filtros opcionais por depositante, armazém, endereço, produto, lote e série; página e limite. | Página com físico, reservas ativas, bloqueios, disponibilidade calculada e unidade; sem correspondência, `200` com `itens: []`. | `400` filtro inválido; `401` sem autenticação; `403` sem permissão/escopo; `500` inesperado. | RF de consulta e regra de disponibilidade. Enumeração da condição, precisão/unidade serializada, IDs e carga/limites máximos permanecem **A validar**. Paginação por página e ordenação estável por dimensões da posição são propostas iniciais. |
| `POST /api/v1/recebimentos/{id}/confirmacao` | Identidade do usuário vem da sessão. A matriz permite ao operador executar tarefas atribuídas de recebimento e ao conferente registrar conferências/divergências; ela não define qual perfil pode executar este comando de conclusão. | Recebimento existente e acessível, conferências registradas, estado pronto; produto/lote/série e armazém compatíveis. Entrada e movimentos/saldo são atômicos. A transição a partir de `com_divergencia` continua A validar. | ID do recebimento e `Idempotency-Key`; sem corpo, pois o comando confirma dados de conferência já persistidos no servidor. | Estado concluído, horário e movimentos gerados. Repetição com mesma chave e mesmo comando retorna o resultado original. | `400` chave/rota inválida; `401` sem autenticação; `403` sem permissão; `404` inexistente ou fora do escopo; `409` estado não confirmável ou chave reutilizada com conteúdo diferente; `500`. | RF-015/016/017 e modelo de recebimento/conferências/movimentos. Confirmar perfil autorizado à conclusão e tratamento da divergência antes de estabilizar. Retenção/escopo da chave dependem de DEV-005. |
| `POST /api/v1/reservas` | Usuário autenticado com permissão de operar o pedido e o depositante; escopo derivado do item do pedido, nunca de identificadores enviados. | Pedido liberado, vínculos ativos, saldo elegível e reserva atômica sob concorrência; não reduzir estoque físico. Produto serializado exige lote; quantidade precisa reconciliar com as unidades serializadas. | `itemPedidoSaidaId`, quantidade positiva; endereço, lote e números de série podem restringir unidades elegíveis. Se séries forem informadas, devem ser distintas e corresponder à quantidade inteira. | Resposta lista uma ou mais reservas vinculadas a posições; suas quantidades somam a quantidade solicitada. Só confirmar após o servidor concluir. | `400` entrada inválida; `401`; `403`; `404` item inexistente ou fora do escopo; `409` saldo insuficiente, estado incompatível ou chave idempotente conflitante; `500`. | RF-018, regra de disponibilidade, reserva e cardinalidade pedido–itens–reservas. Política de alocação automática, seleção de números de série e critérios de concorrência permanecem **A validar**. Retenção da chave depende de DEV-005. |

### Decisões técnicas provisórias do contrato

- Paginação inicial de saldos por `pagina` e `limite`, padrão 1/50 e máximo 100. Ordenação determinística proposta: `depositanteId`, `armazemId`, `enderecoId`, `produtoId`, `loteId`, `numeroSerieId`, `condicao`, em ordem crescente; a adequação de desempenho será verificada com carga do piloto.
- `x-authentication.required: true` indica que as três operações exigem autenticação sem declarar um mecanismo. O esquema, ciclo de sessão e armazenamento continuam sob PLAT-03. É uma extensão documental e precisa ser substituída pela segurança OpenAPI correspondente após a decisão.
- Quantidades permanecem `number` no rascunho OpenAPI, com precisão serializada **A validar**. Não assumir precisão binária suficiente para cálculo transacional.
- Identificadores continuam strings opacas; formato ainda não decidido.

## Convenções propostas

- Prefixo versionado: `/api/v1`.
- Corpo e respostas em JSON (`application/json`).
- HTTPS em ambientes compartilhados e no piloto.
- O React Native consome a API; somente o serviço Fastify acessa MySQL.
- Nomes de recursos no plural, em português sem acentos no caminho, por exemplo `/recebimentos`, `/saldos` e `/reservas`.
- Datas e horários usam ISO 8601 com fuso explícito. O tipo e a unidade de cada quantidade são declarados no schema do recurso.
- Listagens documentam filtros, ordenação, paginação e limite máximo. O estilo final de paginação permanece **A validar** antes de publicar o contrato estável.
- Identificadores informados pelo cliente não concedem acesso a empresa, armazém ou depositante.

## Autorização e confirmação

Toda leitura e comando verifica identidade, permissão e escopo autorizado no servidor, com negação por padrão. A API não confia em controles de interface para autorizar operações.

Escritas que possam criar ou alterar movimentos aceitam `Idempotency-Key`. Repetir a mesma operação com a mesma chave não pode duplicar efeitos. Reutilizar a chave com conteúdo diferente deve produzir conflito. A retenção da chave e o tratamento de colisão serão definidos junto da implementação transacional.

Operações de estoque só são apresentadas como confirmadas após confirmação do servidor. Rascunho local e requisição pendente não são confirmação.

O mecanismo de autenticação, ciclo de sessão, revogação, recuperação e armazenamento no cliente permanece **A validar** (PLAT-03). O OpenAPI marca as operações como autenticadas por uma extensão provisória; após PLAT-03, a extensão deverá ser substituída pelo esquema de segurança OpenAPI escolhido.

## Formato de erros proposto

Todas as respostas de erro usam o mesmo envelope. `code` é estável para lógica do cliente; `message` é segura para exibição; `requestId` permite localizar o evento nos logs. Erros de validação podem incluir `fieldErrors`. Respostas não expõem stack traces, segredos ou detalhes internos.

```json
{
  "error": {
    "code": "STOCK_INSUFFICIENT",
    "message": "O saldo disponível não cobre esta reserva.",
    "requestId": " identificador-de-correlacao ",
    "fieldErrors": []
  }
}
```

| HTTP | Uso previsto |
|---|---|
| `400` | Corpo ou parâmetros inválidos |
| `401` | Autenticação ausente ou inválida |
| `403` | Usuário autenticado sem permissão para a ação |
| `404` | Recurso inexistente ou não acessível no escopo autorizado |
| `409` | Conflito de estado, saldo ou chave de idempotência |
| `413` | Corpo JSON acima do limite atual de 1 MiB |
| `500` | Falha inesperada, sem detalhes internos na resposta |

Os códigos e exemplos específicos serão enumerados por operação na especificação OpenAPI. Uma falha técnica de integração externa não deve ser apresentada como estado fiscal do documento.

## Operações representativas do contrato

Estas operações delimitam o escopo mínimo do contrato OpenAPI. Os campos de negócio detalhados dependem da revisão dos modelos e requisitos correspondentes.

### Consultar saldo

```http
GET /api/v1/saldos?depositanteId={id}&produtoId={id}&pagina=1&limite=50
```

A resposta distingue quantidades física, reservada e bloqueada, e apresenta disponibilidade como valor calculado. A consulta aplica o escopo autorizado no servidor. Filtros e campos obrigatórios finais serão alinhados ao modelo lógico.

### Confirmar recebimento

```http
POST /api/v1/recebimentos/{id}/confirmacao
Idempotency-Key: {chave-unica}
```

Este comando não envia corpo; confirma os dados de conferência já registrados no servidor.

O contrato descreve sucesso confirmado, dados inválidos, falta de autorização, conflito de estado e repetição idempotente. A implementação deverá gravar movimento e saldo na mesma transação, sem alterar a quantidade prevista de forma indevida.

### Criar reserva

```http
POST /api/v1/reservas
Idempotency-Key: {chave-unica}
Content-Type: application/json
```

A API valida o escopo, o saldo disponível e a quantidade ainda reservável do item antes de confirmar. O corpo contém `itemPedidoSaidaId`, `quantidade` e filtros opcionais de endereço, lote ou séries. Uma resposta bem-sucedida lista as reservas criadas por posição e as quantidades somam o pedido; a solicitação é atômica, então saldo insuficiente ou conflito concorrente não confirma alocação parcial. Reserva não reduz quantidade física. A seleção automática das posições continua **A validar**.

## OpenAPI

O contrato em evolução está em [`apps/api/openapi.yaml`](../../apps/api/openapi.yaml). Ele descreve as três operações de referência, exemplos de sucesso e erros, envelope comum e a verificação de vida do processo. Os campos e decisões ainda em consolidação estão identificados como iniciais/A validar; a especificação não é estável nem prova a implementação dos endpoints. O local `apps/api/` mantém o contrato junto da API.

## Critérios de aceite do item 1

- OpenAPI versionado e validado cobre consulta de saldo, confirmação de recebimento e criação de reserva.
- Cada operação documenta autenticação, autorização, parâmetros, corpos, respostas de sucesso e erros aplicáveis.
- Exemplos cobrem sucesso, validação, falta de autenticação, falta de permissão/escopo e conflito de saldo ou estado.
- Erros usam envelope uniforme e não expõem detalhes internos.
- Idempotência está especificada para comandos de estoque; autorização e confirmação do servidor estão explícitas.
- Paginação está definida para operações de lista antes de endpoints de lista serem considerados estáveis.
- Dúvidas não resolvidas permanecem marcadas **A validar**; nenhuma regra de domínio é inventada pelo contrato.

## Pontos ainda A validar

- Autenticação, ciclo de sessão, revogação, recuperação e armazenamento seguro no cliente (PLAT-03).
- Hospedagem, proxy, HTTPS e execução do aplicativo/API no ambiente do cliente (PLAT-04).
- Campos e restrições finais dos schemas conforme os fluxos e o modelo lógico.
- Validar paginação por página, limites e ordenação com carga representativa do piloto.
- Retenção, persistência e resposta para reutilização de chave idempotente com payload diferente.
- Precisão decimal, unidade e serialização das quantidades; enumeração de condição; formato dos IDs.
- Perfil que pode finalizar recebimento, tratamento da confirmação com divergência e política de alocação de reservas.

## Relação com o backlog

Esta nota detalha **PLAT-02** no [[Desenvolvimento/Plano de desenvolvimento]] e seu plano em [[Desenvolvimento/Plano de implementação - Contrato da API]]. O OpenAPI atual inclui autenticação PLAT-03 e contratos WMS planejados. O código da API e do app contém autenticação inicial local, mas os endpoints WMS descritos nesta nota não estão implementados. PLAT-02 segue em consolidação até validar os pontos A validar e registrar o aceite do contrato.
