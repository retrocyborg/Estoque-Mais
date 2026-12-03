---
tipo: plano-de-cadastros-mvp
status: seed-ficticio-implementado; CRUD-operacional-pendente
produto: Estoque Mais
atualizado_em: 2026-12-03
---

# Cadastros e dados de demonstração do MVP

## O que existe neste checkout

- A PWA demonstrativa permite cadastrar depositante, armazém/endereço, produto e usuário no navegador. Os registros ficam no `localStorage` deste dispositivo; não são compartilhados nem enviados à API.
- O cadastro local de produto oferece sinalizadores de validade e série. Lote é obrigatório por padrão; a exceção depende de justificativa e aprovação do supervisor na regra aprovada, mas não existe fluxo transacional dessa aprovação na API.
- O campo “Saldo demo local” é estado fictício da PWA. Não cria posição nem movimento no ledger.
- [`apps/api/fixtures/demo-master-data.json`](../../../apps/api/fixtures/demo-master-data.json) é um dataset sintético para empresa, depositantes, armazém, áreas, endereços, produtos com controles de lote/validade/série e exemplos de saldo.
- `npm run db:seed:demo -- --apply-fictitious-demo-fixture` carrega o dataset somente em schema local de desenvolvimento e registra as aberturas sintéticas no ledger. A repetição sem conflito foi observada no schema local `teste`; o comando não substitui o processo de importação de saldo inicial.
- A migração `202612030001_add_product_tracking_policy.js` persiste controles de lote e validade; lote inicia obrigatório e validade inicia desativada. O recebimento exige atributos conforme a política persistida e exige lote/série para item serializado.

## Limites

- A PWA é protótipo, não ferramenta operacional; seleção de perfil não é autenticação nem autorização.
- Não existem rotas autenticadas de CRUD WMS para depositante, armazém, endereço, produto, lote ou série. O seed só prepara cadastros fictícios locais.
- A política da validade está persistida no produto; a data continua vinculada ao lote. Exceção à exigência padrão de lote e sua aprovação pelo supervisor ainda não têm fluxo conectado.
- Cadastro real deve aplicar escopo por empresa/depositante, unicidade, validação de lote/série, trilha de auditoria e os papéis descritos em [[Matriz de permissões do piloto]].
- Não criar saldo inicial real pelo formulário de produto nem pelo seed. A carga real deve seguir [[Especificação de importação de saldo inicial]], com staging/dry run, aprovação e reconciliação.

## Próximas entregas

1. Implementar rotas e telas autenticadas de cadastro para administração dos dados do piloto, com escopo e auditoria por empresa, armazém e depositante.
2. Configurar os papéis separados aprovados para agendamento, produtos, supervisor, operador, conferente, administrador e auditor. O bootstrap atual cria apenas o administrador inicial.
3. Testar controles de lote, validade e série contra cenários operacionais e atualizar contrato OpenAPI.
4. Manter a PWA como demonstração local até existir autorização explícita para substituir seus formulários.

## Referências

- [[Requisitos]]
- [[Modelo lógico e conceitual]]
- [[Decisões vigentes]]
- [[Especificação de importação de saldo inicial]]
- [[Plano de execução do piloto - recebimento e saldo]]
