---
tipo: proposta-de-esquema-fisico
status: proposta
produto: Estoque Mais
escopo: MVP operacional
atualizado_em: 2026-11-26
---

# Proposta de esquema físico do MVP

## Situação e finalidade

Esta nota transforma o modelo lógico em uma proposta física MySQL/InnoDB para revisão e implementação em migrações versionadas. As escolhas marcadas **Sugestão** completam pontos ainda abertos; não são decisões de produto aprovadas. As regras descritas como vigentes vêm de [[Decisões vigentes]] e [[Modelo lógico e conceitual]]. Esta nota não altera essas fontes nem autoriza aplicar DDL em servidor.

O alvo é MySQL 8.0.16 ou superior, tabelas singulares em `snake_case`, `BIGINT UNSIGNED` para chaves, `utf8mb4`, InnoDB, `DATETIME(3)` com sessão UTC e constraints `CHECK`. Isso segue a migração já existente de `empresa`. Confirmar versão e instância do banco continua `A validar`.

## Decisões físicas sugeridas

| Tema em aberto | Sugestão para o MVP | Efeito / limite |
|---|---|---|
| Quantidade | `DECIMAL(18,3)` positiva, unidade-base cadastrada no produto; unidade e quantidade copiada para cada movimento | Evita ponto flutuante e cobre fracionamento comum. Conversão entre unidades fica fora do MVP; a precisão deve ser revista com depositantes piloto. |
| Chaves | `BIGINT UNSIGNED`; API representa IDs como strings | Mantém padrão da tabela `empresa` e não perde precisão no JavaScript. |
| Estados | `VARCHAR` ASCII com `CHECK`, em vez de `ENUM` | Permite alterar estados por migração explícita e mantém validação no banco. |
| Exclusão | Exclusão lógica via `status` em cadastros; operações e ledger não são apagados | Preserva referências e histórico. Não criar `deleted_at` genérico. |
| Empresa em chaves | Guardar `empresa_id` nas tabelas-raiz; usar FKs compostas para impedir vínculos entre empresas | Repetição controlada por constraint melhora isolamento. Índices compostos necessários devem começar pelas colunas de junção. |
| Saldo físico | Uma linha por empresa, depositante, endereço, produto, lote opcional, condição e série opcional; `quantidade_fisica DECIMAL(18,3)` e `versao BIGINT` | Saldo é projeção transacional. Duas chaves geradas distinguem lote nulo e série nula para unicidade MySQL. |
| Condição | Domínio `disponivel`, `quarentena`, `avariado`, `vencido`, `outro`; transições não usuáveis são implementadas como bloqueios, não criam disponibilidade por si | Sugestão de valores iniciais; não substitui inspeção nem decisão do supervisor. A disponibilidade nunca é persistida. |
| Movimentação | Cabeçalho imutável `movimento_estoque` + lançamentos `movimento_estoque_item`; transferência usa duas pernas na mesma transação | Permite origem/destino, entrada/saída/ajuste/abertura e trilha integral. `quantidade` sempre positiva; direção informa o sinal. |
| Idempotência | `operacao_id` UUID binário/ASCII único por empresa e tipo de operação; guardar hash SHA-256 do payload canônico | Repetir mesma chave e mesmo hash retorna resultado anterior; mesma chave com hash diferente é conflito. Retenção sem prazo de expurgo no MVP. |
| Concorrência | Bloquear linhas de saldo em ordem crescente de ID dentro de transação; atualizar com `versao` e `CHECK saldo >= 0` | Reservas/bloqueios e saída validam saldo enquanto as linhas estão bloqueadas. Não prometer serialização apenas por isolamento padrão. |
| Operação incompleta | Operações de domínio têm estado e timestamps; ledger só nasce na confirmação física correspondente | Recebimento pode gerar entrada confirmada e putaway posterior; picking não baixa físico; expedição integral gera a baixa única. |
| Dados de evidência | Guardar referência opaca, nome, MIME, tamanho e hash do arquivo; conteúdo em storage privado fora do MySQL | Não armazenar URL pública, segredo ou arquivo binário na tabela. Configurar acesso/retensão antes de produção. |
| Usuário | Preparar `usuario`, perfis e vínculos; não criar sessão/token até PLAT-03 | Campo de senha somente após definição de autenticação e política de hash. A migração inicial atual não depende de login. |
| Fornecedor/fiscal | Excluir do primeiro bloco operacional, exceto entidade documental mínima se o recebimento exigir referência livre | Fiscal segue fase posterior e não controla baixa; não armazenar credenciais no banco. |

