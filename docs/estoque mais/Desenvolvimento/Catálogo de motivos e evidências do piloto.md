---
tipo: catalogo-de-motivos
status: aprovado-para-mvp-inicial
produto: Estoque Mais
escopo: ensaio-sintetico-e-regras-mvp
atualizado_em: 2026-12-02
---

# Catálogo de motivos e evidências do piloto

## Estado e regras de uso

Os códigos abaixo foram confirmados pelo usuário para o MVP inicial em 2026-12-02 e padronizam registros, relatórios e autorização. No ensaio, valores e anexos são fictícios. O texto livre complementa o código; não substitui motivo controlado quando uma decisão altera estado, disponibilidade ou saldo.

Cada registro deve vincular o motivo a uma entidade e evento concretos, manter valores anteriores e observados e preservar histórico append-only. Não guardar credenciais, tokens, URLs públicas ou dados pessoais desnecessários em motivos, logs ou anexos.

## Motivos de recebimento e agendamento

| Código aprovado para o MVP | Uso | Campos/evidência mínimos | Tratamento padrão |
|---|---|---|---|
| `FALTA_QUANTIDADE` | Quantidade recebida menor que a esperada | Recebimento/item, unidade, esperado, contado, diferença, ator e horário | Manter pendente até segunda ordem; sem encerramento automático |
| `EXCESSO_QUANTIDADE` | Quantidade recebida maior que a esperada | Recebimento/item, unidade, esperado, contado, diferença e endereço de segregação | Segregar e bloquear; entrega exige destinação marcada e autorização registrada do supervisor |
| `AVARIA` | Dano visível no produto ou embalagem | Item, quantidade afetada, descrição e evidência disponível | Bloquear quantidade afetada e encaminhar à quarentena/gaiola configurada |
| `SUSPEITA_QUALIDADE` | Sinal que exige avaliação do depositante | Item, quantidade, descrição, evidência disponível e contato/tratativa | Bloquear e segregar até decisão autorizada |
| `PRODUTO_DIVERGENTE` | Produto observado difere do esperado | SKU esperado e observado, quantidade, unidade e evidência disponível | Bloquear e segregar; não substituir SKU silenciosamente |
| `LOTE_DIVERGENTE` | Lote observado difere do documento/cadastro esperado | Lote esperado/observado, produto e evidência | Pausar confirmação da linha até conferência; preservar ambos os valores |
| `SERIE_DIVERGENTE` | Série ausente, repetida ou divergente | Produto, lote, série esperada/observada e unidade afetada | Recusar identidade inconsistente; sem movimento parcial |
| `VALIDADE_DIVERGENTE` | Validade ausente ou incompatível com política do produto | Produto/lote, validade esperada/observada e fonte | Pausar linha e aplicar bloqueio conforme política validada |
| `UNIDADE_DIVERGENTE` | Unidade recebida ou convertida não corresponde à unidade acordada | Unidade esperada/observada, fator de conversão e quantidade antes/depois | Pausar linha; conversão requer regra explícita, responsável e trilha |
| `REFERENCIA_NF_AUSENTE` | Recebimento sem referência de NF exigida | Agendamento, responsável e informação disponível | Impedir transição de `rascunho` para `agendado` até associar ao menos uma NF referente |
| `COMPROVANTE_AGENDAMENTO_AUSENTE` | Comprovante de agendamento obrigatório não associado | Agendamento e responsável | Impedir transição de `rascunho` para `agendado` até associar o comprovante |
| `CANCELAMENTO_AGENDAMENTO` | Agendamento cancelado | Agendamento, autor, horário e justificativa | Encerrar agendamento antes do início físico; após check-in, registrar ocorrência em vez de apagar o fluxo |
| `ALTERACAO_AGENDAMENTO_CONFIRMADO` | Janela ou documento alterado após confirmação | Valor anterior/novo, autor, horário e motivo | Registrar evento imutável e notificar os papéis definidos pela operação |

## Motivos de estoque e aprovação

