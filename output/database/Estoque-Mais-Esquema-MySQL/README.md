# Estoque Mais — export do esquema MySQL

Gerado em 2026-11-26 a partir das migrações versionadas. Inclui DDL e consultas somente leitura, sem dados de negócio.

## Importar

Requer MySQL 8.0.16 ou superior. Em uma instância de desenvolvimento identificada e autorizada:

```cmd
mysql --user=<usuario> --password < schema.sql
```

O script cria ou seleciona `estoque_mais_dev` e cria tabelas sem apagar objetos. Não inclua senha na linha de comando. Use uma base descartável ou previamente revisada.

## Inspecionar

Selecione `estoque_mais_dev` no MySQL Workbench e execute `inspecao.sql`. As consultas leem versão do servidor, tabelas, colunas, constraints, FKs, índices e CHECKs em `information_schema`.

## Escopo

Inclui empresa, organização/armazéns, catálogo/rastreabilidade, saldo físico/ledger e autenticação interna: usuário, perfil, permissão, escopo por depositante, sessão revogável, limitadores e eventos de autenticação. Não inclui reservas, bloqueios, recebimento, pedido/expedição, inventário ou devolução. Não representa um banco MVP operacional. Nenhuma migração foi aplicada em banco conectado.

O dump antigo `bd_01.sql` e os SQLs em `banco-mysql-main/` não foram incorporados.

## Regerar

Na raiz do repositório, execute `node apps/api/scripts/export-schema.mjs`. O script captura DDL das migrações sem conexão MySQL.
