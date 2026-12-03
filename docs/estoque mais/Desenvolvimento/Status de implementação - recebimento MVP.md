---
tipo: status-de-implementacao
status: implementacao-parcial; validacao-tecnica-concluida; piloto-operacional-A-validar
produto: Estoque Mais
atualizado_em: 2026-12-03
---

# Status de implementação: recebimento MVP

Este registro separa o que está no código, o que foi observado em banco local e o que ainda depende de validação operacional. Nenhuma demonstração local equivale a homologação de cliente.

## Implementado no checkout

- Autenticação por sessão, bootstrap do primeiro administrador e permissões administrativas.
- Migrações para organização, armazém, catálogo, ledger, autenticação, recebimento, histórico append-only de conferência, solicitação/decisão de excesso com restrição contra autoaprovação e histórico de tratativas de divergência.
- Política de produto persistida: lote obrigatório por padrão; controles explícitos de validade e série; a API valida os campos exigidos ao iniciar e endereçar um recebimento.
- Rotas autenticadas de leitura de depositantes, armazéns, produtos e endereços para seletores do recebimento.
- Criação/listagem de agendamentos com janela/fuso, referências de NF e referência de comprovante.
- Início de recebimento, consulta, conferência, registro de divergências, putaway idempotente e conclusão após endereçar a quantidade recebida.
- Excesso segue segregado; o time autorizado pode registrar solicitação e um supervisor distinto decide entre marcar para entrega futura ou manter segregado, com motivo persistido e sem movimento automático.
- Time de produtos registra contato e espera de retorno; conferente com permissão separada transcreve a decisão do depositante com representante, horário e referência de evidência. A trilha é append-only e a decisão não libera bloqueio nem altera estoque. `usuarios.gerenciar` não concede comandos WMS implicitamente.
- Consulta de saldo mostra quantidade física e condição; não afirma disponibilidade líquida.
- App móvel conectado para agendar e executar recebimentos, guardar rascunhos locais de contagem e solicitar/decidir destinação de excesso conforme capacidade do usuário; painel de saldo segue demonstrativo.
- Seed local protegido para empresa, depositantes, armazém, áreas, endereços, produtos e saldos fictícios de abertura registrados no ledger.

## Evidência em 2026-12-03

- Schema local `teste`: dez migrações aplicadas, zero pendentes e zero entradas sem arquivo, confirmado por `db:check` em MySQL 8.4.8.
- Seed aplicado: 1 empresa, 2 depositantes, 1 armazém, 3 áreas, 4 endereços, 4 produtos e 5 posições de saldo; nova execução não criou nem alterou registros.
- API local respondeu HTTP 200 em `/health/live` e `/health/ready`; o processo foi encerrado após a verificação.
- Validação API: 56 testes aprovados, 0 falhas e dois testes MySQL opt-in ignorados na suíte padrão. A integração WMS com tratativas e papéis separados passou em schema descartável aplicando as dez migrações; typecheck, build e lint OpenAPI passaram.
- OpenAPI atualizado para as rotas implementadas e lint Redocly sem avisos.
- APK debug recompilado após a tela de tratativas: `C:\t\m\android\app\build\outputs\apk\debug\app-debug.apk` (141.953.565 bytes; `com.anonymous.estoquemais`; min SDK 24, target SDK 36; arm64-v8a/x86_64). Nenhum dispositivo ADB conectado; instalação, validação visual e fluxo offline continuam sem validação no aparelho.

## Pendências funcionais

- Criar contas e perfis operacionais fictícios além do administrador inicial; configurar permissões por time, armazém e depositante.
- Implementar cadastro autenticado de depositantes, armazéns, áreas, endereços e produtos; hoje os dados entram pelo seed local ou pela PWA local.
- A retirada física e a baixa do excesso marcado dependem do fluxo de expedição, ainda não implementado.
- Ações formais autorizadas para aprovar/liberar bloqueio após a decisão do depositante; o MVP atual registra a transcrição e mantém o item segregado.
- Upload privado, validação, retenção e download de NFs/comprovantes; hoje só há referências e metadados.
- Workflow de compensação da falta permanece pendente até decisão; não há baixa automática.
- Consulta de disponibilidade líquida ainda não integra reservas e bloqueios quantitativos.
- Importação de saldo inicial precisa de staging/dry run, aprovação de arquivo, importação idempotente e reconciliação; o seed atende apenas demonstração sintética.

- Fluxo visual ponta a ponta no Android, persistência após encerramento do app, múltiplos rascunhos e retorno à tarefa após reconexão; a validação automatizada não comprova esses cenários no aparelho.
- Aceite do piloto com armazém e participantes permanece `A validar`.

## Limites e segurança

- O seed só aceita `NODE_ENV=development`, conexão MySQL em loopback, schema cujo nome indique dev/demo/teste e confirmação explícita. Não executar em produção ou banco de cliente.
- Contas e senhas não fazem parte do fixture. Use `npm run auth:bootstrap` em terminal interativo após carregar a empresa; a senha não é exibida e deve ser trocada no primeiro acesso.
- A demonstração offline usa dados fictícios. No fluxo conectado, somente a contagem de item já carregado pode virar rascunho local não enviado em AsyncStorage, reenviado manualmente com a mesma chave idempotente. Putaway e conclusão só ocorrem após confirmação online. Criptografia própria dos rascunhos e uso com dados reais permanecem pendentes de avaliação.
- Permissões novas ainda precisam ser concedidas aos perfis fictícios de time de produtos e conferente antes de usar a tela; anexos continuam sendo referências textuais, sem upload/armazenamento privado.
- A configuração de publicação preparada usa Docker Compose/Caddy, API em container e MySQL privado; Docker não está disponível para build/verificação local. Provedor, domínio, perfis operacionais, segredos e teste externo ainda estão pendentes.
- A demonstração pela internet requer hospedagem, HTTPS, topologia, segredos e controles operacionais ainda não aprovados.
