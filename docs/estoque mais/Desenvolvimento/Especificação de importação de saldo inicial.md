---
tipo: especificacao-de-importacao
status: base-aprovada
produto: Estoque Mais
escopo: saldo inicial do piloto
atualizado_em: 2026-12-03
---

# Especificação de importação de saldo inicial

## Objetivo e limites

Definir uma carga controlada do saldo físico existente para iniciar o piloto. A carga não importa o histórico de movimentos: a planilha/sistema de origem permanece arquivada e cada saldo aprovado gera um movimento de abertura no Estoque Mais, com data/hora de corte e referência rastreável ao lote de importação.

Esta especificação detalha o fluxo já previsto em [[Decisões vigentes]] e [[Requisitos]] RNF-011. A estrutura de campos abaixo é uma proposta para produzir um primeiro template; ainda precisa ser confrontada com arquivo real anonimizado, catálogo e regras do armazém/depositante. Não usar este template para carregar estoque real antes do aceite e implementação.

## Fluxo operacional

1. **Inventariar a origem:** registrar sistema/arquivo, responsável, data de extração, escopo, filtros, número de linhas e limitações conhecidas.
2. **Preparar o mapeamento:** ligar códigos de origem aos cadastros do Estoque Mais: depositante, produto/SKU, unidade, armazém, endereço, lote e série. Registrar cada correspondência e correção, sem alterar a fonte original.
3. **Preservar a fonte:** arquivar arquivo original sem edição, versão, hash, emissor, data e responsável. Restringir acesso conforme política definida com o cliente.
4. **Carregar em staging:** atribuir um ID único à carga e manter cada linha recebida, valores originais, valores normalizados, resultado de validação e erros; staging não altera saldo oficial.
5. **Executar dry run:** validar referências, tipos, duplicidades, regras de rastreabilidade e totais; produzir relatório de aceitos, rejeitados, avisos, transformações e reconciliação.
6. **Corrigir e repetir:** corrigir preferencialmente na origem. Toda transformação autorizada precisa ter regra, valor original, valor aplicado, motivo e responsável. Nenhuma linha pode ser descartada ou alterada silenciosamente.
7. **Aprovar:** supervisor do armazém e representante autorizado do depositante revisam a versão exata do arquivo, data de corte, resumo e relatório. Aprovação deve identificar pessoa, data/hora, versão/hash do relatório e decisão.
8. **Controlar o corte:** parar ou coordenar movimentações na origem durante o inventário/carga. Registrar data/hora e fuso do corte. Movimentos ocorridos após a extração devem ser listados e reconciliados antes do go-live.
9. **Importar oficialmente:** em transação por lote (ou lotes determinísticos), criar movimentos `abertura` idempotentes e os saldos correspondentes. Uma falha não pode deixar carga parcialmente apresentada como concluída.
10. **Reconciliar e liberar:** comparar origem aprovada e destino por depositante, armazém, endereço, produto, unidade, lote/série, condição e quantidade; obter aceite antes de liberar o ambiente para operação.

## Template inicial proposto

Uma linha representa uma posição homogênea: um depositante, armazém/endereço, SKU, unidade, identificação de lote/validade/série aplicável, condição e quantidade. Não misturar produtos, lotes, séries ou condições numa mesma linha. Se o produto controla série, usar exatamente uma linha por série e quantidade igual a 1. Se o produto exige lote, validade ou série, o campo correspondente é obrigatório e a linha sem ele é rejeitada; não gerar identificadores substitutos.