## Convenções e tipos

- PK `id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT`; FKs usam o mesmo tipo/sinal.
- Quantidade `DECIMAL(18,3) NOT NULL`; pesos e dimensões ficam fora do núcleo de saldo nesta versão, embora produto possa recebê-los em fase posterior.
- Código operacional até 64 caracteres; descrições até 255; observações até 1.000; códigos de barras/documento em `VARCHAR` ASCII/binário quando possível.
- Códigos legíveis usam collation Unicode case-insensitive para busca; chaves técnicas e tokens usam collation binária. Normalização de espaços/caixa ocorre na API.
- Datas de negócio: `DATETIME(3)` UTC. Data civil de fabricação/validade: `DATE`.
- Estados e tipos com `CHECK`; quantidades estritamente positivas nos eventos e não negativas no saldo.
- `created_at` sempre; `updated_at` apenas em cadastros editáveis. Ledger, aprovações e auditoria são append-only na camada de serviço.
- Todas as FKs usam `ON DELETE RESTRICT`; tabelas associativas e dados operacionais nunca dependem de cascade destrutivo. Índices de FKs são declarados com nomes estáveis.

## Tabelas por fatia

### 1. Organização, pessoas e escopo

| Tabela | Colunas/índices/constraints principais sugeridos |
|---|---|
| `empresa` | Já criada por `202611250001_create_empresa.js`; `id`, razão social, nome fantasia, CNPJ, estado e timestamps. |
| `usuario` | `empresa_id`, nome, e-mail normalizado, estado; `UNIQUE (empresa_id, email)`; sem senha/sessão até PLAT-03. |
| `perfil` | `empresa_id`, nome, descrição, estado; `UNIQUE (empresa_id, nome)`. |
| `permissao` | Catálogo global `codigo` único, descrição e estado. |
| `usuario_perfil` | PK composta `(usuario_id, perfil_id)`, concedido por/em, revogado por/em; revogação preserva histórico. |
| `perfil_permissao` | PK composta `(perfil_id, permissao_id)`. |
| `cliente`, `depositante` | `empresa_id`, razão/nome fantasia, documento normalizado, estado e timestamps; `UNIQUE (empresa_id, documento_ativo)` por coluna gerada nula em inativos. Cliente e depositante continuam tabelas distintas. |
| `depositante_cliente` | `empresa_id`, `depositante_id`, `cliente_id`, estado, ativado/desativado por/em; FKs compostas que garantem a mesma empresa; única associação por par. Pedido valida estado ativo. |
| `usuario_depositante` | `empresa_id`, usuário e depositante, estado, concessão/revogação por/em; unique por par. Ausência de vínculo significa acesso negado. |

**Sugestão de documento:** armazenar somente dígitos quando o documento for CPF/CNPJ e usar `VARCHAR(14)` com validação da espécie na aplicação; não fixar apenas CNPJ até confirmar se clientes/depositantes podem ser pessoas físicas. Restrições únicas para ativos usam coluna gerada, como `empresa.cnpj_ativo`.

### 2. Armazéns e catálogo

