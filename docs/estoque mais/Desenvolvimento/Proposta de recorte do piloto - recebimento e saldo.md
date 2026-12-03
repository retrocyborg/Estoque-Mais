---
tipo: proposta-de-recorte-piloto
status: ensaio-sintetico-aprovado; piloto-operacional-A-validar
produto: Estoque Mais
atualizado_em: 2026-12-02
---

# Proposta de recorte do piloto: recebimento, putaway e consulta de saldo

## Estado desta nota

O recorte abaixo foi aceito para um **ensaio controlado com dados e participantes fictícios**. Isso aprova a preparação e execução do ensaio em ambiente de demonstração/teste; não representa aceite de cliente, validação em armazém real ou autorização para usar estoque real. O piloto operacional continua `A validar` com gerente de operações, supervisor e TI.

## Recomendação

Começar por uma fatia vertical que recebe mercadoria, registra divergências, guarda a mercadoria em um endereço e permite consultar o saldo resultante por produto, lote e endereço.

Esse recorte exercita o ciclo de entrada até a primeira consulta operacional e cria saldo por movimentos rastreáveis. Reserva, picking e expedição ficam para a fatia seguinte; a consulta de saldo isolada não comprova que a entrada e o armazenamento funcionam.

## Escopo aprovado para o ensaio sintético

- Uma empresa, um armazém, um depositante e participantes fictícios, sem dados pessoais ou documentos reais.
- Ambiente de demonstração/teste; Contagem ou Betim não será representada como local de operação real neste ensaio.
- Quatro produtos fictícios: um sem controle especial; um com lote; um com lote e validade; e um controlado por número de série.
- Agendamentos, notas fiscais de referência e comprovantes de agendamento fictícios. Usar alguns recebimentos simulados para cobrir fluxo normal e divergências.
- Um arquivo fictício de saldo inicial para exercitar validação e prévia/importação em ambiente de teste, separado do fluxo de recebimento e sem carga em banco operacional.
- Um fluxo de recebimento esperado, conferência, registro de divergência, confirmação e putaway em endereço ativo.
- Consulta do saldo físico por produto, lote e endereço, com distinção de reserva e bloqueio quando esses fluxos forem adicionados.
- Papéis simulados: agendamento cria/altera agendamentos e associa documentos; operador executa tarefas físicas; conferente registra contagens e divergências; time de produtos registra e acompanha tratativas e consulta relatórios; supervisor autoriza a liberação de excesso; administrador configura cadastros e acessos. Auditor pode ser incluído como perfil somente leitura. CT-e e integrações fiscais não são exercitados nesta fatia. A matriz de permissões foi aprovada para o MVP inicial e tem implementação parcial: a solicitação e decisão de excesso são aplicadas por capacidade; demais papéis e escopos ainda precisam ser configurados e validados.
- Mobile como interface de execução do operador; API como autoridade para validar permissões e gravar movimentos.

O ensaio valida comportamento do produto e regras de fluxo, não produtividade, adoção ou resultados de uma operação real. Metas operacionais e duração do piloto real serão definidas após linha de base com a operação.

## Fluxo proposto

1. Participante fictício do time de agendamento agenda o recebimento e associa notas fiscais e comprovante fictícios.
2. Administrador autorizado configura empresa, armazém, áreas, endereços, depositante, produtos, política de lote e usuários.
3. O recebimento operacional deve ser localizado pelo agendamento aprovado.
4. Operador localiza o recebimento no app, confere itens e registra quantidades recebidas, lotes e séries aplicáveis.
5. O sistema mostra previsto, contado e diferença sem sobrescrever o esperado. Recontagem cria nova observação e preserva a anterior.
6. Tratamento definido para o piloto: a quantidade faltante permanece pendente até segunda ordem, sem encerramento automático. O excesso fica separado por padrão e só pode ser entregue/liberado se essa destinação for explicitamente marcada. Avaria, suspeita de qualidade e produto divergente ficam separados em quarentena ou gaiola para tratamento com o depositante; se a área é compartilhada ou distinta depende do armazém. Divergência de lote/série também exige conferência antes da confirmação. Recontagens criam nova observação e preservam as anteriores. Não habilitar tolerância automática.
7. A confirmação aprovada grava uma única entrada física imutável e auditada. Repetir a mesma confirmação não duplica movimento ou saldo.
8. Operador registra o putaway para endereço ativo. A transferência é atômica e conserva produto, lote e série.
9. Supervisor consulta e reconcilia o saldo resultante por produto, lote e endereço.

## Critérios de aceite propostos

