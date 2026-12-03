---
tipo: runbook-de-implantacao
status: preparacao-tecnica; hospedagem-A-validar
produto: Estoque Mais
escopo: demonstracao-ficticia-online
atualizado_em: 2026-12-03
---

# Guia de implantação da demonstração online

Este guia prepara uma única demonstração móvel com dados fictícios em um servidor Linux. A proposta usa Docker Compose, MySQL privado e Caddy para HTTPS. Nenhuma hospedagem foi provisionada ou publicada; domínio, servidor, acesso administrativo e custo precisam ser definidos antes da execução.

## Preparação incluída no checkout

- `apps/api/Dockerfile`: imagem de produção com build TypeScript, dependências de runtime e execução como usuário não-root.
- `apps/api/compose.demo.yaml`: API e MySQL em redes privadas distintas; somente Caddy publica 80/443. MySQL não publica portas no host.
- `apps/api/Caddyfile`: proxy HTTPS automático para a API.
- `apps/api/demo.env.example`: nomes de configuração sem segredos.
- O `TRUST_PROXY` da API só aceita endereços IP/CIDR numéricos. No Compose, a API confia apenas no subnet interno `172.30.0.0/24`, necessário para reconhecer HTTPS encerrado no Caddy.
- A carga fictícia remota exige simultaneamente `NODE_ENV=production`, banco chamado exatamente `estoque_mais_demo`, flags explícitas, `DEMO_SEED_CONFIRMATION` e `AUTH_DEMO_MODE=false`. O fluxo local de desenvolvimento conserva a exigência de MySQL loopback.

## Variante temporária nesta máquina com túnel HTTPS

Para uma demonstração curta sem contratar VM ou registrar domínio, é possível manter API e MySQL nesta máquina e expor somente a API por um túnel HTTPS. O túnel fornece um hostname temporário; ele não hospeda nem mantém o computador ligado.

1. Confirme que o schema de desenvolvimento tem somente dados fictícios e que `GET http://127.0.0.1:3001/health/ready` responde `200`.
2. Inicie a API compilada em `127.0.0.1:3001` com `NODE_ENV=production`, `AUTH_DEMO_MODE=false` e `TRUST_PROXY=127.0.0.1`. A configuração de banco e o segredo de limite de tentativas vêm do `.env` local da API; não os copie para o APK ou para o repositório.
3. Escolha um túnel HTTPS. Para Quick Tunnel, execute `cloudflared tunnel --url http://127.0.0.1:3001 --no-autoupdate`. Para Funnel, habilite o recurso na tailnet e execute `tailscale funnel --bg 3001`. Anote o hostname HTTPS emitido.
4. Abra **Configurar servidor da API** no APK release, informe o hostname HTTPS e salve; o app testa `/health/ready` e persiste o endereço no dispositivo.
5. Mantenha API, túnel e computador em execução durante a demonstração. Pare o túnel ao terminar.

O Quick Tunnel desta máquina retornou HTTP 429 durante o provisionamento. O Tailscale foi instalado e autenticado, e o dispositivo aparece online, mas o Funnel ainda não foi habilitado na tailnet (`tailscale funnel status` retorna `No serve config`). Quando habilitado, o Funnel pode expor a porta local 3001 em HTTPS; até lá, o túnel Pinggy é o endpoint temporário em uso. Em 2026-12-03, foram confirmados `200` em `/health/ready` e `401 Unauthorized` em `/api/v1/auth/session` sem credenciais. O processo SSH do Pinggy e a API local estavam ativos na última verificação. O plano gratuito do Pinggy limita a sessão a 60 minutos, portanto o endereço e a sessão podem expirar durante a demonstração.

Hostnames temporários podem mudar quando a sessão é reiniciada; qualquer pessoa que conheça o endereço pode alcançar as rotas públicas da API. Dados operacionais exigem autenticação; use apenas dados e contas fictícias. O MySQL permanece local e não deve ter porta exposta. API, túnel e computador precisam permanecer ativos. O endereço do servidor agora pode ser alterado no próprio app em **Configurar servidor da API**, salvo no armazenamento seguro do dispositivo e validado pela checagem de saúde; isso permite trocar o hostname sem recompilar o APK.

## Requisitos antes de publicar

1. VM Linux pequena com Docker Engine e plugin Compose; definir o provedor, região, responsável e orçamento.
2. Domínio ou subdomínio exclusivo para a demo, com DNS apontando para a VM e portas 80/443 liberadas. SSH deve ficar restrito ao endereço administrativo.
3. Segredos novos para o banco e `AUTH_RATE_LIMIT_SECRET`, configurados no host e nunca no Git, APK, issue ou chat.
4. Acesso de terminal à VM para build, migração e carga fictícia.
5. Contas de demonstração e perfil WMS explicitamente provisionados. O fixture atual não cria usuário nem perfil; `auth:bootstrap` cria apenas o perfil `usuarios.gerenciar`, sem comandos WMS. Portanto, a tela móvel ainda não pode ser usada operacionalmente com o administrador inicial até conceder um perfil operacional aprovado.
6. APK release com bundle JavaScript incluído. No primeiro acesso, configurar o endereço HTTPS da API em **Configurar servidor da API**; a URL é persistida no dispositivo, então uma troca de túnel não exige novo build.

## Sequência de implantação proposta

No servidor, copiar `apps/api/demo.env.example` para `.env.demo`, preencher domínio e segredos e manter o arquivo fora do Git com acesso restrito. O host precisa resolver o registro DNS antes de iniciar o Caddy.

```sh
docker compose --env-file .env.demo -f compose.demo.yaml build api
docker compose --env-file .env.demo -f compose.demo.yaml up -d db
docker compose --env-file .env.demo -f compose.demo.yaml run --rm api npm run db:migrate:latest
docker compose --env-file .env.demo -f compose.demo.yaml run --rm \
  -e DEMO_SEED_CONFIRMATION=LOAD_FICTITIOUS_DATA_INTO_ESTOQUE_MAIS_DEMO \
  api npm run db:seed:demo -- --apply-fictitious-demo-fixture --allow-remote-demo-target
docker compose --env-file .env.demo -f compose.demo.yaml up -d api caddy
```

Após provisionar uma conta e perfil operacional de demonstração, validar `https://<dominio>/health/ready`, autenticação, agenda, recebimento, contagem, segregação, tratativa, decisão, escopo por depositante e rejeição de comandos sem permissão. O banco não deve ser acessível publicamente.

## Limites e estado

- Docker/Compose não está instalado neste checkout local; as definições ainda não foram exercitadas com `docker compose config`, build de imagem ou execução de container.
- A VM, DNS, firewall, gestão/rotação de segredos, monitoramento e recuperação do volume MySQL ainda precisam ser preparados.
- APK release gerado em `C:\t\m\android\app\build\outputs\apk\release\app-release.apk` (53.905.715 bytes; SHA-256 `A1F52F2351D182500BF83ACBE0C3576874C61511A81189077CC04B1E6A2B49EF`). O APK contém `assets/index.android.bundle`, a tela **Configurar servidor da API** e as arquiteturas `arm64-v8a` e `x86_64`. A assinatura usa a chave de debug do projeto e serve somente para demonstração/teste.
- A configuração do endereço dentro do app foi implementada no código-fonte, mas a instalação e o uso em dispositivo Android ainda precisam ser verificados.
- Não usar dados pessoais, contas de cliente ou dados reais de operação nesta demonstração.
- Esta publicação é um ambiente temporário de demonstração. Não equivale a aprovação de produção, piloto operacional, backup testado ou disponibilidade garantida.
