---
tipo: plano-de-acao
status: em-execucao
produto: Estoque Mais
escopo: API e aplicativo móvel
atualizado_em: 2026-11-26
---

# Plano de ação — API e aplicativo móvel

## Objetivo

Organizar o trabalho em capacidades pequenas que atravessem contrato, API, persistência, aplicativo React Native e validação. A API Fastify é a única camada autorizada a acessar o MySQL; o aplicativo consome a API e não se conecta diretamente ao banco.

Este documento coordena os planos PLAT-02, PLAT-03, DEV-003, DEV-004, DEV-005, DEV-007 e DEV-010/011 existentes. Não substitui as fontes canônicas de produto e domínio, nem aprova propostas ainda marcadas `A validar`.

## Estado de partida

- **API:** fundação Fastify/TypeScript implementada parcialmente. `GET /health/live`, tratamento comum de erros, configuração Knex/mysql2, infraestrutura de migrações e validadores puros de disponibilidade/alocação existem. Nenhuma rota WMS está implementada.
- **Contrato:** OpenAPI 3.1 v0.2.0 descreve saldo, confirmação de recebimento e criação de reserva, mas continua em consolidação; regras de domínio, autenticação e alguns detalhes de paginação/idempotência seguem `A validar`.
- **Persistência:** existe uma migração inicial de empresa e verificações de build. Não há evidência de aplicação/reversão em uma instância MySQL de desenvolvimento autorizada.
- **Aplicativo móvel:** React Native ainda não foi iniciado; não existe cliente mobile integrado à API.
- **Autenticação:** mecanismo, topologia do piloto e política de sessão não foram aprovados. O plano PLAT-03 mantém a seleção em aberto.
- **Verificação da API:** a validação local cobre testes, typecheck, build e lint OpenAPI; não comprova operações WMS, MySQL, autenticação, concorrência ou integração mobile.

## Princípios de execução

1. Entregar uma fatia ponta a ponta por vez, com contrato, comportamento de servidor, persistência necessária, interface e evidência proporcional.
2. Não inventar transições, permissões, alocações ou regras de estoque ausentes nas fontes canônicas; registrar lacunas como `A validar`.
3. Toda operação de estoque deve ser confirmada pelo servidor. O aplicativo apresenta o resultado confirmado e distingue falha de rede de confirmação concluída.
4. Preservar idempotência nos comandos e reduzir disponibilidade com reserva; somente a expedição concluída reduz estoque físico, conforme as regras vigentes.
5. Manter segurança no servidor: autenticação identifica o usuário; autorização valida perfil, permissão e escopo em cada operação.
6. Registrar separadamente `proposto`, `aprovado`, `implementado`, `verificado` e `A validar`.

## Sequência de trabalho

