---
tipo: implementacao-tecnica
status: mvp-tecnico-parcial; piloto-A-validar
produto: Estoque Mais
atualizado_em: 2026-12-03
---

# Implementação técnica

## Estado observado

| Frente | Implementado | Limite atual |
|---|---|---|
| PWA demonstrativa | HTML/CSS/JavaScript; formulários locais para cadastros; `localStorage`; service worker | Dados e perfis são locais/fictícios; não autentica, não compartilha com API e não registra operações WMS |
| API | Fastify/TypeScript, autenticação/sessões, administração inicial de contas, Knex/mysql2, migrações, autorização WMS por permissão e depositante, recebimento, saldo físico e decisão auditada de destinação de excesso | Cadastro geral, tratativas de avaria/produto, anexos, reservas e importação controlada de saldo ainda incompletos |
| App móvel | Expo Router/React Native/TypeScript; login e token em SecureStore, rascunhos de conferência em AsyncStorage, restauração/logout, demonstração offline e envio manual idempotente | Conteúdo dos rascunhos sem criptografia própria; validar proteção em repouso, UX e recuperação Android antes de dados reais |
| Persistência | Dez migrações no código e aplicadas ao schema `teste` em MySQL 8.4.8; inclui histórico append-only de conferência, excesso e tratativas | Backup/restauração e recuperação parcial ainda pendentes |

## Validação em 2026-12-03

- API: 56 testes aprovados, zero falhas e dois testes MySQL opt-in ignorados; a integração WMS passou separadamente em schema descartável.
- API: typecheck, build e integridade de nove migrações passaram; lint OpenAPI sem avisos.
- API em execução local: `/health/live` e `/health/ready` responderam HTTP 200; processo encerrado após verificação.
- MySQL `teste`: nove migrações aplicadas, nenhuma pendente ou sem arquivo; seed gerou 1 empresa, 2 depositantes, 1 armazém, 3 áreas, 4 endereços, 4 produtos e 5 saldos fictícios. Reexecução não alterou registros.
- OpenAPI: contrato atualizado às rotas implementadas; lint passou sem avisos.
- Mobile: lint/typecheck e build debug passaram; o APK fat foi criado em `C:\t\m\android\app\build\outputs\apk\debug\app-debug.apk` para arm64-v8a/x86_64. Nenhum dispositivo conectado para instalação/execução; três advisories moderados transitivos do Expo permanecem.

## API implementada

- Saúde: `GET /health/live` e `GET /health/ready`.
- Autenticação: login, sessão, logout, troca obrigatória de senha e administração básica de usuários.
- Catálogo para recebimento: leitura de depositantes, armazéns, produtos e endereços no escopo autorizado.
- Agendamento: janela/fuso, referências de NF e referência de comprovante.
- Recebimento: iniciar, consultar, conferir contagem, registrar motivos de divergência, putaway idempotente, solicitar decisão de excesso, marcar para entrega futura ou manter segregado e concluir após endereçar toda quantidade física.
- Estoque: consulta de saldo físico por produto/endereço/condição; não calcula disponibilidade líquida após reservas.
- Produto: lote obrigatório por padrão; validade e série configuradas na política do produto e verificadas no fluxo.

O usuário autenticado fornece empresa/ator; consultas e comandos aplicam permissão e escopo por depositante no servidor. Administrador com `usuarios.gerenciar` tem escopo amplo dentro da empresa. A matriz completa de papéis do piloto ainda não está aplicada.

## App móvel e modo offline

O app usa `EXPO_PUBLIC_API_BASE_URL`, `expo-secure-store` para sessão, AsyncStorage para rascunhos, e a API para login e recebimento. No modo local de demonstração, abre painel com identidade, métricas e itens fictícios. No fluxo conectado, uma contagem de item já carregado pode ser preservada localmente quando há timeout/falha de rede, marcada como não enviada e reenviada manualmente com a mesma chave idempotente. A API registra histórico append-only e rejeita reutilização da chave com payload diferente. Isso não confirma estoque: putaway e conclusão continuam online-only. Os rascunhos não têm criptografia própria. O painel não consulta saldos reais mesmo com sessão conectada.

Para demo em Android na mesma LAN, a API deve ouvir na interface de rede, o firewall deve liberar a porta local e o app deve usar o IP do computador. Acesso externo requer domínio, HTTPS, proxy, gestão de segredos e topologia ainda não aprovados.

## Pendências técnicas e operacionais

- Rotas/telas autenticadas de cadastro WMS e atribuição de papéis granulares.
- Expedição/baixa física do excesso marcado para entrega permanece fora do fluxo implementado.
- Tratativa de avaria, suspeita e produto divergente com decisão do depositante, evidência e histórico.
- Upload privado de NFs e comprovantes com validação, acesso, retenção e download.
- Importação de saldo inicial com staging/dry run, aprovação do arquivo, idempotência e reconciliação.
- Disponibilidade líquida integrada a reservas e bloqueios quantitativos.
- Validar no Android persistência de rascunho após fechamento do app, múltiplos rascunhos, reconexão, timeout após commit no servidor, expiração/limpeza e UX sem duplicação; nenhuma movimentação pode ocorrer sem confirmação online.
- Atualização do OpenAPI e validação visual Android/piloto.
- TLS/topologia de implantação, backup/restauração, recuperação de falha de migração, dispositivos, métricas e aceite operacional.
- Integração fiscal FocusNFe/CT-e e validação comercial permanecem fora da fatia implementada.

## Fontes de produto

As regras e decisões aprovadas continuam em [[Decisões vigentes]], [[Requisitos]], [[Modelo lógico e conceitual]], [[Desenvolvimento/Matriz de permissões do piloto]] e [[Desenvolvimento/Plano de execução do piloto - recebimento e saldo]]. Esta nota descreve o checkout; não aprova mudanças de domínio nem declara aceite de campo.
