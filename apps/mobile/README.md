# Estoque Mais Mobile

Aplicativo React Native com Expo. A demonstração local funciona sem API, internet ou banco: o login, a sessão e o painel usam dados fictícios guardados no dispositivo. O formulário de acesso continua disponível para integração com a API.

## Requisitos e execução

- Node.js 26 ou superior e npm 10 ou superior.
- Instalar dependências com `npm ci`.
- Para a demonstração offline, não é necessário configurar ou iniciar a API.
- Para testar login online, copie `.env.example` para `.env`, ajuste `EXPO_PUBLIC_API_BASE_URL` e inicie a API em `apps/api/` com `npm run dev`.
- Inicie o app em `apps/mobile/` com `npm start` e abra no Android pelo Expo Go/emulador. Esta configuração é mobile-first; uma versão web não foi configurada.

No emulador Android, configure `EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:3001` e encaminhe a porta com `adb reverse tcp:3001 tcp:3001`. Para aparelho físico via USB, use o mesmo endereço e encaminhamento. Reinicie o servidor Expo após alterar `.env`; não exponha a API sem autenticação em rede compartilhada.

Na tela inicial, **Demonstração offline** abre o painel local sem enviar pedidos à API. A sessão demonstrativa pode ser retomada após fechar e abrir o app; encerre a sessão no painel para removê-la. O formulário **Entrar** ainda exige API conectada. O painel offline é ilustrativo e não grava operações de armazém.

## Comandos de qualidade

- `npm run lint`
- `npm run typecheck`
- `powershell -ExecutionPolicy Bypass -File .\scripts\build-android.ps1 -ConfigureOnly -Architectures x86_64,arm64-v8a` para validar caminhos CMake/Ninja antes de compilar.
- `powershell -ExecutionPolicy Bypass -File .\scripts\build-android.ps1 -BuildType release` para gerar um APK independente, com o JavaScript incluído; acrescente `-Install` para instalar no emulador conectado. O APK de demonstração usa a chave de debug do Android e não é uma assinatura de produção.

O script copia o app para a raiz curta e estável `C:\t\m`, instala dependências pelo lockfile e gera a pasta Android pelo Expo Prebuild. Um plugin Expo configura staging CMake fora de `build/` e `CMAKE_OBJECT_PATH_MAX=240`. No build temporário, o script encurta os diretórios de autolink do Gesture Handler, Safe Area Context, Reanimated, Worklets e Screens; não edita dependências no checkout. A etapa `-ConfigureOnly` exclui a compilação CMake de Worklets, grava o log e mede o caminho absoluto completo de cada objeto do Ninja antes de permitir uma compilação. Os logs e artefatos ficam em `C:\t\m`. É necessário ter `C:\t` disponível e permissão de escrita nele. O padrão compila as quatro ABIs; para testar apenas no emulador x86_64, use `-Architectures x86_64`. A variante `debug` espera o Metro em execução; use `release` para instalar e abrir sem computador/API de desenvolvimento.

## Limites

O health check só indica que o processo Fastify respondeu. Não comprova conexão ao banco, autenticação, autorização, rotas WMS nem segurança operacional. A demonstração offline não comprova persistência nem executa operações WMS; operações reais continuam dependendo do servidor.