| Ordem | Etapa | Entregas | Critério de saída | Dependências/estado |
|---|---|---|---|---|
| 0 | Confirmar recorte e decisões bloqueadoras | Prioridade do primeiro fluxo; ambiente e dispositivos do piloto; responsáveis por decisões de operação; lista das dúvidas de domínio do fluxo | Fluxo escolhido e dúvidas rastreadas às fontes, com decisões aprovadas ou `A validar` | **Proposto.** Consulta de saldo é candidata inicial; recebimento pode ser priorizado se o piloto exigir execução de tarefa. Escolha ainda precisa de aceite de produto/operação. |
| 1 | Preparar fatia técnica executável | Esqueleto React Native/TypeScript; navegação mínima; configuração por ambiente da URL da API; chamada e apresentação de `GET /health/live`; instruções para executar em Android de desenvolvimento | App inicia em dispositivo/emulador autorizado, chama a API configurada e mostra estados de sucesso, indisponibilidade e timeout sem credenciais ou dados WMS | API health existente. Validação inicial não exige banco nem determina o produto de autenticação. Marco de integração, não operação de estoque. |
| 2 | Fechar contrato do primeiro fluxo | Revisão PLAT-02; schemas e erros; filtros/campos; paginação quando aplicável; representação de quantidade/unidade; escopo de autorização; exemplos OpenAPI | Contrato do fluxo consistente com Decisões vigentes, Requisitos e Modelo lógico; lint aprovado; lacunas explicitamente registradas | PLAT-02 está parcial. Não estabilizar campos de domínio pendentes por conveniência de implementação. |
| 3 | Decidir identidade, sessão e ambiente | Topologia de API e HTTPS do piloto; decisão PLAT-03; ciclo de sessão e revogação; armazenamento protegido no app; matriz de permissões/escopo | ADR aprovado, alinhado ao ambiente real; contrato define requisitos por rota; regras de autorização negam por padrão | PLAT-03 depende de PLAT-04, DEV-010A e decisão sobre ambiente/provedor. Propostas no plano de autenticação ainda não são aprovadas. |
| 4 | Completar persistência mínima para o fluxo | Instância MySQL autorizada; schema necessário; migrações versionadas; aplicação, repetição, rollback e recuperação observados em banco descartável | DEV-005 e tabelas necessárias têm evidência de ida/volta no MySQL compatível; sem dados ou credenciais de produção | DEV-005 está parcial. O escopo de schema depende do fluxo e do modelo lógico. |
| 5 | Implementar a primeira fatia operacional | Rota Fastify; serviço/domínio; transação e consultas; autorização e auditoria pertinentes; tela mobile; estados de carregamento, vazio, erro e sucesso | Cenário ponta a ponta passa em ambiente de teste: usuário autorizado obtém resultado coerente; usuário fora do escopo é negado; falhas não aparecem como sucesso | Fluxo permanece `A validar` até etapa 0. Consulta de saldo recomendada provisoriamente por menor impacto transacional; validar com produto/operação. |
| 6 | Expandir operações em fatias independentes | Recebimento, reserva e demais operações priorizadas, cada uma com contrato, domínio, persistência, tela e testes próprios | Cada operação tem critérios de aceite, idempotência e limites de concorrência demonstrados antes de liberar a seguinte | Não presumir que o rascunho OpenAPI implique comportamento aprovado. Reserva não reduz saldo físico; expedição concluída é que o reduz. |
| 7 | Validar dispositivos e condições do piloto | Testes em dispositivos Android do piloto, câmera/leitor, conectividade, retomada de tarefa e feedback de operador | Dispositivos e fluxos priorizados aceitos com evidência registrada; estratégia offline permanece explicitamente definida ou limitada | PLAT-01 ainda precisa validar modelos de dispositivo/leitores; offline completo não está confirmado. |
| 8 | Preparar implantação controlada | Execução da API, proxy/TLS, atualização, backup/restauração, logs e monitoramento; configuração mobile de produção/piloto | Procedimentos exercitados em ambiente autorizado, acesso protegido, restauração demonstrada e responsáveis definidos | PLAT-04; fora da fatia inicial de health check e bloqueador de uso operacional seguro. |

## Recomendação para o primeiro fluxo

**Recorte de execução desta rodada:** preparar o cliente mobile e exercitar apenas o health check; usar consulta de saldo como primeira fatia de leitura candidata para o refinamento do contrato. Isso é priorização de engenharia para avançar PLAT-02/DEV-004, não aprovação do fluxo prioritário do piloto.

**Recomendação provisória:** começar a primeira fatia WMS pela consulta de saldo, pois percorre autenticação, escopo por usuário/depositante, consulta persistente, contrato e apresentação mobile sem confirmar uma mutação de estoque. Antes de implementar a operação, validar filtros, unidade/precisão, ordenação/paginação e visibilidade do saldo nas fontes de produto e com a operação.

