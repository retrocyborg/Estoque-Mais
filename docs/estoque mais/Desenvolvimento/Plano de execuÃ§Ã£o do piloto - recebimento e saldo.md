---
tipo: proposta-de-recorte-piloto
status: A validar
produto: Estoque Mais
atualizado_em: 2026-12-03
---

# Proposta de recorte do piloto: recebimento, putaway e consulta de saldo

## Estado desta nota

Esta é uma proposta para discussão com gerente de operações, supervisor, operador e responsável por TI do 3PL. Não registra decisão aprovada nem aceite de cliente. O piloto só deve ser tratado como fechado depois de confirmar o fluxo, o local, os usuários, as métricas e os dados de teste.

## Recomendação

Começar por uma fatia vertical que recebe mercadoria, registra divergências, guarda a mercadoria em um endereço e permite consultar o saldo resultante por produto, lote e endereço.

Esse recorte exercita o ciclo de entrada até a primeira consulta operacional e cria saldo por movimentos rastreáveis. Reserva, picking e expedição ficam para a fatia seguinte; a consulta de saldo isolada não comprova que a entrada e o armazenamento funcionam.

## Escopo proposto

- Uma operação piloto em Contagem ou Betim, local a confirmar.
- Uma empresa, um armazém e um depositante no primeiro ensaio; cliente e relacionamento ativo serão cadastrados quando o processo real exigir.
- Um fluxo de recebimento esperado, conferência, registro de divergência, confirmação e putaway em endereço ativo.
- Consulta do saldo físico por produto, lote e endereço, com distinção de reserva e bloqueio quando esses fluxos forem adicionados.
- Supervisor e operador como atores mínimos; administrador configura cadastros e acessos. Auditoria terá leitura somente se isso for necessário ao aceite do piloto.
- Mobile como interface de execução do operador; API como autoridade para validar permissões e gravar movimentos.

Os limites de empresa, armazém, depositante, equipe, produtos e duração ainda são hipóteses de recorte e devem ser confirmados pela operação.

## Fluxo proposto

1. Administrador autorizado configura empresa, armazém, áreas, endereços, depositante, produtos, política de lote e usuários.
2. Supervisor registra um recebimento esperado ou informa uma referência externa aprovada pela operação.
3. Operador localiza o recebimento no app, confere itens e registra quantidades recebidas, lotes e séries aplicáveis.
4. O sistema mostra diferenças entre esperado e recebido; não permite concluir divergência impeditiva sem a decisão prevista pela operação.
5. A confirmação aprovada grava uma única entrada física imutável e auditada. Repetir a mesma confirmação não duplica movimento ou saldo.
7. Operador registra o putaway para endereço ativo. A transferência é atômica e conserva produto, lote e série.
8. Supervisor consulta e reconcilia o saldo resultante por produto, lote e endereço.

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

## Decisões a confirmar com a operação

- O primeiro problema a atacar é recebimento e rastreabilidade do saldo? Se não, qual fluxo tem maior custo e frequência hoje?
- Qual operação, armazém, depositante e representante do cliente participarão?
- O recebimento é agendado, referenciado por documento ou iniciado sem previsão? Qual evidência fiscal é exigida sem integração FocusNFe?
- Quais divergências bloqueiam a confirmação e quem pode resolvê-las?
- Lote é obrigatório em todos os produtos do piloto? Haverá itens serializados ou exceções aprovadas?
- Quais leitores, aparelhos, conectividade e endereços estarão disponíveis?
- Como será importado e reconciliado o saldo inicial, caso o fluxo comece com estoque existente?
- Qual linha de base e quais metas determinarão continuidade do piloto?

## Dependências técnicas conhecidas

A API ainda não tem rotas operacionais WMS. As migrações atuais não contêm as tabelas de recebimento, putaway, reservas ou expedição. Após a validação desta proposta, será necessário fechar modelo e contrato da fatia, desenhar migrações, implementar autorização por perfil/depositante e ligar o app à API.