| Tabela | Colunas/índices/constraints principais sugeridos |
|---|---|
| `armazem` | Empresa, código, nome e estado; `UNIQUE (empresa_id, codigo)`. |
| `depositante_armazem` | Par de FKs, estado e período de operação; PK composta pelo par. Operações exigem associação ativa. |
| `area` | Armazém, código, nome, tipo controlado e estado; `UNIQUE (armazem_id, codigo)`. |
| `endereco` | Área, código, tipo, estado, limite opcional e unidade do limite; `UNIQUE (area_id, codigo)`. Armazém é obtido pela área e validado em serviço/FK composta. |
| `produto` | Empresa, depositante, SKU, descrição, unidade-base, política de lote, `controla_serie`, estado; `UNIQUE (depositante_id, sku)` e chave composta `(id, empresa_id, depositante_id)`. |
| `produto_excecao_lote` | Produto, regra/motivo, justificativa, solicitante, aprovador distinto e datas; no máximo uma exceção ativa por produto. Bloquear exceção se `controla_serie=1` na aplicação e revalidar no banco onde possível. |
| `codigo_barras` | Produto, valor, tipo, principal; unicidade por `(depositante_id, codigo)`; código pode repetir entre depositantes. Índice único condicional para um principal por produto via coluna gerada. |
| `lote` | Empresa/depositante/produto, código, fabricação, validade e estado; unique por produto+código; `CHECK(validade >= fabricação)` quando ambas existem. |
| `numero_serie` | Produto+lote, código, estado; unique por produto+código; FK composta `(produto_id,lote_id)` garante lote do mesmo produto. |

### 3. Posição, ledger, reservas e bloqueios

| Tabela | Colunas/índices/constraints principais sugeridos |
|---|---|
| `saldo_estoque` | Empresa, depositante, armazém, endereço, produto, `lote_id NULL`, `serie_id NULL`, condição, quantidade física `DECIMAL(18,3) DEFAULT 0`, versão; `CHECK (quantidade_fisica >= 0)`; chaves geradas `lote_chave=COALESCE(lote_id,0)` e `serie_chave=COALESCE(serie_id,0)`; `UNIQUE (depositante_id,endereco_id,produto_id,lote_chave,serie_chave,condicao)`; FKs compostas asseguram cadeia empresa/depositante/armazém/produto/lote/série. |
| `movimento_estoque` | Empresa, tipo (`abertura`, `entrada`, `saida`, `transferencia`, `ajuste`, `devolucao`), origem de negócio, ator, motivo, `operacao_id`, hash do payload, momento; `UNIQUE (empresa_id, tipo, operacao_id)`; índices `(empresa_id, criado_em)` e `(origem_tipo, origem_id)`. |
| `movimento_estoque_item` | Movimento, saldo, direção (`entrada`/`saida`), quantidade positiva, unidade copiada e condição; unique `(movimento_id, saldo_id, direcao)`; índice `(saldo_id,movimento_id)`; pelo menos uma perna. Transferência exige total de entradas igual ao total de saídas, validado pelo serviço transacional. |
| `reserva_estoque` | Item de pedido, saldo, quantidade positiva, estado (`ativa`, `liberada`, `consumida`), solicitante e datas; índice `(saldo_id,estado)` e `(item_pedido_saida_id,estado)`; somente ativas reduzem disponibilidade. |
| `bloqueio_estoque` | Saldo, quantidade, motivo, justificativa, estado, solicitante, aprovador, vigência e liberação; aprovador distinto do solicitante; índice saldo+estado. Política de liberação de reserva antes de bloquear quantidade comprometida. |

**Saldo sem lote:** `lote_id NULL` só é aceito quando o produto tem exceção de lote ativa; produto serializado sempre exige lote e série. Os checks entre várias tabelas são verificados na API em transação; constraints/FKs compostas impedem combinações incompatíveis que MySQL consegue expressar. A rotina única de escrita deve validar também associações ativas e disponibilidade.

Disponibilidade é uma consulta/projeção derivada: `quantidade_fisica - SUM(reserva ativa) - SUM(bloqueio ativo)`. Não duplicar colunas `qtd_reservada`, `qtd_bloqueada` ou `disponivel` em `saldo_estoque`. Se desempenho exigir cache, adicioná-lo somente com reconciliação e decisão explícita.

### 4. Recebimento e armazenagem

| Tabela | Colunas/índices/constraints principais sugeridos |
|---|---|
| `recebimento` | Empresa, depositante, armazém, referência externa, estado, previsão/início/conclusão; unique `(depositante_id, referencia_externa)` quando não nula. |
| `item_recebimento` | Recebimento, produto, quantidade prevista, unidade copiada; unique `(recebimento_id, produto_id, numero_linha)`. |
| `conferencia_recebimento` | Item, sequência, usuário, quantidade observada, lote/série, resultado, data/hora e observação; unique `(item_recebimento_id, sequencia)`. Recontagens são linhas novas. |
| `putaway` | Recebimento, executor, estado, início/conclusão. |
| `item_putaway` | Item de recebimento, saldo de origem/destino, quantidade positiva; movimento pareado ao concluir. |