Se o objetivo do primeiro piloto for conduzir trabalho físico no recebimento, trocar a prioridade para uma fatia de consulta de tarefa/conferência e confirmação de recebimento. Nesse caso, fechar previamente o estado da conferência, tratamento de divergência, permissão de finalização, transação e chave idempotente. Essa alternativa também é proposta, não decisão aprovada.

## Estratégia de verificação por fatia

- **Domínio:** testes unitários para quantidades, unidades, invariantes e transições decididas.
- **API:** testes HTTP/Fastify para schemas, autenticação, autorização, erros e envelope com `requestId`.
- **Banco:** testes de integração contra MySQL compatível para consultas, migrações, transações, repetição idempotente e concorrência relevante.
- **Aplicativo:** testes de componentes/fluxos para estados de rede, sessão e resposta; exercício em dispositivo real para câmera/leitor e condições de operação.
- **Integração ponta a ponta:** registrar versão, ambiente, dados de teste, comando/procedimento, resultado e limitações. Build e lint, isoladamente, não são aceite operacional.

## Fora da primeira fatia

- Uso para controlar estoque real antes de concluir transações, autorização, persistência e aceite operacional.
- Offline completo, sincronização eventual e resolução de conflito, até decisão própria.
- Integração fiscal FocusNFe e funcionalidades avançadas não necessárias ao primeiro fluxo.
- Escolha de provedor de identidade, mecanismo de sessão, implantação ou dispositivos sem validação do ambiente do piloto.

## Registro de decisões necessárias

| Decisão | Estado | Deve ser resolvida em |
|---|---|---|
| Primeiro fluxo operacional (saldo ou recebimento) | `A validar` | Etapa 0, com produto/operação |
| Topologia, HTTPS, dispositivos compartilhados/individuais e conectividade | `A validar` | PLAT-04 / PLAT-01 |
| Autenticação, sessão, revogação e recuperação | `A validar` | PLAT-03 |
| Modelo e permissões de usuário/sessão | `A validar` | DEV-010A / DEV-011A / DEV-011B |
| Filtros, precisão, paginação e ordenação do saldo | `A validar` | PLAT-02 e fluxo de saldo |
| Finalização de recebimento com divergência | `A validar` | PLAT-02 e fluxo de recebimento |
| Seleção de posições, conflito e retenção da idempotência de reserva | `A validar` | PLAT-02 e fluxo de reserva |
| Estratégia offline e retomada de tarefa | `A validar` | DEV-004 e validação de campo |

## Registro de execução das etapas 0–2 (2026-11-26)

### Etapa 0 — recorte técnico

- Executar primeiro a fatia de conectividade do React Native contra `GET /health/live`.
- Usar consulta de saldo para refinar agora o primeiro contrato WMS, mantendo a prioridade do piloto `A validar`.
- Consulta é leitura; nenhum saldo em cache autoriza operação. Confirmações de estoque continuam online-only conforme [[Decisões vigentes]].
- Ambiente de piloto, dispositivos concretos, topologia HTTPS e atores responsáveis por aceite operacional ainda não foram informados e permanecem `A validar`.

### Etapa 1 — cliente mobile

