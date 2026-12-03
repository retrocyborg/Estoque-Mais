---
tipo: relatorio-inspecao-codigo
status: inspecao-com-validacao-parcial
produto: Estoque Mais
data: 2026-12-03
branch: feature/mobile-wms-online-demo
commit: 7046315
---

# Relatório de inspeção de código

## Escopo

Este relatório aponta os principais componentes implementados na branch `feature/mobile-wms-online-demo`, registra as validações executadas e destaca limitações que afetam a demonstração. A inspeção não equivale a aceite operacional nem a teste em aparelho físico. Nenhuma conta foi criada ou alterada; a carga fictícia foi conferida no schema local `teste` e não inseriu registros nesta execução.

## Código implementado

### API, autenticação e permissões

- [`apps/api/src/app.ts`](../../../apps/api/src/app.ts): composição da API e rotas de prontidão; `/health/ready` confirma conexão ao MySQL e presença das tabelas exigidas.
- [`apps/api/src/auth/routes.ts`](../../../apps/api/src/auth/routes.ts) e [`apps/api/src/auth/service.ts`](../../../apps/api/src/auth/service.ts): login, sessão, troca de senha, logout, criação de usuários, redefinição de senha e revogação de sessão.
- [`apps/api/src/auth/bootstrap-admin.ts`](../../../apps/api/src/auth/bootstrap-admin.ts): bootstrap local de administrador. O perfil inicial recebe `usuarios.gerenciar`; o bootstrap não concede permissões operacionais WMS.
- [`apps/api/src/wms/inbound-routes.ts`](../../../apps/api/src/wms/inbound-routes.ts): catálogo de depositantes, armazéns, produtos e endereços; agendamentos; início e conferência de recebimento; divergências; excesso; endereçamento; consulta de saldo e conclusão.
- [`apps/api/migrations/202611260004_create_authentication.js`](../../../apps/api/migrations/202611260004_create_authentication.js) e as migrações `20261202*` a `20261204*`: tabelas de autenticação, permissões WMS, recebimentos, controles de lote/validade/série, contagem, excesso e tratativas.
- [`apps/api/openapi.yaml`](../../../apps/api/openapi.yaml): contrato publicado da API.

### Aplicativo Android

- [`apps/mobile/src/app/index.tsx`](../../../apps/mobile/src/app/index.tsx): entrada, saúde da API, login, sessão, troca obrigatória de senha, logout e configuração do servidor.
- [`apps/mobile/src/app/agendamentos.tsx`](../../../apps/mobile/src/app/agendamentos.tsx): interface para consultar/criar agendamentos e conduzir o recebimento, contagem, divergências, excesso e endereçamento.
- [`apps/mobile/src/lib/api.ts`](../../../apps/mobile/src/lib/api.ts): chamadas HTTP autenticadas para os endpoints WMS e persistência da URL da API no SecureStore.
- `apps/mobile/scripts/build-android.ps1` e `apps/mobile/plugins/withShortCmakeStaging.js`: suporte ao build Android neste ambiente Windows.

### Protótipo web/PWA

- [`app_src/assets/index.html`](../../../app_src/assets/index.html), [`app_src/assets/app.js`](../../../app_src/assets/app.js), [`app_src/assets/styles.css`](../../../app_src/assets/styles.css) e [`app_src/assets/sw.js`](../../../app_src/assets/sw.js): protótipo navegável com perfis e dados locais.
- O estado do protótipo é salvo em `localStorage`; `app.js` não chama a API WMS. A PWA é uma demonstração separada e não sincroniza suas alterações com o MySQL.

### Carga fictícia e implantação

- [`apps/api/fixtures/demo-master-data.json`](../../../apps/api/fixtures/demo-master-data.json): empresa, depositantes, armazém, endereços, produtos e saldos fictícios.
- [`apps/api/src/db/seed-demo.js`](../../../apps/api/src/db/seed-demo.js) e [`apps/api/src/db/demo-seed-policy.ts`](../../../apps/api/src/db/demo-seed-policy.ts): carga idempotente com bloqueio para destinos fora de desenvolvimento local ou do schema remoto de demonstração explicitamente autorizado.
- [`apps/api/Dockerfile`](../../../apps/api/Dockerfile), [`apps/api/compose.demo.yaml`](../../../apps/api/compose.demo.yaml) e [`apps/api/Caddyfile`](../../../apps/api/Caddyfile): proposta de API e MySQL privados atrás de HTTPS.
- [`Guia de implantação da demonstração online.md`](<Guia de implantação da demonstração online.md>): passos, limites e estado do túnel e da hospedagem.