Entrada física confirmada cria movimento de entrada no endereço de recebimento. Putaway é transferência posterior. O esperado nunca é sobrescrito pela quantidade contada. Uma chave de integração externa não é assumida como universal; unicidade é por depositante e referência.

### 5. Pedido, separação, conferência e expedição

| Tabela | Colunas/índices/constraints principais sugeridos |
|---|---|
| `pedido_saida` | Empresa, depositante, cliente, armazém, referência, estado, prioridade e timestamps; FKs compostas garantem empresa e vínculo cliente-depositante; unique `(empresa_id, referencia)` quando presente. |
| `item_pedido_saida` | Pedido, linha, produto, quantidade solicitada, unidade copiada; unique `(pedido_saida_id, numero_linha)`. Não contém lote como parte da identidade da demanda; alocações ficam em reservas. |
| `separacao` | Pedido, estado, executor e timestamps; pode haver tentativas/histórico de tarefas. |
| `item_separacao` | Reserva, saldo origem/destino, quantidade separada, operador e horário; picking move endereço por transferência e não baixa físico. |
| `conferencia_saida` | Pedido/separação, sequência, conferente, resultado, contagem, observação e data/hora. |
| `representante_cliente` | Cliente, nome, papel, estado e validade da autorização; sugestão: autorização registrada por supervisor e referência ao documento comprobatório protegida. |
| `evidencia` | Metadados descritos acima e hash; sem URL pública. |
| `aval_cliente` | Conferência, representante autorizado, decisão, escopo, conferente, instante e evidência; tentativas append-only. Aprovação vigente única por conferência via coluna gerada. |
| `expedicao` | Pedido único, estado, executor, chave de operação e conclusão; `UNIQUE(pedido_saida_id)` para MVP integral. |
| `item_expedicao` | Item do pedido, saldo/lote/série da alocação, quantidade expedida, unidade; soma deve atender integralmente ao pedido antes de concluir. |

A transação de conclusão bloqueia pedido, reservas e saldos em ordem, valida aval aprovado e quantidades integrais, grava movimentos de saída e marca reserva consumida. A chave idempotente faz a repetição devolver a expedição já concluída. Conferência, aval e picking não alteram o total físico.

### 6. Inventário, ajustes, devolução e auditoria

| Tabela | Colunas/índices/constraints principais sugeridos |
|---|---|
| `inventario` | Empresa, armazém, depositante opcional, tipo/estado, corte (`corte_em`) e responsáveis; índice por escopo+estado. Sugestão: congelar escopo no início, não bloquear toda movimentação. |
| `item_inventario` | Inventário, saldo alvo e quantidade de sistema no corte, versão do saldo, estado; unique `(inventario_id,saldo_id)`. |
| `contagem_inventario` | Item, sequência, contador, quantidade observada, data/hora e evidência; unique `(item_inventario_id,sequencia)`. Toda divergência requer recontagem. |
| `divergencia_inventario` | Item, diferença calculada, estado e motivo; unique por item+rodada aberta. |
| `aprovacao_ajuste` | Divergência, solicitante, aprovador distinto, decisão, justificativa e instante; decisões anteriores preservadas. |
| `devolucao` | Expedição original, solicitante, estado, datas e motivo; não cancela saída original. |
| `item_devolucao` | Item expedido, produto, lote/série, quantidade recebida, inspeção, condição/destino e decisão do supervisor; movimento de entrada apenas na confirmação. Inicialmente em condição bloqueada/quarentena. |
| `evento_auditoria` | Empresa, ator, ação, tipo/id do alvo, motivo, instante, correlation ID e JSON de campos permitidos; índices empresa+data e alvo+data. Sem segredos, hashes de senha ou payload integral de credenciais. |

**Sugestão de corte de inventário:** congelar a lista de posições e versão/quantidade de cada saldo no início; permitir movimentos posteriores, mas exigir reconciliação do delta de ledger após o corte antes de aprovar diferença. Evita bloquear a operação e evita comparar contagem posterior com um saldo histórico incorreto.

