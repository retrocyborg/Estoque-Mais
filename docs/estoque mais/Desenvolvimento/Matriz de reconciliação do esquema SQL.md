---
tipo: matriz-de-reconciliacao-de-esquema
status: proposta
produto: Estoque Mais
atualizado_em: 2026-11-26
---

# Matriz de reconciliação do esquema SQL

## Objetivo e limites

Comparar os scripts locais `banco-mysql-main/banco-mysql-main/` com o modelo lógico canônico, as decisões vigentes e a migração versionada de `empresa`. Esta matriz orienta o refinamento físico e a ordem de migrações; não aprova detalhes físicos que ainda estão `A validar`.

Os scripts SQL são material de referência não consolidado. Não foram executados, alterados nem promovidos a fonte canônica. Em particular, `00_desfazer_tudo.sql` contém `DROP TABLE` em lote e não deve ser executado nem incorporado ao runner de migrações.

## Precedência das fontes

1. [[Decisões vigentes]]: regras de produto e operação aprovadas.
2. [[Modelo lógico e conceitual]]: entidades, relacionamentos e regras de dados; ainda em consolidação.
3. [[Requisitos]]: critérios funcionais e não funcionais.
4. [[Proposta de esquema físico inicial - empresa]]: refinamento físico aprovado somente para `empresa`.
5. `apps/api/migrations/`: estado físico versionado que existe no repositório.
6. `banco-mysql-main/banco-mysql-main/*.sql`: rascunho de referência; não é esquema aprovado.

## Estado observado

- A migração `apps/api/migrations/202611250001_create_empresa.js` existe, usa tabela singular `empresa`, `BIGINT UNSIGNED`, `DATETIME(3)`, InnoDB, `utf8mb4`, constraints `CHECK` e unicidade para CNPJ ativo.
- A migração ainda não foi aplicada nem verificada em um servidor MySQL autorizado. A versão do servidor alvo, a conexão e o rollback real continuam `A validar`.
- A nota [[Proposta de esquema físico inicial - empresa]] registra que a migração não existia na seção de evidências. Essa informação ficou desatualizada após a criação do arquivo; deve ser reconciliada em atualização documental própria.
- O rascunho SQL usa banco `estoque_mais`, tabelas predominantemente plurais e chaves `INT UNSIGNED`; não corresponde à convenção nem à chave física da migração inicial.
- Nenhum SQL do diretório `banco-mysql-main/` foi importado ou executado nesta revisão.

## Regras canônicas que condicionam o esquema

- `empresa` é a operadora; `depositante` identifica a propriedade e a segregação do estoque.
- Cliente e depositante são registros distintos. Sua associação é N:M ativa/inativa; cada pedido contém exatamente um de cada e valida o par ativo.
- Usuários podem ter múltiplos perfis; autorização operacional é negada por padrão e limitada a depositantes concedidos.
- Depositantes e armazéns se associam explicitamente; armazéns contêm áreas e endereços.
- SKU é único por depositante. Lote é obrigatório por padrão; a exceção deve ter regra, motivo, responsável e aprovação. Produto serializado sempre exige lote.
- `movimento_estoque` é o histórico imutável. `saldo_estoque` é uma projeção transacional do físico atual. Disponibilidade é calculada como físico menos reservas ativas menos bloqueios não sobrepostos.
- Reserva e picking não baixam físico. Expedição integral concluída gera a baixa física uma única vez; repetição técnica não duplica movimento.
- Divergência de inventário exige recontagem. Ajuste precisa de justificativa e aprovação antes de gerar novo movimento.
- Devolução é entrada vinculada à expedição e permanece indisponível até inspeção e decisão.

## Matriz de reconciliação

