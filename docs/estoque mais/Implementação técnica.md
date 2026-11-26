---
tipo: implementacao-tecnica
status: esboco-tecnico
produto: Estoque Mais
---

# Implementação técnica

## Objetivo

Esta nota registra a stack tecnológica atualmente escolhida e as decisões técnicas necessárias para transformar o [[Estoque Mais - visão geral]] em um WMS mobile para pequenos e médios operadores logísticos. As decisões abaixo são uma base de implementação, não uma comprovação de arquitetura pronta. As definições canônicas de produto e implantação estão em [[Decisões vigentes]].

## Estado verificado do repositório

O código em `app_src/assets/index.html` continua sendo um protótipo monolítico HTML/CSS/JavaScript, servido pelo navegador e empacotado em uma casca Android. A seleção de perfil é simulada; não há autenticação ou autorização no servidor. O estado de demonstração fica no `localStorage` do navegador. `apps/api/` contém a fundação Fastify em TypeScript com `GET /health/live`, além de configuração inicial Knex/mysql2 e runner de migrações. Não há schema de domínio, conexão MySQL verificada, autenticação ou regras WMS persistidas; nenhum endpoint usa o banco. O aplicativo React Native ainda não existe neste repositório. A fatia DEV-005 está parcial e seu estado/evidências estão em [[Desenvolvimento/Plano de ação - Persistência Knex e MySQL]].

`bd_01.sql` contém somente um schema legado com a tabela `produtos`; não representa o modelo lógico aprovado nem fornece trilha de movimentos, reservas, escopo por depositante, concorrência ou idempotência. Os dados e ações apresentados pela interface são demonstrações, não evidência de implementação dos requisitos. O protótipo não deve receber dados reais ou ser usado para operar estoque.

Esta distinção é obrigatória nos documentos e na interface: **decidido** descreve o alvo aprovado; **implementado** exige código correspondente; **verificado** exige evidência de validação; itens propostos e ainda sem evidência permanecem pendentes ou `A validar`.

## Decisões vigentes

- **Produto:** WMS mobile-first; React Native integra o núcleo da execução.
- **Implantação inicial:** ambiente do cliente, de forma reproduzível.
- **Piloto sem compra inicial:** usar dispositivos, servidor/rede e armazenamento de backup que já existam e sejam autorizados; limitar a homologação aos aparelhos usados no piloto.
- **Conectividade:** operações que alteram estoque exigem conexão. Ações não enviadas ficam como rascunho; não usar saldo em cache nem confirmar offline. Reenvio usa idempotência.
- **Backup:** cópia automática diária em armazenamento separado já disponível; ensaio de restauração antes e durante a operação. Retenção, RPO/RTO e responsáveis serão definidos para cada ambiente.
- **Depositante no MVP:** entidade de domínio com separação mínima de dados, permissões e saldos; recursos avançados permanecem posteriores.
- **Integração fiscal:** FocusNFe selecionada para prova técnica, ainda não implementada ou homologada.
- **Migração:** somente cadastros necessários e saldo inicial; sem histórico de movimentos no MVP.

## Stack definida

- **Front-end mobile:** React Native.
- **API e regras de negócio:** Fastify executado em Node.js, com TypeScript.
- **Acesso a dados e migrações:** Knex com `mysql2`.
- **Banco de dados:** MySQL com tabelas InnoDB.

A stack atende à decisão de que o mobile faz parte do núcleo do WMS, e não é apenas uma interface complementar. Os fluxos de recebimento, armazenagem, movimentação, inventário, picking e expedição devem ser executáveis no local da operação, conforme o escopo funcional de [[Requisitos]].

## Diretrizes arquiteturais

- O back-end Fastify deve concentrar regras de negócio, validações, permissões e auditoria.
- O aplicativo React Native consome a API REST por HTTPS; não acessa o banco diretamente.
- Somente a API acessa o MySQL; Knex/mysql2 executa consultas e migrações.
- O MySQL deve manter a consistência transacional dos saldos e das movimentações.
- O React Native deve oferecer fluxos guiados, leitura de códigos, feedback de validação e tratamento explícito de falhas de conectividade.
- O modelo deve suportar separação mínima entre clientes, armazéns e depositantes desde o MVP, conforme [[Decisões vigentes]].
- A arquitetura deve permitir importação controlada de dados e evolução para integrações, sem transformar cada implantação em uma customização isolada.

Essas diretrizes respondem aos principais riscos técnicos registrados em [[Pontos Atacados e Respostas]], especialmente confiabilidade do saldo, operação mobile, migração, segurança e evolução do produto.

## Integração fiscal: FocusNFe

