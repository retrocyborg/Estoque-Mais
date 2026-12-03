---
tipo: plano-de-execucao-piloto
status: ensaio-sintetico-aprovado; execução-pendente; piloto-operacional-A-validar
produto: Estoque Mais
atualizado_em: 2026-12-02
---

# Plano de execução do piloto: recebimento e saldo

## Objetivo

Entregar e validar uma fatia operacional que registre recebimento, trate divergências segundo regra aprovada, confirme entrada física, mova mercadoria para endereço ativo e permita consultar saldo reconciliável por produto, lote/série e endereço.

Este plano organiza o trabalho técnico e a validação. Está aprovado executar primeiro um ensaio controlado com dados e participantes fictícios. Esse aceite não aprova local, usuários, regras ainda não detalhadas, metas ou uso com estoque real; o piloto operacional continua `A validar` com os responsáveis da operação.

## Linha de base do checkout

- Há API Fastify/TypeScript com autenticação e sessões. O código ainda não aplica autorização WMS por perfil e depositante.
- Existem migrações de empresa, organização/armazém, catálogo, ledger de estoque e autenticação. Não há tabelas de recebimento, conferência ou putaway.
- Há utilitários de domínio para disponibilidade e alocação de reservas; isso não equivale a endpoints WMS nem a uma rotina transacional de escrita de estoque.
- O app mobile tem login, sessão e troca obrigatória de senha, mas ainda não executa recebimento ou consulta operacional.
- A PWA é demonstrativa e não será a interface de execução do piloto.
- A integração com MySQL foi verificada em instância descartável. O banco configurado no projeto segue sem conexão validada; toda implementação deve poder avançar primeiro com testes unitários e integração isolada.

## Fatias de entrega

| Fatia | Entrega | Critério de saída | Estado |
|---|---|---|---|
| 0. Ensaio e decisões operacionais | Preparar cenário sintético com supervisor, time de agendamento, time de produtos, operador, conferente e administrador fictícios; auditor somente leitura opcional | Cenário normal e divergências executáveis; políticas aprovadas aplicadas; dados de demonstração identificados e isolados de ambientes operacionais | Recorte e artefatos aprovados; dataset, preparação e execução pendentes |
| 1. Modelo e contrato | Modelo mínimo de recebimento, itens, contagens, decisão de divergência e referência ao ledger; OpenAPI para criar/localizar/conferir/decidir/confirmar e consultar saldo | Payloads, invariantes e restrições técnicas definidos sem conflito com decisões aprovadas | Pode avançar com a base aprovada; detalhes técnicos dos campos/anexos ainda pendentes |
| 2. Persistência e segurança | Migrações incrementais, autorização por empresa/depositante/armazém e serviço transacional idempotente | Ciclo de migração em MySQL descartável; isolamento negativo entre depositantes; retry não duplica movimento; concorrência e rollback de transação cobertos | Bloqueado pelo modelo; banco local não necessário nesta fase |
| 3. API de recebimento | Abrir/consultar recebimento, registrar conferências append-only, listar divergências, registrar decisão autorizada e confirmar entrada física | Testes de sucesso, excesso/falta, recontagem, permissão negada, duplicata e falha transacional passam | Bloqueado pela fatia 2 |
| 4. Putaway e saldo | Transferir quantidades recebidas para endereços ativos e consultar saldo com filtros de produto/lote/endereço | Transferência atômica; saldo igual à soma do ledger; endereço inativo e lote/série inválidos são recusados | Bloqueado pela fatia 3 |
| 5. Fluxo mobile | Telas de lista/detalhe, leitura/entrada de quantidades, divergência, confirmação, putaway e consulta | Fluxo concluído em aparelho/emulador contra API de teste; carregamento, vazio, erro, retry e sessão expirada tratados | Bloqueado pelo contrato/API |
| 6. Ensaio sintético e aceite técnico | Dataset inteiramente fictício, roteiro por papel, reconciliação inicial/final e validação separada da prévia de saldo inicial | Fluxos normais e divergências passam; perfis simulados respeitam permissões; nenhum dado fictício é carregado em banco operacional | Aprovado para execução após fatias 0–5; ainda não executado |

## Invariantes técnicas obrigatórias