| Coluna | Obrigatoriedade proposta | Regra |
|---|---|---|
| `linha_origem_id` | Recomendada | Identificador estável da linha no sistema/arquivo de origem, para rastreio e deduplicação. |
| `depositante_codigo` | Obrigatória | Código mapeável a um depositante ativo autorizado no armazém. |
| `armazem_codigo` | Obrigatória | Código de armazém ativo. |
| `endereco_codigo` | Obrigatória | Endereço ativo que receberá a posição; confirmar política para staging/quarentena. |
| `produto_sku` | Obrigatória | SKU ativo do depositante; não inferir identidade apenas por descrição. |
| `unidade_codigo` | Obrigatória | Unidade da quantidade; precisa corresponder à base ou a conversão aprovada e registrada. |
| `quantidade` | Obrigatória | Decimal finito maior que zero, na precisão autorizada; não aceitar notação ambígua ou arredondar silenciosamente. |
| `lote_codigo` | Condicional | Obrigatório quando a política do produto exigir; deve existir ou ser criado pelo processo aprovado. |
| `fabricacao_em` | Condicional | Data do lote, formato ISO `AAAA-MM-DD`, se controlada e disponível. |
| `validade_em` | Condicional | Data ISO; obrigatória quando a política do produto exigir validade, deve obedecer regras do produto e da operação e ficar associada ao lote/posição rastreável. |
| `serie_codigo` | Condicional | Obrigatória para produto serializado; uma linha e quantidade 1 por unidade, sem repetição no escopo definido. |
| `condicao` | Obrigatória | Vocabulário inicial proposto: `disponivel`, `bloqueado`; quarentena/avaria/validade devem entrar como bloqueio com motivo, segundo o modelo vigente. |
| `motivo_bloqueio` | Condicional | Obrigatório para condição bloqueada; valores do catálogo aprovado pelo armazém/depositante. |
| `referencia_documental` | Opcional | Referência opaca ao inventário/documento de suporte, sem colocar credenciais ou URL pública. |
| `observacao` | Opcional | Texto curto não sensível para esclarecer a linha. |

Formato de arquivo candidato: CSV UTF-8 com cabeçalho fixo e delimitador acordado com o cliente. CSV é apenas proposta inicial; selecionar XLSX ou integração após examinar exemplos reais e volume. Se CSV, definir escaping, separador decimal e de coluna para evitar ambiguidade regional. Não incluir fórmulas executáveis.

## Validações do dry run

- Cabeçalho reconhecido, encoding e delimitador inequívocos; linhas não vazias e quantidade de registros contabilizada.
- Campos obrigatórios presentes; tipos, datas, decimais, limites e tamanho de texto válidos.
- Referências de empresa/tenant, depositante, armazém, endereço e produto existem, estão ativos e são compatíveis entre si.
- Usuário que solicita e aprovadores têm escopo para a empresa, armazém e depositante da carga.
- SKU existe no depositante; unidade é compatível; qualquer conversão é explícita, versionada e auditável.
- Lote, validade e série satisfazem as políticas do produto; campos obrigatórios ausentes rejeitam a linha; série não se repete e cada série representa quantidade 1; lote pertence ao produto/depositante correto; datas de validade/fabricação coerentes.
- Posição única por combinação de dimensões após normalização. Duplicatas exatas ou conflitantes são reportadas; nunca somar automaticamente linhas duplicadas sem regra aprovada.
- Quantidades por linha e totais por produto, lote/série, endereço, armazém e depositante são calculados em decimal sem perda de precisão.
- Condição bloqueada exige motivo e posição/área que impeça uso normal. O saldo bloqueado permanece indisponível.
- Arquivo e dados não contêm comandos/fórmulas perigosos, segredos ou informações além do necessário.

## Relatório e reconciliação

O dry run deve gerar resumo imutável ligado a `carga_id`, hash do arquivo e versão do mapeamento:

- linhas recebidas, aceitas, rejeitadas e com aviso;
- quantidade e motivo de cada erro, apontando `linha_origem_id` e número da linha;
- transformações propostas/executadas com valor original, novo valor e responsável;
- contagem de posições e totais por depositante, armazém, endereço, SKU, lote/série e condição;
- totais comparativos entre origem e conjunto que seria importado, com diferenças explicadas;
- data/hora/fuso de corte e movimentações ocorridas entre extração, aprovação, carga e go-live;
- hash/versão do relatório submetido à aprovação.

Política proposta: a importação oficial só pode prosseguir sem linhas rejeitadas e sem diferenças não explicadas. Exceções exigem resolução na origem ou aprovação documentada antes da carga; não converter rejeição em zero, descartar linha ou ajustar total para “fechar”. A aprovação do relatório exato deve vir do supervisor do armazém e representante autorizado do depositante, como definido nas decisões vigentes.

## Idempotência, falhas e rollback

