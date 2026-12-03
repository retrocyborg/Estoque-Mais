---
tipo: matriz-de-permissoes
status: aprovado-para-mvp-inicial
produto: Estoque Mais
escopo: ensaio-sintetico-e-piloto-recebimento-saldo
atualizado_em: 2026-12-02
---

# Matriz de permissões do piloto

## Estado e limites

Esta matriz transforma os papéis existentes e os times informados para o piloto em permissões verificáveis. O usuário confirmou esta matriz para o MVP inicial em 2026-12-02. No ensaio, todos os usuários, empresa, armazém e depositante são fictícios. A decisão aprova a regra de produto; não declara que as permissões WMS já estejam implementadas.

O servidor aplica autorização por empresa, armazém e depositante em toda leitura e escrita. Acesso é negado por padrão. O perfil escolhido na PWA não concede autorização. Administrador só tem acesso empresarial amplo quando esse escopo for explicitamente concedido e auditado.

## Papéis e permissões aprovadas

| Ação | Agendamento | Time de produtos | Operador | Conferente | Supervisor | Administrador | Auditor |
|---|---|---|---|---|---|---|---|
| Manter agendamento e associar referências de NF/comprovante | Criar, consultar e alterar conforme estado | Consultar | Consultar se atribuído | Consultar se atribuído | Consultar e acompanhar | Configurar acesso; sem ação operacional automática | Leitura nos depositantes atribuídos |
| Iniciar e executar recebimento físico | Sem permissão | Consultar | Executar tarefa atribuída | Acompanhar conferência atribuída | Distribuir e acompanhar tarefas | Sem permissão automática | Leitura |
| Registrar contagem e recontagem | Sem permissão | Consultar | Executar manuseio físico e apoiar contagem atribuída | Registrar oficialmente a contagem/recontagem, preservar autoria e observações | Consultar; não sobrescreve observações | Sem permissão automática | Leitura |
| Registrar divergência e evidência | Sem permissão | Registrar tratativa e evidência; consultar relatórios | Solicitar bloqueio e registrar ocorrência | Registrar diferença, transcrever decisão autorizada e anexar evidência | Aprovar decisões dentro da alçada; não aprovar própria solicitação | Sem permissão automática | Leitura |
| Tratar ocorrência com depositante | Sem permissão | Conduzir tratativa e registrar retorno | Sem permissão | Registrar decisão recebida, sem decidir pelo depositante | Cadastrar representantes autorizados e supervisionar | Sem permissão automática | Leitura |
| Putaway | Sem permissão | Consultar | Executar tarefa para endereço ativo; destino de quarentena só se configurado | Consultar | Autorizar exceções conforme regra | Sem permissão automática | Leitura |
| Autorizar liberação/entrega de excesso | Sem permissão | Solicitar e acompanhar | Sem permissão | Registrar solicitação/evidência | Autorizar e registrar decisão; não aprovar a própria solicitação | Sem permissão, salvo se também tiver papel de supervisor | Leitura |
| Aprovar bloqueio ou ajuste de saldo | Sem permissão | Solicitar/documentar tratativa | Solicitar bloqueio | Registrar origem da divergência | Aprovar; não aprovar própria solicitação | Somente se também tiver papel de supervisor | Sem aprovação |
| Administrar cadastros, usuários e concessões | Sem permissão | Sem permissão | Sem permissão | Sem permissão | Administrar tarefas e representantes autorizados | Administrar conforme escopo concedido; ações auditadas | Sem permissão |

### Regras de aplicação

- Permissões devem ser checadas na API em cada comando e consulta, incluindo consultas por identificador direto.
- O usuário só acessa depositantes associados ao seu perfil. Escopo de empresa é concessão explícita para administrador.
- Separar solicitação e aprovação em bloqueios, ajustes e liberações excepcionais. O solicitante não pode aprovar a própria solicitação.
- Administrador não recebe permissão de movimentação de estoque implicitamente; deve acumular um papel operacional autorizado de forma explícita, se necessário.
- Auditor é somente leitura nos depositantes atribuídos e não aprova nem altera dados.
- Time de produtos registra e acompanha tratativas. A decisão comercial/qualidade do depositante é transcrita com representante, decisão, data/hora e evidência; o time não decide em nome dele.
- CT-e e FocusNFe permanecem em fluxo separado e fora do primeiro ensaio de recebimento e saldo.

## Casos negativos obrigatórios

1. Usuário de outro depositante tenta consultar recebimento, comprovante, divergência ou saldo por troca de ID: negar sem revelar dados.
2. Operador tenta aprovar liberação de excesso ou ajuste: negar e registrar tentativa conforme política de auditoria.
3. Solicitante tenta aprovar a própria solicitação: negar.
4. Administrador sem concessão de escopo empresarial tenta acessar outro depositante: negar.
5. Auditor tenta executar qualquer comando de escrita: negar.
6. Time de agendamento tenta confirmar movimento físico ou editar contagem: negar.
7. Time de produtos tenta liberar excesso ou movimentar saldo: negar.

## Detalhes de implementação ainda necessários

- No recebimento, operador executa tarefa física; conferente registra oficialmente contagem, recontagem, divergência e decisão recebida do depositante. Recontagem deve preservar autoria e observação anterior.
- Time de produtos registra e acompanha tratativas; decisão do depositante é registrada pelo conferente com representante, decisão, data/hora e evidência.
- Time de produtos pode solicitar destinação do excesso; somente supervisor autoriza a marcação para entrega. A retirada física e o movimento de saída pertencem a fluxo separado de expedição.
- A chegada inicia `em_recebimento` por operador ou conferente atribuído. O time de agendamento administra os estados do agendamento conforme [[Estados e transições do piloto - recebimento]].
- Definir como múltiplos papéis serão associados a um usuário no modelo de acesso, mantendo a separação entre solicitação e aprovação.
- Implementar escopos por empresa/armazém/depositante e validar permissões por ação, arquivo e entidade no servidor/API; definir retenção/armazenamento privado das evidências.

## Referências

- [[Decisões vigentes]]
- [[Requisitos]]
- [[Modelo lógico e conceitual]]
- [[Plano de execução do piloto - recebimento e saldo]]