| Domínio/tabelas no rascunho | Compatibilidade com as fontes canônicas | Tratamento proposto | Estado |
|---|---|---|---|
| `empresas` | A entidade lógica é `empresa`. O rascunho adiciona `nome`, usa `INT` e CNPJ global único; a migração aprovada usa outros campos, `BIGINT` e CNPJ único entre empresas ativas. | Usar a migração `empresa` existente como base. Não criar `empresas` em paralelo. Reconciliar a nota física desatualizada. | Migração existente; aplicação no MySQL `A validar`. |
| `perfis`, `usuarios` | `perfis.permissoes` em JSON não corresponde a `perfil`/`permissao` e associação N:M; usuário no rascunho recebe um perfil direto, mas o modelo permite vários. E-mail é único global, enquanto o lógico prevê unicidade por empresa. | Derivar tabelas relacionais `usuario`, `perfil`, `permissao`, `usuario_perfil`, `perfil_permissao` e `usuario_depositante`. Definir escopo das permissões e unicidades por empresa. Não inferir sessão/login até PLAT-03. | Estrutura lógica definida; campos e mecanismo de autenticação pendentes. |
| `depositantes`, `clientes`, `cliente_depositante` | O rascunho liga cada cliente a um depositante (`clientes.depositante_id`), contrariando N:M. | Separar cadastros de cliente e depositante sob `empresa`; manter associação N:M com estado ativo/inativo. Pedidos devem referenciar o par associado. | Cardinalidade N:M vigente; campos físicos pendentes. |
| `armazens`, `enderecos` | O rascunho omite `area` e a associação `depositante_armazem`; liga endereço diretamente ao armazém. | Incluir associação explícita depositante-armazém e hierarquia armazém-área-endereço. Definir chaves de código por empresa/armazém e regras de endereço inativo. | Relacionamentos lógicos previstos; tipos/capacidade `A validar`. |
| `produtos` | O rascunho não carrega `empresa_id`, tem apenas `controla_lote` e não representa exceção aprovada ao lote com motivo/responsável/aprovação. | Produto pertence a depositante; preservar SKU único por depositante. Modelar regra de lote explicitamente e impedir exceção para serializados. | Regras vigentes; representação física pendente. |
| `lotes`, `numeros_serie` | A intenção de rastreabilidade é compatível, mas as FKs separadas não garantem que lote e série pertençam ao mesmo produto/depositante. | Projetar unicidades e FKs compostas ou outra restrição verificável que assegure a cadeia empresa/depositante-produto-lote-série. Preservar lote obrigatório por padrão. | Regra de domínio vigente; estratégia de constraints pendente. |
| Código de barras | Não existe no rascunho. O lógico exige múltiplos códigos por produto e unicidade dentro do depositante, permitindo repetição entre depositantes. | Incluir entidade própria relacionada ao produto, com tipo/principal se confirmado no contrato. Não aplicar unicidade global. | Unicidade por depositante vigente; campos detalhados a validar. |
| `saldo_estoque` | O rascunho persiste `qtd_reservada` e `qtd_bloqueada` agregadas. Isso pode duplicar as entidades de reserva/bloqueio. A chave ignora série, condição, empresa e outras dimensões da posição. | Manter o saldo como projeção do físico por posição; reservas e bloqueios ficam em registros próprios. Definir dimensões/chave da posição, tratamento de produto sem lote e unidade/precisão. A disponibilidade permanece calculada. | Conceito aprovado; composição física e precisão `A validar`. |
| `reserva` | Existe no rascunho e referencia pedido e saldo. A chave idempotente por linha não define, por si, a repetição de um comando que produz várias alocações. | Persistir parcelas ativas/liberadas/consumidas com quantidade, ator, timestamps e item do pedido. Fechar escopo da chave e transação tudo-ou-nada em cenário concorrente. Reserva não é movimento físico. | Regra de domínio vigente; política técnica pendente. |
| Bloqueio de estoque | Não há tabela `bloqueio_estoque`; o rascunho inclui `BLOQUEIO`/`DESBLOQUEIO` como tipos de `movimentacao`. | Criar registro próprio de restrição com posição, quantidade, motivo, estado, solicitante, aprovador e vigência. Bloquear quantidade reservada requer liberar a reserva antes; o bloqueio em si não reduz quantidade física. | Regra vigente; estados/motivos finais `A validar`. |
| `movimentacao` | Registro aponta a um saldo único e não guarda claramente origem/destino. Transferência precisa preservar total e ser um evento lógico atômico. O rascunho mistura bloqueios com movimento físico. Idempotência global sem escopo/fingerprint também não está decidida. | Projetar histórico imutável para mudança física ou ajuste, com tipo, quantidade positiva, ator, origem/destino, operação causadora e chave idempotente. Definir cabeçalho/linhas ou lançamentos pareados para transferência e política da chave. Bloqueio/aval/reserva não devem ser baixa física. | Imutabilidade/idempotência vigentes; forma física pendente. |
| `nota_recebimento`, `recebimento` | Há possível duplicidade entre dois cabeçalhos e faltam itens esperados/recebidos e registros de conferência/recontagem. | Consolidar semântica do documento de origem e da operação de recebimento; modelar cabeçalho, itens, conferências sucessivas e movimentos de entrada/putaway. Referência externa e idempotência por depositante são `A validar`. | Fluxo vigente; decomposição física pendente. |
| `inventario`, `inventario_snapshot`, `inventario_contagem`, `inventario_divergencia`, `ajuste` | Snapshot, recontagem e aprovação são boas referências. A contagem precisa preservar corte e reconciliar movimentos posteriores; decisões sucessivas não devem apagar histórico. | Reaproveitar conceitos, rever FKs/índices e registrar todas as contagens/decisões. Ajuste aprovado gera movimento separado e não edita o saldo sem trilha. | Regras vigentes; versão/concurrency do snapshot pendente. |
| `auditoria` | O rascunho inclui usuário, empresa, depositante, ação, valores e justificativa, alinhado em parte ao lógico. `entidade` + `entidade_id` é referência polimórfica sem FK; append-only não é garantido só pela tabela. | Definir eventos críticos, payload seguro, retenção e acesso. Projetar privilégios/serviço de escrita para impedir alteração por usuários operacionais e auditar decisões administrativas. | Auditoria necessária; retenção e proteção técnica `A validar`. |
| `pedido_saida`, `pedido_saida_item` | O pedido não registra armazém; associação cliente-depositante está representada. Restrição única com `lote_id NULL` pode permitir duplicatas no MySQL, e item pode misturar definição solicitada com alocação física. | Pedido referencia empresa, depositante, cliente e armazém; item guarda demanda, enquanto reservas detalham posição/lote/série. Rever unicidade de item e FKs compostas de compatibilidade. | Um cliente e um depositante por pedido vigentes; campos/estados em consolidação. |
| `tarefa_picking`, `picking_item` | Picking existe no rascunho. A separação deve ser rastreada por reserva/posição e continua no físico até a expedição. | Registrar tarefa, operador, origem/destino operacional e quantidades separadas sem reduzir físico. Validar limite contra a reserva, inclusive por série. | Regra de domínio vigente; distribuição/representação física pendente. |
| `conferencia_saida`, `aval` | Conferência e tentativas de aval são conceitos alinhados. `representante_nome` e `evidencia` textual não garantem identidade/autorização nem preservam metadados do comprovante. Não há cadastro de representantes autorizados. | Relacionar o aval a um representante autorizado, organização/papel, decisão, escopo aprovado, autor interno, horário e referência segura à evidência. Avaliar entidade de representante com origem/validade da autorização; preservar tentativas sem apagar recusas. | Registro interno de aval vigente; cadastro e validade do representante pendentes. |
| `expedicao` | `pedido_id UNIQUE` condiz com no máximo uma expedição no MVP, mas faltam linhas/quantidades por item e relação explícita com baixa/movimentos. | Manter uma conclusão integral por pedido; ligar movimentos de baixa à expedição e garantir atomicidade/idempotência na mesma transação. | Cardinalidade e baixa única vigentes; desenho transacional pendente. |
| `devolucao`, `devolucao_item` | Há vínculo com expedição e estado de inspeção, mas condição e destino do item após inspeção não estão claros. Série/lote e quantidade recebida precisam ser reconciliados por item. | Modelar recebimento da devolução por item, lote/série/condição, inspeção, decisão e movimento de entrada. Não liberar disponibilidade antes da aprovação. | Regra vigente; motivos/evidências e estados de disposição `A validar`. |
| Fiscal / integrações | Não há `documento_fiscal`, `requisicao_integracao` ou `evento_integracao`. | Tratar em fase posterior, separado do aval e da baixa. Guardar estado original e resposta segura; não introduzir credenciais no schema/payload. | Escopo inicial de consulta de CT-e aprovado; esquema e prova técnica pendentes. |

