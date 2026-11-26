# Migrações MySQL

As migrações de schema ficam neste diretório em módulos JavaScript ESM (`.js`), com nomes no formato `<versão>_<descrição>.js` (por exemplo, `202611250001_create_empresa.js`), em ordem cronológica, e são executadas pelo Knex. `npm run build` copia esses arquivos para `dist/migrations/` e valida que cada módulo ESM exporta `up` e `down`; arquivos JavaScript sem nome versionado fazem o build falhar. `npm run db:migrations:verify` compara nomes e carrega os exports compilados sem conexão ao banco. Use `npm run db:check` para consultar o estado sem aplicar alterações; `npm run db:migrate:latest` para aplicar pendências; `npm run db:migrate:list` para consultar o estado; e `npm run db:migrate:rollback` para reverter o último lote.

Cada migração deve ser revisada, nomeada de forma estável e incluir `up` e `down` quando a reversão for segura. Não incluir dados reais, credenciais nem alterações manuais do ambiente. A migração inicial `202611250001_create_empresa.js` implementa o mapeamento aprovado em `docs/estoque mais/Desenvolvimento/Proposta de esquema físico inicial - empresa.md`. O DDL exige MySQL 8.0.16 ou superior por usar constraints `CHECK`; confirme essa compatibilidade no ambiente autorizado antes da aplicação. Migrações para autenticação/sessões aguardam PLAT-03 e o refinamento DEV-010A.

## Recuperação de migração com falha

Este procedimento é a regra de trabalho para desenvolvimento; ainda não foi ensaiado porque não há conexão MySQL de desenvolvimento confirmada. O repositório contém a migração inicial de `empresa`, ainda não aplicada nem testada em servidor real.

1. **Pare novas tentativas e preserve evidências.** Registre comando, versão do Node/npm/MySQL, nome da migração e erro sem copiar credenciais. Não rode `latest` repetidamente para “ver se passa”.
2. **Confirme o ambiente antes de alterar qualquer coisa.** Verifique que a conexão aponta ao banco de desenvolvimento do projeto. Em banco compartilhado ou de cliente, interrompa e faça a análise com o responsável; nunca use o procedimento de limpeza de banco local.
3. **Inspecione o estado real.** Rode `npm run db:migrate:list` e compare a tabela `knex_migrations` e os objetos modificados com o `up` da migração. Não considere a tabela de controle uma prova completa: a instrução de migração pode ter aplicado DDL antes de falhar.
4. **Considere o comportamento do MySQL.** DDL como `CREATE TABLE` e `ALTER TABLE` causa commit implícito; transações Knex não garantem desfazer toda uma migração MySQL. InnoDB oferece atomicidade para cada operação DDL suportada, mas isso não transforma uma sequência de DDL em uma única transação.
5. **Escolha recuperação após revisão.** Se nenhum efeito ocorreu, corrija a causa e reaplique. Se houve efeito parcial, documente os objetos presentes e escreva uma migração corretiva nova que reconcilie o estado com segurança. Não edite migração já aplicada, não apague registro de `knex_migrations` manualmente e não rode rollback às cegas.
6. **Para banco local descartável apenas**, depois de confirmar o nome/schema e preservar a evidência necessária, pode-se recriar a base vazia e reaplicar todas as migrações. A operação deve mirar somente o banco local identificado; não automatizar `DROP DATABASE` no runner.
7. **Valide e registre.** Rode `list`, aplique com `latest`, confira estrutura/dados afetados e registre o resultado. A reversão só é permitida quando o `down` foi revisado e é seguro para os dados existentes.

O MySQL documenta DDL como causa de commit implícito e distingue DDL atômico de DDL transacional: [Statements That Cause an Implicit Commit](https://dev.mysql.com/doc/refman/8.4/en/implicit-commit.html) e [Atomic DDL](https://dev.mysql.com/doc/refman/8.4/en/atomic-ddl.html).

A migração de `empresa` usa coluna gerada indexada para restringir CNPJ a empresas ativas; o MySQL permite índices em colunas geradas e múltiplos valores `NULL` em índice `UNIQUE`: [Generated Columns](https://dev.mysql.com/doc/refman/8.4/en/create-table-generated-columns.html), [Generated Column Indexes](https://dev.mysql.com/doc/refman/8.4/en/generated-column-index-optimizations.html) e [CREATE INDEX / Unique Indexes](https://dev.mysql.com/doc/refman/8.4/en/create-index.html). Constraints `CHECK` são aplicadas a partir do MySQL 8.0.16: [MySQL 8.0.16 release notes](https://dev.mysql.com/doc/relnotes/mysql/8.0/en/news-8-0-16.html). A API define o fuso da sessão com `SET time_zone = '+00:00'`; MySQL documenta que `DATETIME` não é armazenado em UTC automaticamente e que o fuso da sessão afeta `CURRENT_TIMESTAMP`: [Time Zone Support](https://dev.mysql.com/doc/refman/8.4/en/time-zone-support.html), [DATETIME Initialization](https://dev.mysql.com/doc/refman/8.4/en/timestamp-initialization.html).

O diretório contém a primeira migração de domínio (`empresa`). A aplicação repetida em banco limpo, rollback e exercício desta recuperação continuam pendentes de um MySQL de desenvolvimento confirmado.

## Verificacao somente leitura

Antes de aplicar DDL, `npm run db:check` pode consultar a versao do servidor e o estado da tabela `knex_migrations`, comparando o historico registrado com os arquivos compilados. O comando nao aplica nem reverte migracoes e nao cria tabela de controle. Requer build e conexao configurada. A verificacao do catalogo usa [`knex.schema.hasTable`](https://knexjs.org/guide/schema-builder.html). Este fluxo foi coberto por testes unitarios puros, mas ainda nao foi exercitado em MySQL.

## Esquema fisico do MVP

As migracoes `202611260001` a `202611260003` implementam a primeira fatia da proposta `docs/estoque mais/Desenvolvimento/Proposta de esquema fisico MVP.md`: cadastros de depositante/cliente e armazem/endereco, catalogo e rastreabilidade, saldo fisico e ledger de movimentos. Ainda faltam reservas, bloqueios, recebimento, saida, inventario, devolucao e auditoria. Nenhuma dessas migracoes foi aplicada em MySQL; o ambiente de desenvolvimento precisa ser identificado e autorizado antes de aplicar DDL. As escolhas fisicas continuam como proposta ate aceite documental.
