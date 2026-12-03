---
tipo: plano-de-acao
status: mvp-recebimento-parcial; validacao-operacional-pendente
produto: Estoque Mais
escopo: API e aplicativo móvel
atualizado_em: 2026-12-03
---

# Plano de ação — API e aplicativo móvel

## Objetivo

Entregar fatias verticais coerentes entre contrato, API, banco e app, mantendo `implementado`, `verificado`, `aprovado` e `A validar` como estados diferentes. A API é a única camada autorizada a acessar MySQL. Toda mutação de estoque precisa de confirmação do servidor e idempotência.

## Estado observado

- **API:** autenticação/sessões, administração inicial, catálogos autorizados, capabilities de excesso, solicitação/decisão de excesso, agendamento, recebimento, conferência, putaway e saldo físico estão presentes.
- **Persistência:** nove migrações aplicadas no schema local `teste` (MySQL 8.4.8), incluindo histórico de conferência e solicitações/decisões de excesso; dataset fictício carregado e repetido sem duplicação.
- **App:** login, sessão segura, troca obrigatória de senha, rascunho local de contagem e ações de solicitação/decisão de excesso no recebimento conectado. Painel usa dados fictícios.
- **Offline:** contagem já aberta pode ser preservada em AsyncStorage como rascunho local e enviada manualmente com idempotência. Sem sincronização automática; putaway/conclusão continuam online-only. APK debug compilado; validação visual e recuperação no Android pendentes.
- **Verificação API em 2026-12-03:** suíte padrão com 56 testes aprovados, 0 falhas e 2 integrações MySQL opt-in ignoradas; integração WMS executada e aprovada em schema descartável. Typecheck/build e lint OpenAPI passaram. `/health/live` e `/health/ready` retornaram 200 localmente.
- **Aceite:** validação visual no dispositivo, operação do piloto e implantação pela internet ainda não concluídos.

## Próximas fatias

| Ordem | Fatia | Critério de saída | Estado |
|---|---|---|---|
| 1 | Onboarding local de demonstração | Seed marcado DEMO; criar administrador com senha fornecida no terminal; validar login e primeiro acesso | Seed pronto; conta ainda precisa ser criada pelo responsável da demo |
| 2 | Cadastro WMS conectado | CRUD autenticado de depositante, armazém, área/endereço e produto, com escopo e auditoria | Pendente; PWA atual só grava localmente |
| 3 | Papéis do piloto | Perfis e concessões separados por time, empresa/armazém/depositante e negação por padrão | Parcial; permissões base existem, configuração e escopo operacional estão incompletos |
| 4 | Divergências | Solicitação e decisão de excesso já cobertas; implementar tratativa do time de produtos e resposta do depositante | Parcial; API, migração e ações na tela cobrem solicitação/decisão do excesso, não cobrem tratativa de avaria/divergência |
| 5 | Anexos | Upload privado, validação, hash, autorização, retenção e download de documentos | Pendente; hoje somente referência/metadados |
| 6 | Saldo inicial | Importação com staging/dry run, validação, aprovação da versão, movimento idempotente e reconciliação | Especificação existe; implementação pendente |
| 7 | Offline limitado | Permitir rascunho local sem confirmar estoque; ação online explícita com validação de conflito e resultado do servidor | Implementado no checkout; testes visuais e de recuperação no Android pendentes |
| 8 | Disponibilidade | Integrar reservas e bloqueios, garantir não sobreposição e impedir saldo disponível negativo | Cálculo puro existe; integração transacional pendente |
| 9 | Validação do piloto | Exercitar fluxos, exceções, rede e dispositivos com participantes fictícios, registrar evidências e aceite | Pendente |
| 10 | Topologia online | TLS, proxy/domínio, firewall, segredos, backup/restauração e monitoramento aprovados | Pendente; ambiente atual é local |

## Regras de execução

1. Não atribuir ao app acesso direto ao MySQL.
2. Offline pode produzir rascunho local, mas nenhuma mutação de estoque é confirmada sem API.
3. Excesso permanece segregado até autorização do supervisor; solicitante não aprova a própria solicitação.
4. Avaria, suspeita e produto divergente permanecem bloqueados em destino configurado e exigem tratativa/evidência.
5. Upload de comprovante ainda não existe; campos atuais guardam apenas referências.
6. Dados sintéticos não devem ser misturados com cliente ou operação real.
7. Validar cada fatia nos testes isolados e em dispositivo correspondente; histórico de uma fatia não comprova outra.

## Referências

- [[Status de implementação - recebimento MVP]]
- [[Matriz de permissões do piloto]]
- [[Estados e transições do piloto - recebimento]]
- [[Catálogo de motivos e evidências do piloto]]
- [[Especificação de importação de saldo inicial]]
- `apps/api/README.md` e `apps/mobile/README.md`
