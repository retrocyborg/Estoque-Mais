# Estoque Mais

O Estoque Mais está em descoberta e validação. O produto definido é um WMS mobile-first para pequenos e médios operadores logísticos (3PLs), com implantação inicial no ambiente do cliente. Mercado, ROI, adoção e disposição a pagar ainda são hipóteses, conforme a documentação de produto em [`docs/estoque mais`](docs/estoque%20mais/README.md).

## Estado deste repositório

O código atual é um **protótipo demonstrativo em HTML, CSS e JavaScript**, servido como página web/PWA e empacotado em uma casca Android. Ele não é a arquitetura aprovada para o MVP e não deve ser usado para controlar estoque real.

- A seleção de perfil é uma demonstração, não autenticação nem autorização.
- Os dados são exemplos mantidos no `localStorage` do navegador e não são compartilhados entre usuários ou dispositivos.
- As ações simulam telas e registros; não implementam os fluxos transacionais, trilha imutável ou controles de estoque definidos nos requisitos.
- `bd_01.sql` é um schema legado de demonstração, não o modelo lógico aprovado nem um banco de produção.
- A arquitetura aprovada para o produto é React Native, Node.js e MySQL. Esses componentes ainda não estão implementados neste repositório.

Não use dados pessoais, credenciais, dados de clientes ou saldos reais neste protótipo.

## Executar o protótipo

É possível servir `app_src/assets` localmente com Python 3:

```powershell
python -m http.server 3000 --directory app_src/assets
```

Abra `http://localhost:3000`. O script legado `scripts/run_desktop.sh` também inicia um servidor, mas requer Bash e Python 3 ou `npx`. A interface pode ser instalada como PWA para demonstração; isso não a torna um sistema operacional confiável nem habilita operações offline.

## Arquitetura aprovada e próximos passos

O alvo é um aplicativo React Native que chama uma API Node.js. A API será responsável por autenticação, autorização por perfil e depositante, regras de domínio, transações e auditoria; MySQL persistirá os dados. Operações de estoque dependerão de conexão e serão idempotentes. O MVP terá implantação local reproduzível; não há promessa de SaaS.

Framework da API, ORM/query builder, contrato/versionamento, autenticação e estratégia de migrações físicas ainda precisam ser definidos. A implementação deve seguir [Decisões vigentes](docs/estoque%20mais/Decis%C3%B5es%20vigentes.md) e [Requisitos](docs/estoque%20mais/Requisitos.md), sem declarar requisitos como implementados antes de haver evidência.

## Segurança do APK

O script de assinatura exige configuração local de keystore e credenciais por variáveis de ambiente. Não versione keystores nem credenciais. O keystore que já esteve no histórico deste repositório deve ser considerado exposto e substituído antes de distribuir uma versão assinada; retirar um arquivo do checkout atual não apaga cópias do histórico remoto.

## Estrutura

- `app_src/assets/`: protótipo web/PWA atual.
- `app_src/`: arquivos legados da casca Android.
- `scripts/`: scripts legados de execução web, empacotamento Android e schema de demonstração.
- `bd_01.sql`: schema legado de demonstração.
- `docs/estoque mais/`: decisões de produto, requisitos, modelo conceitual/lógico e proposta técnica.
