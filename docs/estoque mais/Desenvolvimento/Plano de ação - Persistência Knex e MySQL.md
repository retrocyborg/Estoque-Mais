---
tipo: plano-de-acao-tecnica
status: schema-local-aplicado; recuperacao-parcial-pendente
produto: Estoque Mais
cartao: DEV-005
atualizado_em: 2026-12-03
---

# Persistência Knex e MySQL

## Objetivo

Manter acesso MySQL/InnoDB por Knex com configuração sem segredos versionados, migrações reproduzíveis e evidência separada entre o banco local de desenvolvimento e schemas descartáveis de integração.

## Estado atual observado

- Knex/mysql2, configuração DB_*, ciclo de vida do pool, runner de migrações, `db:check` e verificação do build estão implementados.
- Sete migrações criam empresa, organização/armazém, catálogo, ledger, autenticação, recebimento e política de controles de lote/validade.
- MySQL 8.4.8 local no schema `teste`: nove aplicadas, zero pendentes, zero registradas sem arquivo. `/health/ready` respondeu HTTP 200.
- Uma instância descartável de teste recebeu as nove migrações; a integração WMS passou após o fluxo de excesso e conferência idempotente, e o schema foi removido.
- Os cinco primeiros passos de DDL já tiveram aplicação/rollback/reaplicação histórica em MySQL 8.4.8 descartável. O ciclo das duas migrações mais recentes e a recuperação de falha parcial ainda não foram ensaiados.
- A conexão atual ao schema local foi utilizada para aplicar migrações e seed fictício. Credenciais permaneceram em `.env` e não foram impressas.

## Operação local

Copie `.env.example` para `.env` e configure `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` e `AUTH_RATE_LIMIT_SECRET`. Mantenha o arquivo fora do Git. Dentro de `apps/api/`:

```powershell
npm run build
npm run db:check
npm run db:migrate:list
npm run db:migrate:latest
```

`db:check` não executa DDL. Nenhuma migração roda no startup. MySQL 8.0.16 ou superior é necessário por causa de constraints `CHECK`.

Para dataset sintético, use o guardado `npm run db:seed:demo -- --apply-fictitious-demo-fixture`; consulte `apps/api/migrations/README.md`. Não carregar dados reais, de clientes ou de produção.

## Itens DEV-005 ainda abertos

| Item | Estado | Próxima evidência |
|---|---|---|
| Conectividade e schema local | Verificados em `teste`, MySQL 8.4.8 | Registrar qualquer mudança de ambiente sem expor credenciais |
| Sete migrações em banco vazio | Aplicadas no local e descartável | Completar verificação de estrutura após nova migração |
| Repetição do runner | Seed idempotente; runner `latest` não foi reexecutado após conclusão neste registro | Executar `latest` sem pendências e observar zero alterações |
| Rollback/reaplicação das migrações recentes | Pendente | Usar schema descartável novo e verificar sete versões, sem dados operacionais |
| Recuperação após DDL parcial | Pendente | Simular exclusivamente em schema descartável e seguir runbook |
| Backup/restauração e RPO/RTO | Fora desta fatia | Definir topologia e responsáveis antes de piloto com dados reais |

## Segurança e limites

- Nunca conectar a banco de cliente/produção para validar o MVP.
- Não expor `.env`, senhas, tokens ou segredos em chat, logs ou histórico.
- DDL MySQL pode confirmar implicitamente; não tratar rollback Knex como transação DDL global.
- `bd_01.sql` e `banco-mysql-main/` são materiais legados/de demonstração, não schema de produção.
- Banco conectado e health check positivo não comprovam regras WMS, aceite operacional, segurança de implantação ou consistência com sistemas externos.
