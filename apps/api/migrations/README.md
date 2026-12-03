# Migrações MySQL

As migrações ficam neste diretório em módulos ESM JavaScript com nome `<versão>_<descrição>.js`. O build copia os arquivos versionados para `dist/migrations/` e verifica os exports `up` e `down`.

## Comandos

Execute dentro de `apps/api/`, com as variáveis DB_* configuradas em `.env`:

```powershell
npm run build
npm run db:check
npm run db:migrations:verify
npm run db:migrate:list
npm run db:migrate:latest
npm run db:migrate:rollback
```

`db:check` é somente leitura. `db:migrate:latest` aplica as pendências e `db:migrate:rollback` reverte o último lote; revise cada `down` antes de executá-lo. Nenhum comando de migração roda automaticamente no startup da API.

## Schema atual

Dez migrações versionadas criam empresa, organização/armazém, catálogo, ledger, autenticação, recebimento, política de rastreabilidade, histórico de conferência, decisão de excesso e histórico de tratativas de divergência. O mínimo é MySQL 8.0.16 por causa de constraints `CHECK`. A conexão Knex define timezone de sessão UTC.

Em 2026-12-03, MySQL 8.4.8 no serviço local aplicou dez migrações ao schema `teste`; `db:check` reportou dez aplicadas, zero pendentes e zero sem arquivo. A integração WMS aplicou as dez migrações em schema descartável e passou; a suíte padrão mantém os dois testes MySQL opt-in ignorados.

## Dataset fictício local

O arquivo `../fixtures/demo-master-data.json` contém somente dados fictícios. Em desenvolvimento local, execute com `NODE_ENV=development`, MySQL loopback e schema cujo nome indique dev/demo/teste:

```powershell
npm run db:seed:demo -- --apply-fictitious-demo-fixture
```

O comando insere empresa, depositantes, armazém, áreas, endereços, produtos e saldos fictícios com movimentos de abertura. É idempotente para seus próprios registros; se encontrar cadastros ou saldos conflitantes, aborta sem sobrescrevê-los. Não cria usuário/perfil e não substitui a importação controlada de saldo inicial.

Para a demo online, uma segunda proteção permite apenas `NODE_ENV=production`, schema exatamente `estoque_mais_demo`, host não-loopback, `AUTH_DEMO_MODE=false`, flags `--apply-fictitious-demo-fixture --allow-remote-demo-target` e confirmação explícita em `DEMO_SEED_CONFIRMATION`. Os comandos estão no runbook online. Nunca usar em banco de cliente ou produção operacional.

## Recuperação de falha

MySQL pode confirmar DDL implicitamente; transação Knex não transforma uma sequência de `CREATE`/`ALTER` em reversão atômica. Se uma migração falhar:

1. Pare e registre o erro sem copiar credenciais.
2. Confirme host e schema e inspecione `knex_migrations` e os objetos afetados.
3. Compare o estado real com o `up`; não execute `latest` repetidamente sem entender o efeito parcial.
4. Repare com uma nova migração após revisão; não edite migração aplicada nem apague o ledger manualmente.
5. Use rollback apenas quando o `down` for seguro para os dados existentes.

O runbook não foi ensaiado com falha parcial. As referências oficiais estão no [commit implícito de DDL](https://dev.mysql.com/doc/refman/8.4/en/implicit-commit.html), [Atomic DDL](https://dev.mysql.com/doc/refman/8.4/en/atomic-ddl.html) e [constraints CHECK no MySQL 8.0.16](https://dev.mysql.com/doc/relnotes/mysql/8.0/en/news-8-0-16.html).
