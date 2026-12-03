---
tipo: maquina-de-estados
status: aprovado-para-mvp-inicial
produto: Estoque Mais
escopo: agendamento-recebimento-divergencia
atualizado_em: 2026-12-02
---

# Estados e transições do piloto: agendamento, recebimento e divergências

## Princípios

- Agendamento, recebimento e tratativa de divergência são ciclos relacionados, mas separados. Concluir um não deve apagar ou sobrescrever o histórico dos outros.
- A conferência registra quantidades; não altera saldo. A entrada física só ocorre na confirmação autorizada do recebimento.
- Recontagens são novas observações append-only.
- Recebimento concluído, decisão aprovada e movimento no ledger não são editados diretamente. Correção posterior gera evento/movimento compensatório autorizado.
- Falta, excesso, avaria, suspeita e produto divergente seguem os destinos já informados. Bloqueio/quarentena é motivo/restrição de disponibilidade, não um estado independente de saldo.

Os estados e transições deste documento foram confirmados pelo usuário para o MVP inicial em 2026-12-02. API e persistência implementam parte do ciclo, incluindo histórico append-only de tratativa e transcrição da decisão do depositante; a liberação formal do bloqueio e as configurações dependentes do armazém continuam pendentes.

## Agendamento

| Estado | Significado | Transições aprovadas | Papel e condição |
|---|---|---|---|
| `rascunho` | Registro incompleto ainda não submetido | `agendado`, `cancelado` | Time de agendamento completa armazém, depositante, janela, ao menos uma referência de NF e comprovante; cancelar exige motivo |
| `agendado` | Janela reservada e documentos vinculados | `confirmado`, `cancelado`, `nao_compareceu`, `em_recebimento` | Time de agendamento confirma ou cancela com motivo; comparecimento inicia recebimento; ausência só após janela definida |
| `confirmado` | Agendamento confirmado para as partes | `cancelado`, `nao_compareceu`, `em_recebimento` | Cancelamento com motivo; operador ou conferente atribuído registra chegada e inicia recebimento |
| `em_recebimento` | Recebimento operacional vinculado foi iniciado | `concluido` | Estado sincronizado ao ciclo do recebimento vinculado; não cancelar após início, registrar ocorrência e tratar quantidades presentes |
| `nao_compareceu` | Janela expirou sem check-in | terminal | Time de agendamento ou supervisor registra após fim da janela, com ator e horário; novo atendimento exige novo agendamento ou reabertura autorizada e auditada |
| `cancelado` | Agendamento encerrado antes do início físico | terminal | Guardar motivo, autor e horário; novo atendimento exige novo agendamento |
| `concluido` | Recebimento vinculado concluiu | terminal | Manter vínculos e documentos consultáveis; correções ficam no recebimento/movimentos compensatórios |

### Dados e mudanças do agendamento

O conjunto mínimo aprovado é armazém, depositante, janela de data/hora com fuso, uma ou mais referências de NF, comprovante de agendamento, estado e ator/timestamps. Alteração após confirmação cria histórico com valor anterior, novo valor, autor, horário e motivo. FocusNFe não é usada para validar ou consultar as referências neste recorte.

## Recebimento

Estados aprovados para o MVP inicial, já registrados como base em [[Modelo lógico e conceitual]]:

| Estado | Significado | Transições aprovadas | Condições |
|---|---|---|---|
| `rascunho` | Recebimento criado, ainda não disponível para conferência | `aguardando`, `cancelado` | Vincular ao agendamento; cancelamento somente antes da atividade física e com motivo |
| `aguardando` | Pronto para iniciar | `em_conferencia`, `cancelado` | Documentos/referências e atribuição disponíveis; início por operador/conferente atribuído |
| `em_conferencia` | Contagens e identificação estão sendo registradas | `com_divergencia`, `concluido` | Registrar previsto, contado, unidade e rastreabilidade requerida; não movimenta saldo |
| `com_divergencia` | Há diferença ou exceção em tratativa | `em_conferencia`, `concluido` | Recontagem volta à conferência sem apagar observações; conclusão exige decisões e segregação aplicáveis registradas |
| `concluido` | Entrada física aceita e confirmada no ledger | terminal | Confirmar uma única vez, de forma atômica e idempotente; alteração direta proibida |
| `cancelado` | Recebimento cancelado antes de entrada física | terminal | Exige papel autorizado, motivo e ausência de movimento confirmado |

