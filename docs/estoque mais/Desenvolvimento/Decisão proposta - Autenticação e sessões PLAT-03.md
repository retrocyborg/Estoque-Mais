---
tipo: decisao-tecnica
status: aprovada
produto: Estoque Mais
cartao: PLAT-03
atualizado_em: 2026-11-26
---

# Decisão — autenticação e sessões (PLAT-03)

## Estado

Aceite pelo usuário em 2026-11-26. Esta decisão cobre autenticação interna sem IdP corporativo confirmado. A implementação está em andamento; PLAT-04 (topologia/TLS), provisionamento operacional e revisão do responsável pelo piloto continuam necessários antes de habilitar login fora do loopback.

## Decisão

Adotar contas internas geridas pela API Fastify, com login por CNPJ da empresa, e-mail e senha, e sessão opaca revogável armazenada no MySQL. Não implementar OIDC em paralelo. Se o cliente confirmar um IdP corporativo disponível e operacional durante todo o turno, reavaliar a escolha antes do piloto.

| Tema | Regra aceita |
|---|---|
| Público | Funcionários internos da empresa operadora; sem portal externo. |
| Identificador | CNPJ normalizado (14 dígitos) + e-mail normalizado. |
| Senha | 15–128 caracteres Unicode normalizados em NFC; sem regras artificiais de composição ou rotação periódica; bloquear senhas comuns e dados do usuário. |
| Hash | Argon2id, salt aleatório de 16 bytes; parâmetros iniciais `m=19456 KiB, t=2, p=1`; Node >=24.7. |
| Sessão | Token opaco aleatório de 32 bytes; guardar somente SHA-256 no MySQL. Sem JWT nem refresh token. |
| Validade | 30 minutos sem atividade ou 12 horas absolutas; validar sessão e estado do usuário no banco em toda rota protegida. |
| Simultaneidade | Até três sessões ativas; nova sessão revoga a mais antiga e audita. |
| Revogação | Logout atual; administrador pode revogar sessões; desativação do usuário revoga todas na mesma transação. |
| Provisionamento | Sem autocadastro. Primeiro administrador via comando local interativo, senha oculta e troca obrigatória; demais usuários por administrador autenticado. |
| Recuperação | Sem recuperação pública por e-mail; redefinição administrativa auditada e troca no próximo login. |
| Tentativas | Falha genérica; limitação persistente por IP e login, espera progressiva até 30 segundos; nunca armazenar senha/token. |
| MFA | Fora do primeiro corte; reavaliar antes do piloto produtivo. |
| Transporte | HTTPS fora do loopback de desenvolvimento. PLAT-04 define certificado/proxy e acesso dos dispositivos. |
| Mobile | Token apenas em Keychain/Keystore por biblioteca mantida; nunca persistir senha em armazenamento comum. |
| Autorização | Identidade não concede acesso operacional. Permissões e escopo ativo por depositante são consultados no servidor em cada operação. |

## Implementação e pendências

A migração DEV-010A cria usuários, perfis, permissões, vínculos, sessões, limitadores e eventos de autenticação. A API implementa login, sessão, logout, troca/redefinição de senha, criação/desativação de usuários e revogação administrativa. O bootstrap é de uso único enquanto não houver perfil com `usuarios.gerenciar` na empresa.

Ainda pendentes: autorização WMS por permissão/depositante (DEV-011B), integração de token no Keychain/Keystore (DEV-012), TLS/topologia (PLAT-04), aferição de parâmetros e rate limit no hardware-alvo, revisão de MFA antes do piloto e validação operacional do provisionamento.

## Referências

- [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html)
- [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [OWASP Mobile](https://cheatsheetseries.owasp.org/cheatsheets/Mobile_Application_Security_Cheat_Sheet.html)
- [Node Crypto API](https://nodejs.org/api/crypto.html#cryptoarg2algorithm-parameters-callback)
- [RFC 8252](https://www.rfc-editor.org/rfc/rfc8252.html)
