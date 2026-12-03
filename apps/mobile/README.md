# Estoque Mais Mobile

Aplicativo Expo/React Native com TypeScript. Inclui login conectado à API, persistência segura de sessão, troca obrigatória de senha e um fluxo operacional parcial de agendamentos e recebimento. O painel de estoque permanece demonstrativo e usa dados fictícios.

## Executar

- Requer Node.js 26 ou superior e npm 10 ou superior.
- Instale dependências com `npm ci` neste diretório.
- Inicie o projeto com `npm start` e abra no Android pelo Expo Go ou emulador.
- A demonstração local abre sem API ou banco e usa dados fictícios. No fluxo conectado, uma contagem interrompida por timeout/falha de rede pode ser guardada no armazenamento privado do app. O envio é manual e só remove o rascunho após resposta da API. O conteúdo do rascunho não tem criptografia própria; validar proteção em repouso antes de usar dados reais.

## Conectar à API

Configure `EXPO_PUBLIC_API_BASE_URL` em `.env` antes de iniciar o Expo. Emulador Android pode usar `http://127.0.0.1:3002` com `adb reverse tcp:3002 tcp:3002`. Em dispositivo físico, use o endereço IP local do computador e mantenha ambos na mesma rede. Reinicie o Expo após alterar a configuração.

Para login, a API precisa estar iniciada, o banco precisa estar pronto, e deve existir empresa e conta ativa. As operações de recebimento também precisam de depositantes, armazéns, produtos e endereços autorizados. O bootstrap da primeira conta exige uma empresa ativa pré-cadastrada.

## Fluxo conectado disponível

Com uma sessão autenticada, o app lista agendamentos e cadastros autorizados, cria agendamento com janela/fuso, referências de NF e referência de comprovante, inicia recebimento, registra quantidade e motivo de divergência, endereça quantidades em posição de armazenagem ou quarentena e conclui após confirmação da API.

O comprovante e as NFs são registrados como referências. Upload e armazenamento privado de anexos ainda não estão implementados. A tela de recebimento permite solicitar a destinação do excesso e, para perfil com permissão de supervisor, decidir entre marcar para entrega futura ou manter segregado; isso não substitui a expedição. Para divergências, o time de produtos pode registrar contatos e espera de retorno; conferente autorizado transcreve a decisão recebida do representante do depositante. O histórico não libera bloqueios nem movimenta saldo.

## Limites do MVP

O painel apresenta métricas e estoque fictícios, mesmo quando há login conectado; não consulta os saldos reais. Não há telas funcionais para cadastro de produtos, consulta real de saldos, armazenagem independente, movimentações, reservas, picking, expedição, inventário ou auditoria. Offline, somente a conferência de quantidade já aberta no app pode ser preservada como rascunho; início do recebimento, consulta, armazenagem/putaway e conclusão exigem API. O rascunho não autoriza movimento, não é sincronizado automaticamente e deve ser enviado explicitamente após reconexão. Não usar dados reais no dataset demonstrativo.

## Qualidade e Android

- `npm run lint`
- `npm run typecheck`
- APK release demonstrativo: `powershell -ExecutionPolicy Bypass -File .\scripts\build-android.ps1 -BuildType release`
- `npm audit --omit=dev` mantém três advisories moderados transitivos em `@expo/fingerprint`/`minimatch`; `npm audit fix --force` propõe downgrade incompatível do Expo e não foi aplicado.
