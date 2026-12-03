# State - Estoque Mais

## Situação atual

O projeto está em descoberta e validação. Decisões centrais de produto e operação estão registradas; requisitos e modelo seguem em consolidação. Mercado, ROI, adoção e disposição a pagar ainda não foram comprovados. A consulta de CT-e pela FocusNFe não foi implementada nem homologada.

Em 2026-12-02, o usuário aprovou para o MVP inicial a matriz de permissões, as transições de agendamento/recebimento/divergência e o catálogo de motivos/evidências. As regras estão registradas em [[Decisões vigentes]] e detalhadas nos artefatos do piloto; sua implementação permanece pendente. O aceite dessas regras não equivale a aceite do ensaio executado ou do piloto em armazém real.

O repositório, fora desta pasta de documentação, contém um protótipo web/PWA, uma API Fastify com autenticação/sessões e troca obrigatória de senha, e um aplicativo Expo/React Native com cliente de autenticação e demonstração offline local. Nenhuma dessas frentes implementa operações WMS transacionais prontas para uso.

As cinco migrações foram aplicadas, revertidas e reaplicadas em MySQL 8.4.8 descartável; o fluxo HTTP de autenticação e concorrência também foi exercitado nesse ambiente. A conexão do banco configurado em `apps/api/.env` foi recusada, portanto a base de desenvolvimento do projeto permanece sem validação. Rotas e autorização operacional WMS, implantação segura e aceite mobile/operacional permanecem pendentes. Não usar para controlar estoque real.

## Fonte de verdade

- README - navegação e etapa atual.
- Decisões vigentes - decisões aprovadas.
- Requisitos e Modelo lógico e conceitual - especificação em consolidação.
- Tese de Negócio e Validação Comercial - hipóteses e desenho de validação.
- Implementação técnica - estado observado do checkout e lacunas.

O código das aplicações fica fora da pasta de documentação, em apps/api/, apps/mobile/ e app_src/. Consulte também os READMEs dessas aplicações. PDFs e apresentações são derivados; não substituem Markdown.

## Próximo trabalho

A lista de decisões, provas técnicas, validações comerciais e higiene de fontes está em Pendent. Para a situação técnica detalhada, consulte Implementação técnica, [[Proposta de recorte do piloto - recebimento e saldo]] e [[Plano de execução do piloto - recebimento e saldo]]. Atualizada em 2026-12-02: build e suítes locais passaram; a validação MySQL ocorreu em instância descartável, não no banco configurado para o projeto. Não há aceite de dispositivo ou operação.