## Validação observada

- `npm run test:web`: **7 testes passaram** após alinhar a expectativa do service worker para `estoquemais-cache-v3`.
- `npm run validate` em `apps/api`: **61 testes, 59 passaram e 2 foram pulados**; typecheck, build e lint OpenAPI concluídos. Os dois testes pulados são indicados pelo runner como skipped; esta execução não os valida.
- Build Android release: concluído com bundle JavaScript incluído; APK contém `arm64-v8a` e `x86_64`. SHA-256: `A1F52F2351D182500BF83ACBE0C3576874C61511A81189077CC04B1E6A2B49EF`.
- API local: `/health/ready` respondeu `200` com `database: ok` e `schema: ready`; `/api/v1/auth/session` sem token respondeu `401` pelo túnel.
- MySQL: serviço local `MySQL84` está rodando. A carga fictícia foi executada com a proteção de desenvolvimento habilitada no schema `teste`; os contadores desta execução foram todos zero, indicando que os registros previstos já existiam.
- O APK ainda não foi instalado nem testado em aparelho físico. Não há dispositivo Android conectado nesta sessão.

## Achados e pendências

### Bloqueia o fluxo WMS autenticado

O código não provisiona uma conta operacional de demonstração. O bootstrap cria um administrador com `usuarios.gerenciar`, mas não cria um perfil Supervisor WMS; a carga fictícia cria cadastros e saldos, não usuários. A criação de usuário aceita `profileIds` em `apps/api/src/auth/routes.ts`, porém a criação e concessão de permissões de perfil ainda não têm uma rota de administração correspondente. Portanto, prontidão do banco e resposta HTTP da API não provam que um operador consegue entrar e executar o fluxo WMS.

### URL inválida permanece salva

Em `apps/mobile/src/app/index.tsx`, `saveApiSettings` chama `saveApiBaseUrl` antes de verificar a saúde do servidor. `apps/mobile/src/lib/api.ts` grava o valor no SecureStore imediatamente. Se a checagem falhar, a URL inacessível continua ativa e será carregada na próxima inicialização. A tela permite editar novamente, mas a persistência antes do teste pode confundir a recuperação. Sugestão: só confirmar a gravação após uma resposta válida, ou restaurar o endereço anterior quando a verificação falhar.

### Protótipo web não usa o backend

O protótipo PWA guarda dados localmente e não usa os endpoints da API. Não usar essa interface para comprovar persistência, autenticação ou sincronização com o MySQL.

### Hospedagem ainda temporária

O Funnel do Tailscale não está configurado na tailnet. O Pinggy foi validado como túnel temporário e a sessão gratuita expira após 60 minutos. A API e o MySQL continuam nesta máquina; não há serviço MySQL hospedado. A configuração Compose existe no código, mas não foi validada com Docker Compose neste checkout.

### Validação em aparelho pendente

O APK foi compilado e inspecionado, mas ainda falta instalação e teste real de configuração do servidor, login, troca obrigatória de senha, agendamento e recebimento no aparelho Android.

## Próximos passos sugeridos para inspeção

1. Revisar a validação e a política de persistência da URL em `apps/mobile/src/app/index.tsx` e `apps/mobile/src/lib/api.ts`.
2. Definir um procedimento seguro para criar perfil Supervisor e conta fictícia de demonstração, sem inserir credenciais no Git.
3. Testar login, troca de senha, permissões e todo o recebimento com o APK em aparelho físico.
4. Decidir se o túnel temporário é suficiente ou se a API e o MySQL devem migrar para hospedagem persistente.
5. Exercitar `docker compose config`, build e inicialização da topologia antes de considerar a opção de hospedagem validada.