1. Toda escrita valida empresa, depositante, armazém, produto e vínculo ativo no servidor; identificadores enviados pelo app não concedem acesso.
2. A conferência não altera saldo. A entrada física só é criada ao confirmar um recebimento conforme regra aprovada.
3. A mesma chave idempotente com mesmo conteúdo retorna o resultado já criado; a mesma chave com conteúdo diferente gera conflito.
4. O supervisor tem permissão para autorizar a entrega/liberação do excesso, com decisão explicitamente registrada.
5. O time de agendamento mantém agendamentos e seus documentos; o time de produtos trata CT-e, relatórios e divergências/avarias com o depositante. O operador executa conferência e putaway.
6. Ledger confirmado é append-only na aplicação. Correção posterior usa movimento compensatório autorizado e auditado.
7. Putaway grava saída da posição de origem e entrada no destino dentro da mesma transação, preservando lote/série e unidade.
8. Quantidades usam decimal no banco e representação segura na API; não usar ponto flutuante para cálculo de estoque.
9. Operações concorrentes não podem criar saldo negativo, duplicar confirmação ou exceder a quantidade permitida pela regra aprovada.
10. Erro/retry de rede não pode ser exibido como conclusão. A interface consulta o estado pelo identificador/chave antes de oferecer nova confirmação.
11. Logs e auditoria registram ator, instante, ação, entidade, justificativa aplicável e correlation ID sem credenciais, tokens ou payload sensível.

## Matriz mínima de validação

| Cenário | Resultado esperado |
|---|---|
| Recebimento dentro da quantidade esperada | Conferência e confirmação registradas; uma única entrada no ledger |
| Falta | Registrar previsto, contado e faltante; receber a quantidade efetivamente presente, manter a diferença pendente até segunda ordem e não encerrá-la automaticamente |
| Excesso | Manter separado por padrão; não entregar/liberar até essa destinação ser explicitamente marcada por papel autorizado |
| Avaria ou suspeita de qualidade | Registrar quantidade e evidência disponível; separar em quarentena/gaiola definida pelo armazém e tratar com o depositante; manter bloqueada até disposição |
| Produto divergente | Separar em quarentena/gaiola definida pelo armazém e tratar com o depositante; manter bloqueado até decisão |
| Lote ou série divergente | Bloquear confirmação da linha até identificação ser conferida; não substituir identidade silenciosamente |

| Recontagem | Nova observação preservada; observação anterior não sobrescrita |
| Produto com lote obrigatório sem lote | Recusado antes de gravar movimento |
| Série repetida ou incompatível com produto/lote | Recusada sem alteração parcial |
| Depositante fora do escopo do usuário | Acesso negado, inclusive por troca de ID na requisição |
| Confirmação repetida e retry após timeout | Uma entrada; resposta recuperável pelo mesmo identificador idempotente |
| Duas confirmações concorrentes | No máximo uma efetiva para o mesmo recebimento/quantidade |
| Putaway para endereço inativo | Recusado; posições e ledger permanecem intactos |
| Falha entre pernas de transferência | Rollback integral; origem e destino sem mudança parcial |
| Consulta após entrada e putaway | Soma por produto/lote/série/endereço reconcilia com os movimentos |
| Sessão expirada ou indisponibilidade de rede | Mensagem clara; nenhuma ação é indicada como concluída sem confirmação do servidor |

## Decisões aprovadas e propostas adicionais

O usuário confirmou para o MVP inicial, em 2026-12-02, a [[Matriz de permissões do piloto]], [[Estados e transições do piloto - recebimento]] e [[Catálogo de motivos e evidências do piloto]]. O código já cobre partes do fluxo de recebimento e o histórico de tratativas; configuração de perfis, bloqueio/liberação formal, demais ciclos operacionais, infraestrutura e validação comercial seguem pendentes ou `A validar`.

Os três artefatos de detalhamento associados são [[Matriz de permissões do piloto]], [[Estados e transições do piloto - recebimento]] e [[Catálogo de motivos e evidências do piloto]]. Eles complementam este plano e devem ser revisados em conjunto antes de estabilizar modelo/API.

### Papéis e permissões

