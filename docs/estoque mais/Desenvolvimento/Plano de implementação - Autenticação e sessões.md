---
tipo: plano-de-implementacao
status: em-implementacao
produto: Estoque Mais
cartao: PLAT-03
atualizado_em: 2026-12-01
---

# Plano de implementação — autenticação e sessões (PLAT-03)

## Objetivo

Implementar a decisão aceita de autenticação e ciclo de sessão para o app React Native e API Fastify, mantendo a identidade separada de autorização por perfil e depositante.

**Estado atual em 2026-12-01:** decisão aceita em 2026-11-26, registrada em [[Decisão proposta - Autenticação e sessões PLAT-03]]. A API contém localmente login, ciclo de sessões, gestão de contas e bootstrap administrativo. O app Expo já chama login/sessão/logout e usa `expo-secure-store` para o token. Essa integração ainda não foi validada ponta a ponta com MySQL nem em dispositivo usando uma base real de desenvolvimento.

## Entregas e estado

| Frente | Estado | Evidência / próxima etapa |
|---|---|---|
| Decisão PLAT-03 | Aceita | Contas internas, Argon2id, sessão opaca MySQL, expirações, limites e procedimento administrativo. |
| DEV-010A — modelo físico | Implementado localmente | `202611260004_create_authentication.js`; precisa aplicar em base de desenvolvimento confirmada. |
| DEV-011A — autenticação API | Implementada localmente | Login, validação de sessão, logout, troca/redefinição de senha, provisionamento inicial, criação/desativação de conta, revogação, rate limit persistente e eventos. Typecheck passou; integração MySQL ainda não validada. |
| PLAT-02 — OpenAPI | Atualizado localmente | Bearer e rotas de autenticação declaradas. Rotas WMS no documento continuam contrato planejado; o lint estrutural não valida implementação nem aceite do contrato. |
| DEV-011B — autorização WMS | Pendente | Aplicar permissões e escopo por depositante a cada consulta/comando operacional. |
| DEV-012 — app mobile | Implementado localmente, integração a validar | Login, consulta/restauração da sessão, logout, armazenamento protegido via `expo-secure-store` e remoção local em 401 estão no app. Falta validar o fluxo com API/MySQL e completar os fluxos operacionais. |
| PLAT-04 — deploy/TLS | Pendente | Definir TLS, proxy confiável, dispositivos e gestão do segredo antes do acesso fora de loopback. |

## Configuração local

Em `apps/api/`, copie `.env.example` para `.env`, configure banco de desenvolvimento autorizado e gere um `AUTH_RATE_LIMIT_SECRET` exclusivo de 32 bytes base64url. Nunca envie senhas ou segredos pelo chat. Após revisão da configuração com `npm run db:check`, aplique migrações usando `npm run db:migrate:latest`. Para o primeiro administrador, rode `npm run auth:bootstrap` em terminal interativo.

## Limites de conclusão

PLAT-03 está decidido e há implementação local de autenticação na API e no app. Ainda não está validada em integração de banco, fluxo HTTP ponta a ponta ou ambiente de piloto. As rotas WMS continuam sem implementação operacional; DEV-011B deve proteger cada operação antes de habilitá-la. Não habilitar credenciais fora do loopback até PLAT-04 definir HTTPS e topologia.