- Estado: **parcial**. O scaffold Expo/React Native, navegação mínima, tela de conexão, cliente health check e configuração por ambiente existem. A chamada de sucesso e os estados de API indisponível e timeout foram observados no emulador. O build limpo e reproduzível ainda não foi confirmado.
- Qualidade do código (2026-11-26): ESLint direto sobre `src/` e `tsc --noEmit` passaram usando Node.js 26.13.1. O script de build seleciona Node 26+ e npm 10+ explicitamente; essa seleção ainda aguarda validação num build concluído.
- API: `GET http://127.0.0.1:3001/health/live` respondeu `{"status":"ok"}` no host; a suíte da API passou com 50 testes e nenhum erro.
- Conectividade Android: o AVD Medium_Phone_API_37.0 apareceu como emulator-5554. O ping para 10.0.2.2 retornou connect: Network is unreachable. Com adb reverse tcp:3001 tcp:3001, o app configurado com http://127.0.0.1:3001 fez GET /health/live; o Fastify registrou duas respostas 200 com host e remote address 127.0.0.1. A tela mostrou API disponível.
- Build/instalação (2026-11-26): o APK de debug (app-debug.apk, 77 MB) foi compilado na cópia temporária C:\t\mobile com staging CMake em C:\t\mobile\cxx e diretório de codegen do Gesture Handler reduzido para gh. :app:assembleDebug terminou com BUILD SUCCESSFUL; o APK foi instalado com adb install -r no emulator-5554 e abriu a tela do app. Essa solução ainda não foi incorporada ao checkout; o build original continua sujeito ao limite de caminho do Windows. O Expo CLI retornou erro de instalação duplicada porque a instalação automática coincidiu com o adb install manual, mas a instalação manual confirmou Success.
- Diagnóstico adicional do build (2026-11-26): `expo install --check`, ESLint e `tsc --noEmit` passaram; não foi identificada incompatibilidade Expo nem erro TypeScript/lint como causa do bloqueio. CMake 3.22.1 e Ninja 1.10.2 falham ao criar objetos/codegen quando os caminhos Windows ultrapassam o limite efetivo. O caminho original do objeto Gesture Handler mediu 281 caracteres relativos e 353 absolutos. O APK anterior compilou na cópia física curta `C:\t\mobile`, usando staging CMake separado e diretório codegen `gh`; um drive `subst` não ajudou porque o caminho fonte continuou aparecendo como `C:\Prog\...` no erro Ninja.
- Tentativa de build reproduzível (2026-11-26, ainda sem sucesso): o prebuild pelo caminho normal passou, e a cópia física curta `C:\t\em_40380` removeu a falha de caminho do Reanimated. O codegen do Gesture Handler também avançou. O Ninja parou ao criar o diretório de objetos de `react-native-safe-area-context`. No `CMakeCache.txt` dessa tentativa, `CMAKE_OBJECT_PATH_MAX` continuava em 1024 porque o plugin ainda não inseria o argumento 128. No `build.ninja`, o diretório Safe Area mais longo media 263 caracteres nesse build `arm64-v8a`; na cópia anterior que gerou APK `x86_64`, o mesmo diretório media 256. Portanto, o sufixo variável do diretório temporário e a ABI alteram se o caminho passa do limite efetivo. A cópia antiga gerou apenas a ABI `x86_64`; não comprova build para aparelho físico nem para as quatro ABIs.
- Verificação adicional de caminhos (2026-11-26): o registro `LongPathsEnabled` está em 1, mas o manifesto embutido no `ninja.exe` 1.10.2 contém `asInvoker` e não declara `longPathAware`. A [documentação da Microsoft sobre limites de caminho](https://learn.microsoft.com/en-us/windows/win32/fileio/maximum-file-path-limitation) exige tanto a opção do registro quanto a declaração no manifesto para processos Win32 usarem caminhos longos; portanto, o limite de 260 continua aplicável ao Ninja atual. A pasta CMake mais longa medida em 263 falha; a de 256 da cópia anterior passa. O caminho mais curto deve ser determinístico, não baseado no comprimento variável de `$PID`, ou os diretórios de autolink longos devem ser encurtados com margem.
- O `CMakeCache.txt` da cópia que gerou o APK antigo registra `CMAKE_OBJECT_PATH_MAX=128`, mas o diretório Safe Area ainda media 256 caracteres. Logo, esse limite pode ajudar a reduzir objetos, mas não substitui controlar o caminho absoluto consumido pelo Ninja; sua contribuição precisa ser medida nos arquivos gerados.
- Problemas secundários do script de build já identificados: o primeiro rascunho iniciou o prebuild pelo drive curto e não encontrou `package.json`; depois iniciou Gradle fora da pasta `android`. Esses pontos foram corrigidos. Uma execução intermediária também chamou npm 9/Node 18 por causa do `npm.cmd`; o script foi atualizado para chamar Node 26 com npm 10+ diretamente. Ainda não há build concluído que confirme o fluxo inteiro.

#### Plano de resolução do build Android no Windows

- Configuração CMake-only (2026-11-26): script atualizado para usar a raiz física determinística `C:\t\m`, staging em `C:\t\m\cxx` e `CMAKE_OBJECT_PATH_MAX=240`. O Gradle foi executado separadamente para `x86_64` e `arm64-v8a`, excluindo a tarefa `buildCMakeDebug` de Worklets para não compilar durante a medição. As duas configurações terminaram com `BUILD SUCCESSFUL`; o maior caminho absoluto de objeto no Ninja mediu 238 caracteres em cada ABI. A cache confirmou o valor 240. Nenhuma compilação C++ foi executada nesta etapa.
- Tentativa de build reproduzível após a configuração (2026-11-26): o primeiro `assembleDebug` iniciou, mas a captura PowerShell tratou uma mensagem de compilador Java em stderr como erro terminante. O script foi ajustado para preservar stderr e coletar o código de saída. Uma repetição foi bloqueada pelo `EBUSY` do diretório `android`, enquanto o Gradle da primeira tentativa ainda estava ativo. Ainda não há resultado final dessa compilação nem APK novo validado.
- Estado: **em execução parcial**. A evidência aponta para limite efetivo de 260 no Ninja e caminhos CMake que variam conforme raiz temporária e ABI. O erro de IPO/LTO é outro problema do ambiente, mas também ocorreu no build que gerou o APK x86_64; não é causa confirmada da falha atual.
- 1. Ajustar o procedimento para usar uma raiz física curta e determinística (ou reduzir nomes de diretórios de autolink afetados), preservando o diretório temporário atual para comparação. Não depender de `$PID` para definir o comprimento do caminho. Manter staging CMake fora de `build/`.
- 2. **Concluído para x86_64 e arm64-v8a:** Expo Prebuild regenerou Android; o `build.gradle` confirmou staging CMake e `CMAKE_OBJECT_PATH_MAX=240`. As caches e `build.ninja` foram comparadas, com maior caminho de 238 caracteres por ABI. A etapa excluiu o build CMake de Worklets e não compilou C++.
- 3. **Em andamento:** compilar primeiro `x86_64` e depois `arm64-v8a`. O script grava logs completos com `--warning-mode summary` e `--continue`; erros de stderr agora não interrompem a captura. Depois testar `armeabi-v7a` e `x86` e fazer um build limpo das quatro ABIs.
- 4. Investigar o teste IPO/LTO em separado: o CMake invocou `-fuse-ld=gold`, que resolveu o linker MinGW e falhou ao carregar `LLVMgold.dll`, embora o cache de CMake aponte para o linker NDK `ld.lld`. Determinar se isso só desativa IPO (como no build x86_64 que passou) ou se alguma variante exige IPO; não misturar essa correção com a mitigação de caminhos.
- 5. Instalar cada APK produzido na ABI correspondente, abrir o app no emulador e confirmar o health check; então verificar o APK universal/ABIs para o alvo do protótipo.
- Critério de conclusão: build limpo repetível sem editar Android ou `node_modules` manualmente, logs sem tarefas nativas falhas e APKs instalados nas arquiteturas-alvo. A conclusão anterior cobre somente x86_64.
- Próximo teste: concluir a compilação x86_64 já iniciada; depois compilar arm64-v8a. O teste de configuração e os caminhos gerados já foram verificados antes da compilação.
- O `CMakeError.log` nas cópias curta bem-sucedida e malsucedida registra a mesma falha no teste de IPO/LTO: o `ld.gold.exe` resolvido do MinGW não carregou `LLVMgold.dll` do NDK, embora o cache aponte para `ld.lld.exe` do NDK. Como o APK x86_64 foi gerado com esse mesmo erro de verificação, ele não bloqueou aquela variante; ainda precisa ser avaliado separadamente para as demais ABIs/configurações.
- A rota `10.0.2.2` retornou `Network is unreachable` no AVD. Com `adb reverse`, o aplicativo fez `GET /health/live`; o Fastify registrou duas respostas HTTP 200 e a tela mostrou API disponível. A conexão foi confirmada pelo app usando `127.0.0.1:3001`.
- Cliente health check: com Fastify parado, a tela exibiu “API indisponível”; com um servidor de teste que aguardou 7 segundos, a tela exibiu o estado de timeout após 5 segundos. O cancelamento foi ajustado para classificar timeout pelo estado do `AbortSignal`, pois o fetch do React Native pode rejeitar com erro genérico de rede. MySQL e operações WMS não foram testados.
- Critério de saída pendente: concluir um build limpo/reproduzível pelo script versionado e reinstalar esse APK. A conexão de sucesso e os dois estados de falha já foram observados no app.
- Limites da evidência: health check não verifica MySQL, autenticação, autorização nem rotas WMS. O acesso via `adb reverse` é configuração de desenvolvimento do emulador; dispositivos físicos e ambiente de piloto permanecem `A validar`.
### Etapa 2 — contrato do primeiro fluxo

- Fluxo técnico refinado: consulta paginada de saldos, `GET /api/v1/saldos`, sem mutação de estoque.
- Filtros opcionais existentes: depositante, armazém, endereço, produto, lote e número de série. São filtros dentro do escopo calculado no servidor e nunca concedem autorização.
- Cada item distingue quantidade física, reservada, bloqueada e disponível, além de unidade e dimensões da posição. Disponibilidade é calculada; reserva não reduz quantidade física; bloqueios sobrepostos a reserva não podem ser deduzidos duas vezes.
- A resposta vazia é `200` com lista vazia. Paginação proposta permanece página inicial 1, limite padrão 50 e máximo 100; ordenação determinística proposta pelas dimensões da posição.
- Permanecem `A validar`: tipo/precisão decimal e forma JSON da quantidade; enumeração de condição; IDs/formato de filtros; semântica precisa do token/flag de próxima página; limites aprovados após carga; mecanismo de autenticação e matriz de permissão da consulta.
- PLAT-02 continua parcial. O OpenAPI descreve a operação, mas a rota não existe; respostas 401/403 são requisito futuro e não comportamento implementado. Não marcar contrato ou operação como pronta para uso operacional.
- Evidência documental em 2026-11-26: revisão de `Decisões vigentes`, `Requisitos`, `Modelo lógico e conceitual`, matriz PLAT-02 e `apps/api/openapi.yaml`; descrição da operação atualizada para indicar o recorte candidato e ressalvar que não aprova a prioridade do piloto. Lint Redocly passou (`node node_modules/@redocly/cli/bin/cli.js lint openapi.yaml`, Node.js 26.13.1). Aceite final de PLAT-02 permanece em aberto pelas lacunas acima e PLAT-03.

## Documentos relacionados

- [[Plano de implementação - Contrato da API]] — PLAT-02.
- [[Plano de implementação - Autenticação e sessões]] — PLAT-03.
- [[Plano de ação - Fundação Fastify]] — DEV-003.
- [[Plano de ação - Persistência Knex e MySQL]] — DEV-005.
- [[Plano de validação técnica - API]] — DEV-007.
- [[Contrato inicial da API]].
- Fontes de domínio: [[Decisões vigentes]], [[Requisitos]] e [[Modelo lógico e conceitual]].

## Evidência

Este documento formaliza uma proposta de sequência e critérios. Não registra implementação, aprovação das decisões `A validar`, execução de testes novos nem aceite operacional. Atualizar a situação de cada etapa com evidência observável após sua execução.