## Ordem proposta para derivar migrações

Esta ordem é uma proposta de dependências; não é autorização para aplicar DDL:

1. `empresa` — migração existente `202611250001_create_empresa.js`; confirmar servidor compatível/autorizado e validar aplicação antes de seguir.
2. Identidade e autorização: usuário, perfil, permissão e associações; sessão somente após PLAT-03.
3. Cadastros organizacionais: cliente, depositante, associações cliente-depositante e usuário-depositante.
4. Estrutura física: armazém, associação depositante-armazém, área e endereço.
5. Catálogo/rastreabilidade: produto, código de barras, lote, série e regra de exceção de lote.
6. Núcleo de estoque: posição/saldo físico, movimento imutável, reserva e bloqueio; definir concorrência, composição da posição e idempotência antes de rotas operacionais.
7. Auditoria e infraestrutura de comandos idempotentes: preparar o registro protegido antes de habilitar operações críticas.
8. Entrada: recebimento, itens, conferências e origem documental; movimentos de entrada/putaway.
9. Saída: pedido, itens, alocações, tarefa/picking, conferência, aval e expedição; baixa integral única.
10. Inventário, divergência, aprovação e ajuste; conectar ajuste aprovado a movimento compensatório.
11. Devolução, inspeção e entrada; integração fiscal em fase posterior, conforme retenção e contratos definidos.

