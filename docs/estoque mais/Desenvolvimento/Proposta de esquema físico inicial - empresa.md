---
tipo: proposta-de-esquema-fisico
status: aprovada-para-implementacao
produto: Estoque Mais
cartao: DEV-005 / DEV-010A
atualizado_em: 2026-11-25
---

# Proposta de esquema físico inicial — empresa

## Finalidade e limite

Registrar o refinamento físico aprovado para a primeira migração de domínio, a partir da entidade `empresa` em [[Modelo lógico e conceitual]]. O modelo lógico lista `id`, `razao_social`, `nome_fantasia`, `cnpj`, `status` e timestamps; esta decisão define os tipos, nulabilidade, índices e constraints para a migração inicial.

## Aprovação

O usuário aprovou esta proposta em 2026-11-25 com “pode ser”. O mapeamento abaixo está autorizado para implementação local em migração versionada. Isso não autoriza conexão ao listener MySQL local nem aplicação do DDL em qualquer banco; o ambiente de desenvolvimento continua sem identificação/autorização.

## Mapeamento físico proposto

| Campo/controle | Proposta | Motivo e efeito |
|---|---|---|
| `id` | `BIGINT UNSIGNED AUTO_INCREMENT` como PK | Chave interna simples para referências; os IDs devem ser serializados como strings na API para evitar perda de precisão em JavaScript. A decisão de formato de ID da API continua `A validar`. |
| `razao_social` | `VARCHAR(255) NOT NULL` | Identificação jurídica exigida no cadastro. Limite físico precisa ser conferido com os dados/cadastros do cliente. |
| `nome_fantasia` | `VARCHAR(255) NULL` | Nome fantasia pode não existir ou não ser informado; a regra de nulabilidade precisa de aceite de produto. |
| `cnpj` | `CHAR(14) NOT NULL`, somente os 14 dígitos, charset ASCII/binário e `CHECK` de formato | Armazenamento canônico, sem máscara. A API deve validar também os dígitos verificadores antes de gravar. Máscara fica para apresentação. |
| `status` | `VARCHAR(16)` ASCII/binário, `NOT NULL`, constraint `CHECK` para `ativo` e `inativo`, default `ativo` | Mantém comparação sensível a caixa e os valores iniciais aprovados; restringe outros estados até revisão explícita do modelo. |
| Unicidade do CNPJ ativo | Coluna gerada nula para empresa inativa, derivada de `status` e `cnpj`, com índice único | Implementa “CNPJ único por empresa ativa” sem impedir reutilização do CNPJ após inativação. Coluna gerada é detalhe físico, não campo de domínio/API. Confirmar suporte no MySQL mínimo do piloto. |
| `created_at`, `updated_at` | `DATETIME(3)` em UTC, preenchidos pelo banco; cada conexão Knex define `time_zone = '+00:00'` | Registro temporal uniforme. `DATETIME` não armazena fuso; a sessão UTC é necessária para os defaults/updates `CURRENT_TIMESTAMP(3)`. |
| Engine e charset | InnoDB e `utf8mb4` | Alinha o alvo técnico aprovado. A constraint `CHECK` exige MySQL 8.0.16 ou superior; confirmar a versão no ambiente autorizado. |

## Questões para fechar antes da migração

1. Confirmar versão MySQL autorizada igual ou superior a 8.0.16.
2. Definir se a API expõe IDs como strings, mantendo precisão para `BIGINT`.
3. Validar no ambiente real os defaults UTC e os índices de coluna gerada após instalar a migração.

## Aceite proposto

- Mapeamento físico aprovado pelo usuário e registrado nesta nota; atualizar as fontes canônicas derivadas quando o ciclo de consolidação documental permitir.
- Migração ESM versionada com `up`/`down`, InnoDB e nomes de constraint estáveis; `down` validado apenas em banco descartável vazio.
- Teste de migração em MySQL autorizado: criar, repetir `latest`, verificar unicidade de CNPJ ativo, permitir duplicidade somente para registros inativos quando aplicável, executar rollback e recriar.
- Nenhum dado real no teste; registrar versões, comandos e evidência no plano DEV-005.

## Dependências e evidência atual

- Fonte conceitual: `estoque mais/Modelo lógico e conceitual.md`, seção 2.1.
- Fonte derivada: `estoque mais/Entidades/Empresa operadora.md`, que declara tipos, nulabilidade, índices, constraints e esquema físico pendentes.
- DEV-005 está parcial; a pasta de migrações não possui migração de domínio.
- A instância que escuta em 3306 não foi identificada como banco de desenvolvimento do projeto; nenhuma conexão foi realizada.
- Referências de implementação: [MySQL Generated Columns](https://dev.mysql.com/doc/refman/8.4/en/create-table-generated-columns.html), [MySQL CHECK constraints](https://dev.mysql.com/doc/refman/8.4/en/create-table-check-constraints.html), [MySQL Time Zone Support](https://dev.mysql.com/doc/refman/8.4/en/time-zone-support.html) e [Knex Migrations](https://knexjs.org/guide/migrations.html).