- Cada carga tem UUID `carga_id`; cada posição de origem tem chave estável. A identidade da abertura inclui carga aprovada e chave da linha/posição, impedindo dupla importação.
- Mesmo `carga_id` e mesmo hash: retornar estado/resultado existente; não criar novas aberturas. Mesmo ID com arquivo ou mapeamento diferente: conflito.
- Estados sugeridos da carga: `recebida`, `validando`, `rejeitada`, `aguardando_aprovacao`, `aprovada`, `importando`, `importada`, `reconciliada`, `cancelada`. Transições finais e reprocessamento dependem de revisão.
- Antes da confirmação, falha pode cancelar staging/dry run sem alterar saldo oficial.
- Após movimento de abertura confirmado, não apagar ledger nem executar rollback destrutivo. Corrigir por procedimento compensatório/reimportação controlada, com decisão, evidência, dupla aprovação e reconciliação. O procedimento técnico precisa ser definido antes da carga oficial.
- Arquivo original, relatórios, aprovações e comprovantes ficam em storage privado com hash e política de retenção/acesso a definir; banco mantém referências e metadados, não URL pública.

## Critérios de aceite da estrutura

1. É possível carregar o mesmo arquivo para staging mais de uma vez sem tocar no saldo oficial.
2. Dry run identifica linhas inválidas/duplicadas e explica exatamente por que foram aceitas ou rejeitadas.
3. Totais de origem e destino reconciliam nas dimensões acordadas antes de go-live.
4. Aprovações vinculam pessoas autorizadas, arquivo, mapeamento, relatório e data de corte por hash/versão.
5. Carga oficial repetida não duplica movimentos ou quantidades; arquivo alterado com o mesmo identificador é recusado.
6. Ledger mostra uma abertura rastreável a carga, linha de origem, ator e corte; o histórico antigo não é inventado.
7. Falha técnica não deixa lote parcial marcado como sucesso nem disponibiliza saldo bloqueado.
8. Exportação/relatório de erro não expõe informação sensível e pode ser arquivado junto da fonte.

## Regra aprovada de identificação rastreável

- Sem rastreabilidade por lote/série: posição agregada por SKU, unidade, endereço e condição.
- Produto com lote: separar por código de lote; manter fabricação/validade associadas quando aplicáveis.
- Produto com validade: exigir a data quando definida como controlada no cadastro e mantê-la na combinação rastreável da posição.
- Produto serializado: uma unidade por série, quantidade 1; validar unicidade no escopo do produto e conservar vínculo com lote quando existente.
- Produto bloqueado/quarentena: conservar as mesmas dimensões identificadoras e registrar condição bloqueada e motivo; não contar como disponível.
- Não inventar nem normalizar silenciosamente lote, datas ou série. Toda conversão requer regra aprovada e trilha do valor original/aplicado.

Este padrão foi aceito como base para o desenho do piloto. A aplicação às políticas e dados reais do armazém/depositante ainda será conferida por amostras.

## Dados ainda necessários para fechar o template

- Uma planilha de exemplo anonimizada de cada origem prevista e pessoa responsável pelo dado.
- Colunas existentes, códigos, unidades, precisão, delimitadores, formatos de data e volume de linhas.
- Conferir com amostras reais as políticas de lote, validade e série por produto, incluindo se a validade é controlada separadamente ou vinculada ao lote e se linhas representam saldo agregado ou unidade/pallet.
- Mapeamento do layout aos endereços do armazém e tratamento de saldo em recebimento/quarentena.
- Procedimento de contagem física, data de extração, janela de corte e tratamento dos movimentos durante a virada.
- Lista aprovada de motivos de bloqueio e quem autoriza correções/exceções.
- Storage privado disponível, aprovadores nominados, retenção e evidência de aceite.
- Estratégia de recuperação/reconciliação após uma falha durante importação oficial.

## Referências

- [[Decisões vigentes]]
- [[Requisitos#RNF-011 — Migração de dados controlada]]
- [[Proposta de esquema físico MVP]]
- [[Modelo lógico e conceitual]]
- [[Matriz de reconciliação do esquema SQL]]
- [[Plano de execução do piloto - recebimento e saldo]]