## Índices e integridade que não podem ficar só no documento

1. `UNIQUE (empresa_id, email_normalizado)` em usuário; índices únicos de código começam pelo escopo correto (empresa, depositante, produto ou armazém).
2. FKs compostas para compatibilidade entre empresa, depositante, produto, armazém, endereço, lote e série. Índice de origem da movimentação não substitui FK polimórfica; operação de origem polimórfica fica validada pelo serviço.
3. Nunca usar `UNIQUE` contendo `NULL` sem estratégia: MySQL permite vários nulos. Para posição, CNPJ ativo e aprovação vigente usar coluna gerada sentinela/nula documentada ou chaves normalizadas.
4. `ON DELETE RESTRICT`; cadastros usados ficam inativos, movimentos e aprovações não são atualizados/apagados pela aplicação.
5. CHECKs para estados, quantidades positivas/não negativas e relações locais; validações cruzadas, limites agregados e totais são garantidos dentro das transações de domínio.
6. Auditoria não torna registro imutável por si. Usuário SQL de runtime não deve ter `UPDATE`/`DELETE` nas tabelas append-only; configurar grants por ambiente antes de produção.

## Ordem de migrações sugerida

Cada passo é uma migração ESM numerada em `apps/api/migrations/` e revisável independentemente. Nomes abaixo são descritivos, não números já reservados.

1. `empresa` — já existe em `202611250001_create_empresa.js`.
2. usuários/perfis/permissões e cadastros de cliente/depositante; vínculos e escopo por depositante. Sem senha/sessão até PLAT-03.
3. armazém, depositante-armazém, área e endereço.
4. produto, regra de exceção de lote, códigos de barras, lotes e séries.
5. saldo, ledger e chave de idempotência; verificar compatibilidade de FKs compostas antes de habilitar escrita.
6. reservas, bloqueios e tabelas de pedido necessárias para FKs de reservas (pedido e item antes de reserva).
7. recebimento/conferência/putaway.
8. pedido/itens, separação, conferência, representantes/evidências, aval e expedição.
9. inventário, contagens, divergências e aprovação de ajustes.
10. devoluções e auditoria; integrações fiscais em fase separada.

Em MySQL DDL pode confirmar implicitamente cada operação. Preferir migrações pequenas; não presumir que `down` reverte uma sequência parcialmente aplicada. Migração aplicada não se edita: correções são nova migração.

## Preparação e validação antes de operação

- Identificar/autorizar instância MySQL descartável do projeto e confirmar versão >= 8.0.16; não usar listener local não identificado.
- Implementar as migrações em etapas, revisar nomes/reservas de constraints e compilar/carregar `up` e `down` sem conexão.
- Em banco descartável autorizado, aplicar do zero, repetir `latest`, exercitar rollback quando não houver dados, e inspecionar FKs, índices gerados, unicidade e CHECKs.
- Testar concorrentemente reserva, bloqueio, transferência e expedição repetida com mesma chave; validar conflito da mesma chave com payload diferente.
- Comparar saldo com soma do ledger e disponibilidade com reservas/bloqueios; validar posições sem lote/série e lote/série incompatíveis.
- Não declarar operacional até existir prova de integração transacional e autorização de usuário/depositante.

## Dependências e itens que continuam a validar

- Versão/sabor e instância MySQL autorizada; aplicação e rollback reais.
- PLAT-03 para senha, autenticação, sessões e recuperação de conta.
- Confirmar precisão/unidades com operações piloto e se peso/volume entram neste recorte.
- Definir estados/motivos finais e catálogo de condições do produto.
- Confirmar política documental para pessoa física/jurídica e evidências de representantes.
- Revisar retenção, grants append-only e reconciliação de inventário.
- Atualizar fontes canônicas somente após aceite explícito desta proposta.

## Referências

- [[Decisões vigentes]]
- [[Requisitos]]
- [[Modelo lógico e conceitual]]
- [[Matriz de reconciliação do esquema SQL]]
- `apps/api/migrations/202611250001_create_empresa.js`
- `apps/api/migrations/README.md`