Migrações de schema devem ser ESM versionadas em `apps/api/migrations/`, ter `up` e `down` revisados, permanecer sem dados reais e respeitar que DDL MySQL pode causar commit implícito. Não criar scripts genéricos de limpeza nem importar os `DROP TABLE` do rascunho.

## Decisões bloqueadoras ou necessárias antes do esquema físico

- Identificar e autorizar o servidor de desenvolvimento, versão e sabor MySQL; não conectar ao listener local não identificado.
- PLAT-03: mecanismo de autenticação/sessão e seu ciclo de revogação; não antecipar tabela de sessão.
- Tipo/formato de ID exposto pela API diante de `BIGINT UNSIGNED`.
- Unidade e precisão por produto, incluindo serializados e conversões.
- Dimensões exatas da posição: empresa, depositante, armazém/endereço, produto, lote/série e condição, incluindo política para exceção de lote.
- Estratégia para transferência em ledger, controle concorrente de saldo/reserva/bloqueio e chave idempotente (escopo, repetição com payload diferente e retenção).
- Como representar autorização de representantes, evidência, motivos de bloqueio/devolução e retenção/acesso da auditoria.
- Snapshot de inventário: versão/corte e reconciliação dos movimentos posteriores.

## Próximo passo de implementação após revisão

1. Corrigir a evidência desatualizada na nota de esquema `empresa` em ciclo documental próprio, mantendo a aplicação real como `A validar`.
2. Transformar as regras confirmadas e os pontos acima em propostas físicas por fatia; não codificar as decisões pendentes por conveniência.
3. Revisar constraints e índices com os cenários de operação concorrente e isolamento por depositante.
4. Só depois criar migrações para as próximas entidades e validar em MySQL descartável autorizado, registrando versão, aplicação, repetição, rollback seguro e recuperação de falha.

## Referências

- [[Decisões vigentes]]
- [[Requisitos]]
- [[Modelo lógico e conceitual]]
- [[Implementação técnica]]
- [[Proposta de esquema físico inicial - empresa]]
- `apps/api/migrations/202611250001_create_empresa.js`
- `apps/api/migrations/README.md`
- `banco-mysql-main/banco-mysql-main/00_desfazer_tudo.sql` (inspecionado somente; contém DROP e não foi executado)
- `banco-mysql-main/banco-mysql-main/01_base_cadastros.sql`
- `banco-mysql-main/banco-mysql-main/02_inventario_e_ajustes.sql`
- `banco-mysql-main/banco-mysql-main/03_pedido_picking_expedicao.sql`
