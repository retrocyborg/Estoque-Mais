# Estoque Mais — documentação do produto

## Estado atual

O produto está em descoberta e validação. O checkout inclui uma PWA local de demonstração, API Fastify/TypeScript com autenticação e recebimento parcial, e app Expo/React Native com login, painel de exemplo e fluxo conectado de recebimento. A PWA e o modo offline móvel usam estado fictício sem sincronização.

O banco MySQL local de desenvolvimento `teste` tem dez migrações aplicadas e dados demonstrativos marcados como fictícios. Isso comprova a execução local da API e do schema, mas não substitui aceite operacional, homologação em dispositivo ou validação de segurança para internet/produção. Consulte [[Desenvolvimento/Status de implementação - recebimento MVP]] para evidências e pendências atualizadas.

## Fontes canônicas

1. [[Decisões vigentes]] — regras e decisões aprovadas.
2. [[Requisitos]] — requisitos, propostas e itens a validar.
3. [[Modelo lógico e conceitual]] — entidades, relações e regras de dados.
4. [[Implementação técnica]] — arquitetura, código observado e limites.
5. [[Tese de Negócio e Validação Comercial]] — hipóteses e validação de mercado.

## Desenvolvimento

- [[Desenvolvimento/Status de implementação - recebimento MVP]] — estado técnico atual e pendências.
- [[Desenvolvimento/Plano de cadastros e dados de demonstração]] — dados sintéticos e lacunas de cadastro.
- [[Desenvolvimento/Matriz de permissões do piloto]] — papéis e permissões aprovados.
- [[Desenvolvimento/Plano de execução do piloto - recebimento e saldo]] — sequência e critérios do ensaio.
- [[Desenvolvimento/Especificação de importação de saldo inicial]] — importação controlada e reconciliação.
- [[Desenvolvimento/Plano de ação - Persistência Knex e MySQL]] — banco, runner e migrações.
- [[Desenvolvimento/Plano de ação - API e aplicativo móvel]] — integração e implantação.
- [[Desenvolvimento/Guia de implantação da demonstração online]] — configuração proposta de Docker Compose/Caddy, requisitos e limites de publicação externa.
- `apps/api/README.md` e `apps/mobile/README.md` — execução e limites por componente.

Quando uma nota histórica divergir do checkout, use o código atual para descrever implementação e mantenha as regras de produto aprovadas separadas do aceite operacional. Registre a divergência e a data em vez de transformar implementação local em validação de campo.

## Limite de escopo

A implantação da demo online está preparada em arquivos Docker, mas ainda não foi executada. Publicação externa requer escolha de hospedagem/domínio, configuração de segredos, perfis fictícios operacionais e validação em rede externa. Não use dados reais ou de clientes no seed fictício. A apresentação deve ser revisada somente depois de estabilizar requisitos, modelo e limites do produto.