- Usuário sem permissão ou sem vínculo com o depositante não consegue consultar nem alterar dados do fluxo.
- Recebimento, conferência, decisão de divergência e putaway preservam ator, horário, estado e justificativa aplicável.
- Produto com lote obrigatório não pode ser recebido sem lote; serialização exige rastreio por unidade. Exceção só pode ocorrer pela regra aprovada e com autorização de supervisor.
- Confirmação repetida não cria uma segunda entrada. Requisições concorrentes não excedem o esperado/aprovado nem produzem saldo negativo.
- Putaway para endereço inativo é recusado; falha transacional não deixa saldo parcialmente transferido.
- A consulta corresponde ao ledger e reconcilia quantidade por produto, lote e endereço.
- O fluxo foi executado no mobile em aparelho ou emulador contra uma API e banco de teste; erros de rede não são apresentados como operação concluída.
- Testes cobrem sucesso, divergência, permissão negada, retry/idempotência, concorrência, falha de banco e reconciliação.

Metas numéricas de acuracidade, tempo, divergência, adoção e retrabalho não estão definidas nesta nota. Devem ser acordadas com a operação após medir uma linha de base, antes de iniciar o piloto.

## Fora deste primeiro recorte

- Reserva de pedidos, picking, conferência de saída e expedição.
- Baixa física de saída, devolução e integração fiscal/FocusNFe.
- Sincronização offline de operações e portal externo de cliente/depositante.
- Suporte a múltiplas empresas ou operação multi-armazém no mesmo piloto, salvo necessidade confirmada.

Esses itens continuam necessários para o escopo completo do MVP definido em [[Decisões vigentes]] e [[Requisitos]]; ficam apenas fora da primeira fatia.

## Validações ainda necessárias para o piloto operacional

- Confirmar com gerente de operações e supervisor que recebimento, putaway e consulta de saldo atacam a dor mais frequente/custosa; o aceite atual cobre somente o ensaio sintético.
- Nomear operação, armazém, depositante, representantes reais, responsável técnico e aprovadores do piloto operacional.
- Campos, estados e transições do agendamento, referências das NFs, comprovante, alterações e cancelamento estão aprovados para o MVP inicial; confirmar apenas formatos/limites de anexos e ajustes próprios do armazém conforme [[Estados e transições do piloto - recebimento]]. FocusNFe segue fora deste recorte.
- Matriz de permissões e autoridade do supervisor estão aprovadas; para o piloto real, atribuir usuários aos papéis e mapear os endereços físicos de quarentena/gaiola. O ensaio usa endereços fictícios.
- Confirmar por produto as políticas de lote, validade, série, unidade, precisão e conversões; manter a configuração e exceções propostas sujeitas à amostra real.
- Homologar aparelhos, leitores, rede e endereços reais, e definir comportamento durante indisponibilidade.
- Decidir se o piloto operacional começa com saldo zero ou carga inicial; se houver carga, definir fonte, corte, aprovadores e reconciliação conforme [[Especificação de importação de saldo inicial]].
- Medir linha de base e acordar metas, duração, condição de parada, recuperação e avaliação de continuidade antes do piloto operacional.

## Decisão de fluxo registrada

O recebimento do piloto deverá ser agendado pelo time de agendamento e deverá ter as notas fiscais referentes e um comprovante de agendamento. O supervisor tem permissão para autorizar a entrega do excesso quando marcada. O time de produtos atua nas emissões de CT-e, relatórios e tratativa de avarias/divergências com o depositante; CT-e permanece em fluxo separado. A matriz de papéis, estados de agendamento/recebimento/divergência e catálogo de motivos/evidências foram aprovados para o MVP inicial e estão detalhados nos documentos vinculados abaixo. Implementação e configuração real do armazém permanecem pendentes. A consulta automática à FocusNFe não faz parte deste recorte.

## Critérios do ensaio fictício

- Cadastros, usuários, agendamentos, referências de NF, comprovantes, lotes, séries e saldos usados são identificados como demonstração e não correspondem a entidades ou documentos reais.
- Cobrir recebimento sem divergência e os quatro casos de divergência já definidos: falta pendente, excesso separado/liberável mediante marcação autorizada, avaria/suspeita em quarentena ou gaiola e produto divergente em quarentena ou gaiola.
- Exercitar os papéis aprovados no roteiro, incluindo conferente e administrador; se auditor for incluído, manter somente leitura. Confirmar em execução que liberação de excesso é recusada para todos os papéis exceto supervisor.
- Validar a prévia do saldo inicial sintético separadamente do recebimento; não confundir carga de abertura com entrada física por recebimento.
- Operações que alteram estoque exigem resposta confirmada da API; indisponibilidade não pode ser apresentada como sucesso.
- CT-e, FocusNFe, métricas de produtividade e aceite operacional real permanecem fora do ensaio.

## Dependências técnicas conhecidas

Detalhar permissões, estados e motivos nos documentos [[Matriz de permissões do piloto]], [[Estados e transições do piloto - recebimento]] e [[Catálogo de motivos e evidências do piloto]].

A API ainda não tem rotas operacionais WMS. As migrações atuais não contêm as tabelas de recebimento, putaway, reservas ou expedição. Após a validação desta proposta, será necessário fechar modelo e contrato da fatia, desenhar migrações, implementar autorização por perfil/depositante e ligar o app à API.