| Papel | Permissões aprovadas | Limites e evidências |
|---|---|---|
| Time de agendamento | Criar, consultar e alterar agendamentos; associar referências de NF e comprovante | Cancelamento exige motivo; alteração após confirmação gera evento de auditoria; não movimenta saldo nem libera excesso |
| Operador | Consultar recebimentos atribuídos, executar conferência física e putaway designado | Registra ocorrências; não decide destino de divergência nem aprova a própria exceção |
| Conferente | Registrar oficialmente contagens, recontagens, divergências e decisão do representante autorizado | Preserva observações; não decide pelo depositante nem aprova ajustes |
| Time de produtos | Consultar documentos e relatórios; registrar evidências, acompanhar avarias/divergências e tratativas com depositante | Não libera excesso nem ajusta saldo; emissão de CT-e permanece em fluxo separado |
| Supervisor | Autorizar liberação de excesso e decisões operacionais excepcionais previstas no fluxo | Registra decisão, motivo e evidência; não aprova a própria solicitação de ajuste |
| Administrador | Manter cadastros, usuários e concessões de acesso | Acesso administrativo não concede automaticamente permissão para movimentar estoque |
| Auditor | Leitura nos depositantes atribuídos | Sem escrita, movimentação ou aprovação |

Aplicar autorização no servidor/API por empresa, armazém e depositante, com negação por padrão. A seleção de perfil na PWA não constitui autenticação ou autorização.

### Agendamento e documentos

- Campos mínimos aprovados: armazém, depositante, janela de data/hora com fuso, estado, responsável que criou/alterou, uma ou mais referências de NF e comprovante anexado ou referenciado em storage privado.
- Estados e transições aprovados constam em [[Estados e transições do piloto - recebimento]].
- Alteração ou cancelamento após confirmação exige motivo e trilha com ator e horário. Não sobrescrever a referência anterior sem histórico.
- Usar apenas documentos fictícios no ensaio. FocusNFe, validação fiscal automatizada e emissão de CT-e não fazem parte deste primeiro fluxo.

### Divergências e áreas de segregação

- Registrar previsto, contado e diferença; recontagem cria observação append-only.
- Falta: permanecer pendente até decisão posterior, com responsável e histórico; não encerrar automaticamente.
- Excesso: permanecer segregado e indisponível até destinação explicitamente marcada e autorização do supervisor.
- Avaria, suspeita e produto divergente: manter bloqueados em quarentena/gaiola configurada para o armazém. Até essa configuração existir, não permitir putaway em endereço normal nem disponibilidade para uso.
- Cada tratativa registra categoria, quantidade, responsável, estado, motivo, timestamps e evidências disponíveis. Aceite, devolução, descarte ou outra destinação dependem de decisão autorizada; não inferir automaticamente.
- Não aplicar tolerância automática no ensaio. Diferenças de lote/série exigem conferência e não podem ser substituídas silenciosamente.

### Lote, validade, série e unidades

- Usar as quatro classes de produto aprovadas para o ensaio; controles e regras de lote/validade/série são decisões do MVP inicial. Configurações reais de produto ainda precisam ser confrontadas com amostras do armazém.
- Manter lote obrigatório por padrão; exceção requer justificativa e autorização de supervisor.
- Quando lote e validade forem controlados, associar validade ao lote. Produto serializado exige uma série distinta por unidade e quantidade igual a 1 por série; série deve ser única no escopo definido e preservar vínculo com o lote quando houver.
- Confirmar unidade base, precisão decimal e conversões antes de cadastrar produtos reais. Conversão deve ser explícita, versionada e auditável.

### Saldo inicial

- Para o ensaio, usar arquivo inteiramente fictício em staging/dry run e revisar erros e reconciliação sem alterar saldo oficial. Manter a demonstração separada do recebimento.
- Para carga real, seguir [[Especificação de importação de saldo inicial]]: preservar fonte, mapear, validar, aprovar a versão exata, importar abertura idempotente e reconciliar antes do go-live.
- A operação deverá decidir se inicia com saldo zero ou carga inicial, fornecer amostra anonimizada, aprovar data de corte e nomear aprovadores. Credencial do banco local permanece adiada; integração inicial deve usar banco descartável autorizado.

### Representante e vínculos ainda a validar