### Regra aprovada para conclusão com falta

Confirmar somente a quantidade fisicamente recebida, concluir o recebimento e manter a quantidade faltante como divergência `pendente` vinculada, sem encerramento automático. A confirmação registra as linhas aceitas e deixa explícita a diferença.

Excesso, avaria, suspeita ou produto divergente só podem ser confirmados se a identidade, quantidade e destinação física estiverem registradas. Itens bloqueados vão para um ou mais endereços de quarentena/gaiola configurados para o armazém e permanecem indisponíveis. Se o endereço necessário não estiver configurado, a linha não pode ser colocada em posição normal nem liberada.

## Tratativa de divergência

O estado da tratativa não substitui o estado físico/bloqueio do estoque. A tratativa segue este fluxo aprovado:

| Estado | Significado | Transições aprovadas |
|---|---|---|
| `registrada` | Diferença detectada e evidência inicial gravada | `em_tratativa`, `aguardando_decisao` |
| `em_tratativa` | Time de produtos está apurando e tratando com o depositante | `aguardando_decisao`, `resolvida` |
| `aguardando_decisao` | Aguarda decisão do depositante, supervisor ou outro papel autorizado | `em_tratativa`, `resolvida` |
| `resolvida` | Destinação registrada e executada conforme autorização | terminal; correção posterior cria evento novo |
| `anulada` | Registro comprovadamente duplicado ou incorreto | terminal; requer motivo e aprovação de supervisor |

Regras por tipo:

- **Falta:** permanece `pendente` até segunda ordem. Sem fechamento automático, baixa fictícia ou criação automática de pedido complementar.
- **Excesso:** começa segregado e bloqueado. Se marcado para entrega, registrar solicitação e autorização do supervisor. A execução física da entrega e seu vínculo com fluxo de saída precisam ser definidos antes de movimentar saldo.
- **Avaria/suspeita:** bloquear a quantidade afetada e direcionar para quarentena/gaiola configurada. A decisão do depositante e a aprovação aplicável precedem qualquer liberação.
- **Produto divergente:** identificar produto esperado e observado; bloquear e segregar. Não substituir o SKU esperado silenciosamente.
- **Lote/série divergente:** suspender confirmação da linha até conferência; manter valor esperado/observado e não sobrescrever identidade.

## Transições proibidas

- Confirmar recebimento quando a validação de empresa/depositante/armazém, produto, lote/série ou autorização falhar.
- Cancelar depois de movimento físico confirmado ou editar recebimento concluído.
- Liberar quantidade bloqueada sem decisão e evidência exigidas.
- Marcar agendamento como concluído sem vínculo com recebimento concluído.
- Repetir comando de confirmação e gerar entrada duplicada.
- Tratar falha de rede como confirmação ou usar saldo em cache para decidir a operação.

## Regras aprovadas e detalhes de execução

- O time de agendamento confirma/cancela conforme estado; operador ou conferente atribuído registra chegada. Janela e fuso são parâmetros do armazém, com fuso explícito no dado persistido.
- A falta não impede registrar a quantidade efetivamente recebida; permanece pendente até segunda ordem.
- Excesso fica segregado. O time de produtos pode solicitar destinação; supervisor autoriza a marcação para entrega. A retirada física e o movimento de saída são registrados em fluxo separado de expedição, fora deste recorte de recebimento.
- Supervisor aprova liberação de excesso, bloqueios/ajustes na alçada definida e anulação de registros; decisão do depositante é sempre registrada como decisão do representante autorizado, nunca substituída pelo time interno.
- O armazém configura um ou mais endereços de quarentena/gaiola e associa motivos/categorias conforme sua organização. O ensaio usa endereços fictícios configurados.
- Cancelamento antes do início físico exige motivo. Após início, registra-se ocorrência e trata-se o que foi recebido; registros concluídos são imutáveis e correções usam evento/movimento compensatório.
- Antes da implementação, fechar campos exatos, constraints, códigos HTTP, armazenamento/retenção de anexos e mapeamento dos estados para enumerações de banco/API.

## Referências

- [[Matriz de permissões do piloto]]
- [[Catálogo de motivos e evidências do piloto]]
- [[Modelo lógico e conceitual]]
- [[Requisitos]]
- [[Decisões vigentes]]
