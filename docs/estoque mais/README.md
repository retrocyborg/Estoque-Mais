# Estoque Mais

## Etapa atual

O Estoque Mais está em descoberta e validação. O produto pretendido é um WMS mobile-first para pequenos e médios 3PLs; adequação ao mercado, ROI, adoção e disposição a pagar ainda não foram comprovados.

O repositório contém a interface demonstrativa em HTML/CSS/JavaScript com estado local no navegador e uma fundação inicial da API Fastify (`apps/api/`). A API tem validadores puros de disponibilidade/alocação e configuração Knex/mysql2 com comandos de migração; o domínio ainda não está ligado a rotas nem há schema ou conexão MySQL comprovados. Autenticação, transações WMS, concorrência e React Native seguem ausentes. Não usar para controlar estoque real. O README da raiz descreve o estado técnico; [[Implementação técnica]] distingue estado observado e arquitetura-alvo.

## Fonte de verdade

1. [[Decisões vigentes]] — decisões aprovadas de produto e operação.
2. [[Requisitos]] — requisitos base, propostos e a validar.
3. [[Modelo lógico e conceitual]] — domínio, dados, regras operacionais e decisões abertas.
4. [[Implementação técnica]] — stack inicial e decisões técnicas pendentes.
5. [[Tese de Negócio e Validação Comercial]] — hipóteses, desenho do piloto, métricas e gates comerciais.

## Notas de apoio

- [[Contrato inicial da API]] — contrato inicial e rascunho OpenAPI validado; schemas de negócio, autenticação e paginação ainda têm pontos A validar.
- [[Desenvolvimento/Plano de ação - Fundação Fastify]] — plano, evidências e testes automatizados da fundação Fastify; autenticação, banco e regras WMS seguem em etapas posteriores.
- [[Desenvolvimento/Plano de validação técnica - API]] — DEV-007 parcial: rotina local repetível para testes, typecheck, build e lint; QA completo, testes WMS e CI ainda não estão implantados.
- [[Desenvolvimento/Plano de implementação - Contrato da API]] — execução do PLAT-02: matriz e OpenAPI v0.2.0 com lint estrutural aprovado; aceite final depende dos pontos A validar e de PLAT-03.
- [[Desenvolvimento/Plano de implementação - Autenticação e sessões]] — planejamento do PLAT-03; compara requisitos e dependências antes de escolher ou implementar mecanismo de autenticação.
- [[Desenvolvimento/Plano de ação - Persistência Knex e MySQL]] — DEV-005 parcial: dependências e suporte de configuração/migrações; sem schema de domínio ou evidência de conexão.

- [[Publico-alvo]] e [[Stakeholders]] — hipóteses de ICP e plano de descoberta.
- [[Proposta de valor]] e [[Justificativa]] — valor e economia esperados, ainda a validar.
- [[Análise SWOT]] e [[Pontos Atacados e Respostas]] — análise estratégica e preparação de conversas; não substituem as decisões vigentes.
- [[Estoque Mais - visão geral]], [[Esboço - Visão do Produto]] e [[Elaboração de Negócio e Visão Geral]] — contexto e formulações iniciais; quando divergirem, prevalecem as notas canônicas acima.

## Recorte atual

- **Expansão:** pequenos e médios 3PLs da Região Sudeste.
- **Descoberta e piloto inicial:** Contagem e Betim, Minas Gerais.
- **Implantação do MVP:** ambiente do cliente.
- **Fiscal:** prova técnica de consulta de CT-e emitido pela FocusNFe; ainda não implementada ou homologada.
- **Infraestrutura e operação:** decisões e evidências pendentes estão em [[Structure/pendent]].

## Apresentações e exportações

- Versão de apresentação indicada como vigente: [[Pitch Estoque Mais - 5 minutos.pptx]]. A versão anterior está preservada em [[Pitch Estoque Mais - 5 slides.pptx]].
- [[PDFs]] registra exportações antigas; o Markdown é a fonte canônica. Regenerar PDFs após estabilizar requisitos e modelo.
- [[Fontes pendentes]] registra materiais ausentes e referências temporais a confirmar.
- Base do projeto: [[estoque mais.base]].