O primeiro escopo aprovado é a **consulta de CT-e emitido** pela FocusNFe, usando a referência do documento. Emissão, cancelamento e consulta de CT-e recebido ficam fora deste escopo. A consulta de CT-e emitido retorna status como `processando_autorizacao`, `autorizado`, `cancelado` e `erro_autorizacao`, conforme a documentação da [operação de consulta da FocusNFe](https://doc.focusnfe.com.br/reference/consultar_cte_cte_os).

O domínio deve mapear os status do provedor para estados fiscais internos, preservando o valor original e `status_sefaz`/`mensagem_sefaz` quando disponíveis. Erro de autenticação, conectividade, timeout ou recurso não encontrado é falha da consulta/integração, e não deve ser registrado como rejeição ou cancelamento fiscal do CT-e. Registrar identificador interno, referência, status retornado, tentativas e dados de reconciliação. Credenciais permanecem protegidas no back-end. Falhas são rastreáveis e reprocessáveis sem criar movimentos duplicados. Estado fiscal não se confunde com aval operacional ou baixa física e não bloqueia expedição por padrão; eventual gate será definido por fluxo. Integração ainda não implementada ou homologada.

## Decisões ainda pendentes

### Back-end

- autenticação, ciclo de sessão, revogação, recuperação e armazenamento seguro no aplicativo;
- detalhes finais do contrato REST/OpenAPI, validação e tratamento uniforme de erros;
- estratégia de filas e processamento assíncrono, caso os fluxos exijam.

Fastify, REST, TypeScript, Knex/mysql2 e migrações Knex estão definidos para orientar o protótipo inicial. A fundação Fastify e a configuração inicial do cliente/migrações estão implementadas parcialmente; contrato OpenAPI, conexão e schema físico MySQL, autenticação, autorização e regras WMS seguem em refinamento e não indicam implementação operacional concluída.

### Aplicativo mobile

- estratégia de navegação e gerenciamento de estado;
- biblioteca de leitura de código de barras;
- armazenamento local de rascunhos não confirmados e política de expiração/limpeza;
- matriz exata de dispositivos e versões homologados no piloto.

Operações de estoque não serão gravadas offline; saldo em cache não pode autorizar reserva ou movimentação.

### Dados e operação

- modelo de entidades e eventos de estoque;
- idempotência, concorrência e prevenção de movimentações duplicadas;
- isolamento entre clientes e depositantes;
- política de auditoria e retenção;
- backup, restauração e recuperação de desastre.

### Infraestrutura

- automatizar instalação/atualização local e documentar pré-requisitos do ambiente existente;
- medir CPU, memória, armazenamento e rede com carga representativa antes de recomendar dimensionamento;
- definir local de backup separado, retenção, RPO, RTO, responsável e rotina de restauração;
- definir autenticação, autorização, gestão de sessões, observabilidade, logs, métricas e alertas;
- estabelecer suporte e atualização do aplicativo sem exigir compra de hardware no piloto.

## Arquitetura mínima a validar

1. O React Native prepara e envia a operação ao serviço Fastify em Node.js; até a confirmação do servidor, ela não é considerada concluída.
2. O back-end autentica o operador e valida a transação.
3. O MySQL grava a movimentação de forma transacional e auditável.
4. O back-end recalcula ou consulta o saldo conforme regras de domínio.
5. O aplicativo recebe confirmação ou erro acionável.
6. Exceções ficam disponíveis para reconciliação e análise operacional.

Esse fluxo é uma hipótese de arquitetura conceitual. Deve ser validado com testes de concorrência, falhas de rede, duplicidade de requisições, saldo negativo, inventário e restauração.

## Critérios técnicos iniciais

- nenhuma movimentação confirmada sem identificação do operador, horário, origem, destino, produto e quantidade;
- operações repetidas não devem duplicar movimentações;
- alterações críticas devem ser auditáveis;
- dados de um cliente não devem ser expostos a outro;
- erros de conectividade devem ser compreensíveis e recuperáveis;
- migrações devem permitir validação, reconciliação e rollback, conforme [[Requisitos]];
- o desempenho deve ser medido em dispositivos e redes representativos do galpão.

## Limites atuais

A escolha de React Native, Fastify, Node.js, TypeScript, Knex e MySQL não define, sozinha, segurança, escalabilidade, disponibilidade ou custo de implantação. O MVP não suporta gravação de operações de estoque offline; conectividade degradada conserva apenas rascunhos não confirmados. Capacidade e desempenho dependem de medição no ambiente e nos dispositivos do piloto. A proposta de valor continua sendo uma hipótese a validar em operação real, conforme [[Proposta de valor]].

## Próximas validações

1. Fechar as decisões técnicas pendentes de API, persistência, autenticação e migrações, mantendo a arquitetura aprovada React Native + Node.js + MySQL.
2. Derivar esquema físico e migrações do modelo lógico aprovado, começando por empresa, usuário/perfil/permissão, depositante, cliente, armazém/endereço, produto/lote/série, posição/saldo, reserva, bloqueio, movimento e auditoria. Revisar chaves, índices, tipos e estratégia concorrente antes de tratar o esquema como definitivo.
3. Implementar autenticação e autorização no servidor com negação por padrão e escopo por depositante; remover a seleção livre de perfil como mecanismo de acesso.
4. Implementar transação de movimento e projeção de saldo, saldo não negativo, disponibilidade calculada e idempotência. Verificar concorrência e reenvio antes de habilitar qualquer operação real.
5. Entregar fatias verticais, nesta ordem: recebimento com divergência; putaway/movimentação; reserva e picking; conferência, aval autorizado e evidenciado; expedição integral com baixa única; inventário/recontagem/ajuste; bloqueios, devoluções e relatórios.
6. Implementar instalação local, cópia diária em armazenamento separado, ensaio de restauração e importação controlada de cadastros/saldo de abertura antes de qualquer piloto com saldo real.
7. Fazer a prova técnica de consulta de CT-e emitido somente conforme o escopo aprovado, separada do aval operacional e da baixa física.

Cada fatia deve ligar requisito, regra, autorização, evento de auditoria, cenário de validação e evidência. Até essa evidência existir, o requisito permanece não verificado; builds e telas de demonstração não provam conformidade.
