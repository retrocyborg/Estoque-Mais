# Estoque Mais

O Estoque Mais está em descoberta e validação como WMS mobile-first para pequenos e médios operadores logísticos. Mercado, ROI, adoção e aceite do piloto ainda precisam de evidência. O código atual é um MVP de desenvolvimento e não deve controlar estoque real.

## Frentes do repositório

1. **PWA demonstrativa** em `app_src/assets/`: interface local com dados fictícios; não autentica nem sincroniza com a API.
2. **API Fastify/TypeScript** em `apps/api/`: autenticação e sessões, migrações Knex/MySQL, leitura de catálogos autorizados, permissões operacionais e fluxo parcial de agendamento/recebimento, incluindo decisão auditada para destinação de excesso.
3. **App Expo/React Native** em `apps/mobile/`: login e sessão segura, painel fictício e tela conectada de agendamentos/recebimentos. Uma contagem já aberta pode ser guardada como rascunho local em falha de rede e enviada manualmente depois; qualquer movimento exige API.

## Estado observado em 2026-12-03

- MySQL local 8.4.8, schema `teste`: dez migrações aplicadas; `db:check` confirmou zero pendentes e zero entradas sem arquivo.
- API iniciou localmente; `/health/live` e `/health/ready` responderam 200. A instância foi encerrada após a verificação.
- A suíte API passou com 56 testes, zero falhas e dois testes MySQL opt-in ignorados; integração WMS passou em schema descartável com dez migrações. Typecheck, build e lint OpenAPI passaram. A validação visual no Android e o aceite operacional continuam pendentes.

## Iniciar desenvolvimento

Veja [`apps/api/README.md`](apps/api/README.md) e [`apps/mobile/README.md`](apps/mobile/README.md) para instalação e configuração local. A API usa `.env` local, não versionado. Para carregar apenas dados fictícios em schema local permitido:

```powershell
cd apps/api
npm run db:seed:demo -- --apply-fictitious-demo-fixture
```

O seed não cria usuário. `npm run auth:bootstrap` cria a primeira conta administrativa depois da empresa fictícia existir.

## Limites atuais

- Sem telas de cadastro autenticado de cadastros WMS, anexos privados, integração de saldo disponível com reservas ou importação controlada de saldo inicial. O app passou a registrar tratativas de divergências e decisões transcritas do depositante; ainda faltam anexos privados e ações formais de bloqueio/liberação aprovadas. O app permite solicitar e decidir a marcação de excesso para entrega futura; a expedição ainda não está implementada.
- O painel de estoque móvel e a PWA usam dados locais fictícios; não representam saldos do banco.
- A demonstração offline usa dados fictícios. No recebimento conectado, a conferência pode ser rascunho local não confirmado e requer envio explícito; agendamento, início, putaway e conclusão exigem API.
- Foram preparados `Dockerfile`, Compose e Caddy para uma demo online isolada com MySQL privado e HTTPS. A hospedagem, domínio, segredos, perfis de demonstração e execução real ainda estão pendentes; o modo local atual não publica serviço.
- Integração fiscal FocusNFe/CT-e, operação real, backup/restauração, validação do piloto, mercado, ROI e disposição a pagar permanecem pendentes.

## Documentação

[`docs/estoque mais/README.md`](docs/estoque%20mais/README.md) navega as decisões e planos canônicos. PDFs, apresentações, imagens e APKs são materiais derivados e devem ser conferidos pela data e pelo escopo.
