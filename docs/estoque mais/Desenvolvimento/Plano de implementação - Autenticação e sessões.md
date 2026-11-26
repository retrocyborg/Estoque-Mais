---
tipo: plano-de-implementacao
status: em-implementacao
produto: Estoque Mais
cartao: PLAT-03
atualizado_em: 2026-11-26
---

# Plano de implementação — autenticação e sessões (PLAT-03)

## Objetivo

Implementar a decisão aceita de autenticação e ciclo de sessão para o app React Native e API Fastify, mantendo a identidade separada de autorização por perfil e depositante.

**Estado atual:** decisão aceita em 2026-11-26, registrada em [[Decisão proposta - Autenticação e sessões PLAT-03]]. A API tem migração inicial de autenticação, login e ciclo de sessões, gestão de contas e bootstrap administrativo. A integração móvel, autorização das operações WMS e o ambiente TLS real continuam pendentes.

## Entregas e estado

| Frente | Estado | Evidência / próxima etapa |
|---|---|---|
| Decisão PLAT-03 | Aceita | Contas internas, Argon2id, sessão opaca MySQL, expirações, limites e procedimento administrativo. |
| DEV-010A — modelo físico | Implementado localmente | `202611260004_create_authentication.js`; precisa aplicar em base de desenvolvimento confirmada. |
| DEV-011A — autenticação API | Implementada localmente | Login, validação de sessão, logout, troca/redefinição de senha, provisionamento inicial, criação/desativação de conta, revogação, rate limit persistente e eventos. Typecheck passou; integração MySQL ainda não validada. |
| PLAT-02 — OpenAPI | Atualizado localmente | Bearer e rotas de autenticação declaradas; lint pendente por incompatibilidade do Node 18 instalado com Redocly. |
| DEV-011B — autorização WMS | Pendente | Aplicar permissões e escopo por depositante a cada consulta/comando operacional. |
| DEV-012 — app mobile | Pendente | Estados de login/sessão, guardar token no Keychain/Keystore e limpar em logout/401. |
| PLAT-04 — deploy/TLS | Pendente | Definir TLS, proxy confiável, dispositivos e gestão do segredo antes do acesso fora de loopback. |

## Configuração local

Em `apps/api/`, copie `.env.example` para `.env`, configure banco de desenvolvimento autorizado e gere um `AUTH_RATE_LIMIT_SECRET` exclusivo de 32 bytes base64url. Nunca envie senhas ou segredos pelo chat. Após revisão da configuração com `npm run db:check`, aplique migrações usando `npm run db:migrate:latest`. Para o primeiro administrador, rode `npm run auth:bootstrap` em terminal interativo.

## Limites de conclusão

PLAT-03 está decidido. A implementação ainda não está validada em integração de banco, fluxo HTTP de ponta a ponta ou dispositivos. As rotas WMS continuam sem implementação operacional e devem negar acesso até DEV-011B. Não habilitar credenciais na rede até PLAT-04 definir HTTPS.