- Registrar autorização do representante com organização/depositante, escopo permitido, início/fim de vigência, evidência e ator que conferiu; substituição encerra a vigência anterior sem apagar histórico.
- Ao desativar vínculo cliente-depositante, bloquear novas operações nesse vínculo e colocar operações em andamento em revisão supervisionada; preservar histórico e exigir decisão registrada para concluir, cancelar ou reatribuir cada caso.
- O catálogo de motivos e evidências foi aprovado em [[Catálogo de motivos e evidências do piloto]]. Implementar código controlado com complemento textual; exigir evidência nos casos definidos.
- Não aplicar tolerância automática no MVP inicial. Qualquer tolerância futura de peso, capacidade ou divergência fiscal exige regra documentada com escopo, unidade, cálculo, autoridade e trilha.

### Infraestrutura, métricas e validação de negócio

- No ensaio, registrar dispositivos/versões utilizados e testar operações de estoque conectadas à API. Sem conexão, permitir apenas rascunho e nunca confirmar mutação de estoque.
- Antes de operação real, homologar aparelhos e rede, backup/restauração, retenção e responsáveis; definir RPO/RTO com o responsável técnico conforme impacto operacional.
- O ensaio mede critérios funcionais e segurança do fluxo. Para o piloto real, medir linha de base antes de acordar metas de tempo, acuracidade, divergências, retrabalho e adoção; definir duração e condição de parada com a operação.
- Validar dor, frequência, custo atual, decisor e alternativas com operadores 3PL antes de expandir investimento, e estimar preço/ROI a partir de evidência observada.
- Recuperar fontes pendentes e revisar pitch/PDF somente depois de estabilizar requisitos e modelo.

## Decisões ainda necessárias antes da execução

- Nomear responsável técnico pelo aceite do ensaio e implementar os três artefatos aprovados no modelo, API e app.
- Fechar formato, limites e retenção técnica de anexos, mantendo o comprovante obrigatório e acesso privado.
- Configurar no cenário fictício os endereços de quarentena/gaiola e provar que itens bloqueados não aparecem como disponíveis.
- Confirmar critérios de teste do dataset fictício e revisar campos de unidade/precisão contra o modelo.
- Para piloto real, validar regras, representantes, local, pessoas, dispositivos, conectividade, saldo de abertura, linha de base, metas, parada e recuperação.

## Próximas ações

1. Preparar cadastros e dataset inteiramente fictícios: empresa/armazém/depositante e participantes; produtos sem controle especial, com lote, com lote e validade, e serializado; agendamentos, NFs de referência e comprovantes fictícios.
2. Derivar modelo lógico, contrato OpenAPI e proposta física a partir das decisões aprovadas; detalhar constraints, autorização, payloads e transações sem reabrir as regras de produto confirmadas.
3. Reservar nomes de migração após revisar o histórico existente e definir estratégia de reversão segura; não executar scripts SQL de referência fora do runner.
4. Implementar primeiro as regras de domínio e testes de invariantes sem dependência do banco configurado.
5. Fazer integração apenas em banco descartável autorizado até a conta local de desenvolvimento ser corrigida.
6. Executar os cenários sintéticos, incluindo a prévia do saldo inicial separada do recebimento; registrar evidências e defeitos sem tratar resultados como validação operacional.
7. Planejar validação posterior com armazém e participantes reais, linha de base e metas antes de iniciar o piloto operacional.

As regras de falta, excesso, bloqueio/quarentena, papéis, transições e motivos estão aprovadas para o MVP inicial. Conferência, segregação, decisão de excesso e trilha de tratativas têm implementação e teste automatizado; concessão de permissões aos perfis, configuração de endereços físicos por armazém, ações formais de bloqueio/liberação e aceite operacional continuam pendentes.

## Fora do piloto

Reserva de pedidos, picking, expedição, devolução, inventário completo, integração FocusNFe, portal externo, operação offline com sincronização e implantação em múltiplas empresas/armazéns. Reintroduzir qualquer item exige evidência de necessidade operacional e revisão explícita de escopo.

## Referências

- [[Proposta de recorte do piloto - recebimento e saldo]]
- [[Proposta de esquema físico MVP]]
- [[Modelo lógico e conceitual]]
- [[Requisitos]]
- [[Decisões vigentes]]
- [[Implementação técnica]]
- [[Matriz de permissões do piloto]]
- [[Estados e transições do piloto - recebimento]]
- [[Catálogo de motivos e evidências do piloto]]
