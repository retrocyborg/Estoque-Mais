# Estoque Mais

O Estoque Mais está em descoberta e validação. O produto definido é um WMS mobile-first para pequenos e médios operadores logísticos (3PLs), com implantação inicial no ambiente do cliente. Mercado, ROI, adoção e disposição a pagar ainda são hipóteses, conforme a documentação de produto em [`docs/estoque mais`](docs/estoque%20mais/README.md).

## Estado deste repositório

O código atual é um **protótipo demonstrativo em HTML, CSS e JavaScript**, servido como página web/PWA e empacotado em uma casca Android. Ele não é a arquitetura definida para a próxima etapa do protótipo nem deve ser usado para controlar estoque real.

- A seleção de perfil na interface demonstrativa não é autenticação nem autorização.
- Os dados são exemplos mantidos no `localStorage` do navegador e não são compartilhados entre usuários ou dispositivos.
- As ações simulam telas e registros; não implementam os fluxos transacionais, trilha imutável ou controles de estoque definidos nos requisitos.
- `bd_01.sql` é um schema legado de demonstração, não o modelo lógico aprovado nem um banco de produção.
- `apps/api/` contém a fundação Fastify em TypeScript e apenas `GET /health/live`; inclui cálculo exato de disponibilidade e validação pura de alocações de reserva, ainda não conectados às rotas ou ao banco. Knex/mysql2, criação opcional do cliente, sessão de banco em UTC e verificadores de estado/empacotamento de migrações estão presentes. A migração inicial cria somente a tabela `empresa`; ela ainda não foi aplicada em MySQL real. Não implementa autenticação nem transações WMS. A suíte atual tem 50 testes de fundação, configuração, ciclo de vida, migração/empacotamento e validadores puros; nenhum prova integração MySQL. O OpenAPI 3.1 v0.2.0 descreve saldo, recebimento e reserva como contrato inicial em revisão, não como endpoints funcionais.
- A API oferece `npm run validate` para executar testes, typecheck, build e lint OpenAPI em sequência; isso valida somente a fundação e o contrato estrutural atual, não os fluxos WMS.
- React Native ainda não está implementado; MySQL está configurado no código e há uma primeira migração de domínio para `empresa`, mas ela não foi aplicada nem conectada a um servidor comprovadamente autorizado. A direção definida para o protótipo inicial é React Native + TypeScript, API Fastify em Node.js + TypeScript e MySQL/InnoDB acessado por Knex/mysql2.

Não use dados pessoais, credenciais, dados de clientes ou saldos reais neste protótipo.

## Executar o protótipo

É possível servir `app_src/assets` localmente com Python 3:

```powershell
python -m http.server 3000 --directory app_src/assets
```

Abra `http://localhost:3000`. O script legado `scripts/run_desktop.sh` também inicia um servidor, mas requer Bash e Python 3 ou `npx`. A interface pode ser instalada como PWA para demonstração; isso não a torna um sistema operacional confiável nem habilita operações offline.

## Arquitetura aprovada e próximos passos

O alvo inicial é um aplicativo React Native que chama uma API REST Fastify em Node.js. O app e a API usarão TypeScript; a API será responsável por autenticação, autorização por perfil e depositante, regras de domínio, transações e auditoria. Knex/mysql2 acessará o MySQL/InnoDB. Operações de estoque dependerão de conexão e serão idempotentes. O MVP terá implantação local reproduzível; não há promessa de SaaS. A fundação atual da API já inicia e responde ao health check, mas não implementa esses fluxos WMS.

O contrato inicial está em revisão no cartão PLAT-02; autenticação/sessões (PLAT-03), estratégia de implantação (PLAT-04), política de migrações físicas (DEV-005) e integração mobile seguem pendentes. A implementação deve seguir [Decisões vigentes](docs/estoque%20mais/Decis%C3%B5es%20vigentes.md) e [Requisitos](docs/estoque%20mais/Requisitos.md), sem declarar requisitos como implementados antes de haver evidência.

## Segurança do APK

O script de assinatura exige configuração local de keystore e credenciais por variáveis de ambiente. Não versione keystores nem credenciais. O keystore que já esteve no histórico deste repositório deve ser considerado exposto e substituído antes de distribuir uma versão assinada; retirar um arquivo do checkout atual não apaga cópias do histórico remoto.

## Estrutura

- `app_src/assets/`: protótipo web/PWA atual.
- `app_src/`: arquivos legados da casca Android.
- `scripts/`: scripts legados de execução web, empacotamento Android e schema de demonstração.
- `apps/api/`: fundação Fastify, contrato OpenAPI e instruções para desenvolvimento da API.
- `bd_01.sql`: schema legado de demonstração.
- `docs/estoque mais/`: decisões de produto, requisitos, modelo conceitual/lógico e proposta técnica.