| Código aprovado para o MVP | Uso | Evidência mínima | Autoridade aprovada |
|---|---|---|---|
| `BLOQUEIO_AVARIA` | Bloquear item por avaria | Referência da ocorrência e quantidade | Operador pode solicitar; supervisor aprova; urgência segue regra vigente e revisão posterior |
| `BLOQUEIO_SUSPEITA` | Bloquear para inspeção/qualidade | Ocorrência, quantidade e responsável pela tratativa | Operador solicita; supervisor aprova ou usuário autorizado bloqueia em urgência com revisão |
| `BLOQUEIO_QUARENTENA` | Bloquear item segregado | Motivo originador e endereço de quarentena | Supervisor ou pessoa autorizada conforme matriz |
| `LIBERACAO_BLOQUEIO` | Encerrar restrição existente | Bloqueio original, decisão, evidência, quantidade e aprovador | Supervisor; não reabilitar quantidade além do bloqueio original |
| `LIBERACAO_EXCESSO_PARA_ENTREGA` | Marcar excesso para entrega/liberação | Ocorrência de excesso, quantidade, destinação, ator e decisão do supervisor | Supervisor; execução física e movimento de saída dependem do escopo de expedição |
| `AJUSTE_INVENTARIO` | Ajustar saldo após divergência de inventário | Contagens preservadas, diferença, justificativa e vínculo da solicitação | Supervisor aprova antes do movimento; solicitante não aprova a própria solicitação |
| `DEVOLUCAO` | Registrar retorno vinculado a expedição | Expedição de origem, produto, quantidade e condição | Supervisor aprova inspeção/liberação; fora do primeiro ensaio de recebimento |
| `RECUSA_AVAL_DEPOSITANTE` | Registrar recusa de representante autorizado | Representante, organização/depositante, decisão, data/hora e evidência | Conferente transcreve; não decide em nome do depositante |
| `CORRECAO_COMPENSATORIA` | Corrigir efeito de movimento concluído | Movimento original, novo movimento, motivo, autor, aprovador e vínculo | Aprovação conforme alçada; nunca editar ou apagar o movimento original |

## Evidências e campos comuns

Para divergência, bloqueio, liberação, cancelamento, ajuste ou decisão que altere disponibilidade, registrar conforme aplicável:

- código do motivo, entidade/ID e vínculo com recebimento, agendamento, item, posição ou movimento;
- empresa, armazém e depositante obtidos do escopo autorizado no servidor;
- produto/SKU, unidade, quantidade, lote e série observados, preservando também o esperado;
- ator, instante com fuso, estado anterior/novo e responsável pela próxima ação;
- justificativa curta e evidência anexada ou referência privada ao arquivo, com hash/versão quando disponível;
- decisão e aprovador, quando exigidos; para decisão do depositante, representante autorizado, organização, decisão, data/hora e evidência.

Fotos e documentos devem ficar em armazenamento privado com acesso controlado; banco guarda referência e metadados necessários. Política de retenção e tamanho/formato máximo dos anexos ainda dependem do ambiente.

## Regras de validação

- Motivo obrigatório para cancelamento, bloqueio/desbloqueio, ajuste, recusa, liberação de excesso e correção compensatória.
- Evidência da autorização é obrigatória antes da ação autorizada; não aceitar aprovação implícita por comentário.
- Recontagem gera observação nova. Divergência não muda saldo sozinha.
- Bloqueio reduz disponibilidade, sem alterar quantidade física. Liberação remove somente o bloqueio aprovado.
- Avaria, validade e quarentena são motivos de bloqueio conforme o modelo vigente; não criar estados paralelos de saldo para representá-los.
- Nenhum motivo permite tolerância, arredondamento, substituição de SKU/lote/série ou descarte silencioso.
- Falha de conexão não confirma decisão nem operação; retry usa idempotência e consulta o estado já persistido.

## Detalhes de implementação e configuração ainda necessários

- Mapear códigos para chaves internas e textos de interface sem alterar o significado aprovado.
- Definir limites/tipos de anexos, armazenamento privado, controle de acesso e retenção conforme ambiente.
- Configurar destinos físicos e acesso por armazém para quarentena/gaiola.
- Implementar a entrega física do excesso no fluxo de expedição quando esse fluxo estiver disponível; até lá, a marcação e autorização não criam baixa de estoque.
- Implementar a alçada de bloqueio urgente, liberação de bloqueio, correção compensatória e anulação conforme matriz aprovada e separação de solicitação/aprovação.

## Referências

- [[Decisões vigentes]]
- [[Requisitos]]
- [[Modelo lógico e conceitual]]
- [[Estados e transições do piloto - recebimento]]
- [[Matriz de permissões do piloto]]
