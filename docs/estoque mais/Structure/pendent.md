# Pendent - Estoque Mais

## Escopo

Registro vivo das decisões e evidências ainda necessárias para a etapa de descoberta e validação. As definições aprovadas permanecem em [[Decisões vigentes]] e [[Modelo lógico e conceitual]].

## Regras operacionais

- [ ] Validar a proposta de registro de representantes autorizados: depositante/organização, escopo, vigência, evidência, conferente e histórico de substituição, conforme [[Plano de execução do piloto - recebimento e saldo]].
- [ ] Definir para cada tipo de pedido/fluxo como revisar operações em andamento ao desativar vínculo cliente-depositante; proposta inicial: bloquear novas operações, encaminhar pendências à revisão supervisionada e preservar histórico.
- [x] Aprovar para o MVP inicial o [[Catálogo de motivos e evidências do piloto]] e a regra de não aplicar tolerância automática no primeiro fluxo (2026-12-02).
- [ ] Implementar o catálogo aprovado, evidências exigidas e bloqueios de validação; tolerâncias futuras só entram com regra documentada, unidade, cálculo, escopo e autoridade aprovadora.

## Descoberta comercial e piloto

- [x] Aprovar o ensaio inicial com empresa/armazém/depositante, participantes, cadastros, agendamentos, referências de NF, comprovantes e saldo inicial fictícios; cobrir produto sem controle especial, com lote, com lote e validade e serializado (2026-12-02). Isso não aprova piloto operacional nem uso de dados/estoque reais.
- [x] Confirmar para o MVP inicial a [[Matriz de permissões do piloto]], [[Estados e transições do piloto - recebimento]] e [[Catálogo de motivos e evidências do piloto]] (2026-12-02). A aprovação define regras, não comprova implementação.
- [ ] Implementar e cobrir por testes as permissões, transições, motivos, idempotência e bloqueios; configurar endereços fictícios de quarentena/gaiola para o ensaio.
- [ ] Executar o ensaio sintético de recebimento, divergências, putaway, consulta de saldo e prévia de importação; registrar evidências e defeitos conforme [[Plano de execução do piloto - recebimento e saldo]].
- [ ] Validar com gerente de operações e supervisor o fluxo operacional real de recebimento, putaway e consulta de saldo, além de local, participantes e aceite, conforme [[Proposta de recorte do piloto - recebimento e saldo]].
- [ ] Confirmar com a operação parâmetros específicos do piloto real — local, anexos usados, configuração física de quarentena, linha de base, metas, duração, condição de parada e recuperação — preservando as regras já aprovadas para o MVP inicial.
- [ ] Confirmar dor, frequência, custo atual, comprador e alternativas com operadores 3PL do recorte inicial.
- [ ] Definir linha de base e metas numéricas antes do piloto; medir adoção, retrabalho, acuracidade, tempo e intenção de continuidade/pagamento.
- [ ] Validar ROI, preço e custo de implantação/suporte. Mercado, adoção e disposição a pagar continuam hipóteses.

## Técnica e preparação do piloto

- [ ] Corrigir localmente a credencial do banco em `apps/api/.env` ou provisionar uma conta de desenvolvimento autorizada. `npm run db:check` retornou `ER_ACCESS_DENIED_ERROR`; nenhuma migração foi executada nessa conexão. Por decisão do usuário, fica adiado e não bloqueia o uso de banco descartável autorizado.
- [x] Aplicar, reverter e reaplicar as cinco migrações em MySQL 8.4.8 descartável; confirmar estado final com `db:check` (2026-12-01). Isso não valida o banco local do projeto.
- [x] Stack atual documentada: API Fastify/TypeScript, Knex/MySQL, autenticação e sessões. O piloto ainda exige autorização WMS por perfil/empresa/armazém/depositante, auditoria e invariantes transacionais.
- [ ] Implementar e validar autorização WMS, concorrência, idempotência, observabilidade e recuperação de falhas nos fluxos operacionais; usar MySQL descartável autorizado.
- [ ] Para ensaio, validar dataset fictício e prévia/dry run sem alterar saldo oficial. Para piloto real, obter amostra anonimizada, leiaute e responsável; reconciliar conforme [[Especificação de importação de saldo inicial]].
- [ ] Para ensaio, registrar aparelhos/versões e testar conectividade disponível. Antes do piloto real, homologar dispositivos/rede e definir backup, restauração, retenção, RPO, RTO e responsáveis.
- [ ] Manter CT-e/FocusNFe fora do primeiro fluxo de recebimento e saldo; detalhar sua integração em etapa própria se priorizada pela operação.

## Fontes e artefatos

- [ ] Recuperar os documentos originais listados em [[Fontes pendentes]] e verificar as referências temporais antes de uso externo.
- [ ] Regenerar os PDFs somente depois de estabilizar requisitos e modelo; revisar o pitch vigente contra as decisões atuais.
