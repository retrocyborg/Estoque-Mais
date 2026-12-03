const TABLES = ['putaway_recebimento', 'divergencia_recebimento', 'item_recebimento', 'recebimento', 'documento_agendamento', 'agendamento_recebimento'];

export async function up(knex) {
  await knex.raw(`CREATE TABLE \`agendamento_recebimento\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL,
    \`depositante_id\` BIGINT UNSIGNED NOT NULL, \`armazem_id\` BIGINT UNSIGNED NOT NULL,
    \`inicio_previsto\` DATETIME(3) NOT NULL, \`fim_previsto\` DATETIME(3) NOT NULL, \`fuso_horario\` VARCHAR(64) NOT NULL,
    \`status\` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'rascunho',
    \`criado_por\` BIGINT UNSIGNED NOT NULL, \`confirmado_por\` BIGINT UNSIGNED NULL, \`confirmado_em\` DATETIME(3) NULL,
    \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_agendamento_empresa_id\` (\`empresa_id\`,\`id\`), KEY \`ix_agendamento_janela\` (\`empresa_id\`,\`armazem_id\`,\`inicio_previsto\`),
    CONSTRAINT \`fk_agendamento_depositante\` FOREIGN KEY (\`empresa_id\`,\`depositante_id\`) REFERENCES \`depositante\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_agendamento_armazem\` FOREIGN KEY (\`armazem_id\`) REFERENCES \`armazem\` (\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_agendamento_criado\` FOREIGN KEY (\`empresa_id\`,\`criado_por\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_agendamento_confirmado\` FOREIGN KEY (\`empresa_id\`,\`confirmado_por\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_agendamento_janela\` CHECK (\`fim_previsto\` > \`inicio_previsto\`),
    CONSTRAINT \`chk_agendamento_status\` CHECK (\`status\` IN ('rascunho','agendado','confirmado','em_recebimento','nao_compareceu','cancelado','concluido'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`CREATE TABLE \`documento_agendamento\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`agendamento_id\` BIGINT UNSIGNED NOT NULL,
    \`tipo\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, \`referencia\` VARCHAR(255) NOT NULL,
    \`nome_arquivo\` VARCHAR(255) NULL, \`storage_key\` VARCHAR(512) NULL, \`sha256\` CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
    \`criado_por\` BIGINT UNSIGNED NOT NULL, \`criado_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_documento_empresa_id\` (\`empresa_id\`,\`id\`), KEY \`ix_documento_agendamento\` (\`empresa_id\`,\`agendamento_id\`),
    CONSTRAINT \`fk_documento_agendamento\` FOREIGN KEY (\`empresa_id\`,\`agendamento_id\`) REFERENCES \`agendamento_recebimento\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_documento_criado\` FOREIGN KEY (\`empresa_id\`,\`criado_por\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_documento_tipo\` CHECK (\`tipo\` IN ('nf','comprovante'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`CREATE TABLE \`recebimento\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`agendamento_id\` BIGINT UNSIGNED NOT NULL,
    \`status\` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'em_conferencia', \`iniciado_por\` BIGINT UNSIGNED NOT NULL,
    \`iniciado_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`concluido_por\` BIGINT UNSIGNED NULL, \`concluido_em\` DATETIME(3) NULL,
    \`operacao_id\` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_recebimento_empresa_id\` (\`empresa_id\`,\`id\`), UNIQUE KEY \`uq_recebimento_agendamento\` (\`empresa_id\`,\`agendamento_id\`),
    CONSTRAINT \`fk_recebimento_agendamento\` FOREIGN KEY (\`empresa_id\`,\`agendamento_id\`) REFERENCES \`agendamento_recebimento\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_recebimento_iniciado\` FOREIGN KEY (\`empresa_id\`,\`iniciado_por\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_recebimento_concluido\` FOREIGN KEY (\`empresa_id\`,\`concluido_por\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_recebimento_status\` CHECK (\`status\` IN ('em_conferencia','com_divergencia','concluido','cancelado'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`CREATE TABLE \`item_recebimento\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`recebimento_id\` BIGINT UNSIGNED NOT NULL,
    \`produto_id\` BIGINT UNSIGNED NOT NULL, \`quantidade_esperada\` DECIMAL(18,3) NOT NULL, \`quantidade_recebida\` DECIMAL(18,3) NULL,
    \`unidade\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, \`lote\` VARCHAR(64) NULL, \`validade\` DATE NULL, \`numero_serie\` VARCHAR(100) NULL,
    \`conferido_por\` BIGINT UNSIGNED NULL, \`conferido_em\` DATETIME(3) NULL,
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_item_recebimento_empresa_id\` (\`empresa_id\`,\`id\`), KEY \`ix_item_recebimento\` (\`empresa_id\`,\`recebimento_id\`),
    CONSTRAINT \`fk_item_recebimento\` FOREIGN KEY (\`empresa_id\`,\`recebimento_id\`) REFERENCES \`recebimento\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_item_produto\` FOREIGN KEY (\`produto_id\`) REFERENCES \`produto\` (\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_item_conferido\` FOREIGN KEY (\`empresa_id\`,\`conferido_por\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_item_quantidades\` CHECK (\`quantidade_esperada\` >= 0 AND (\`quantidade_recebida\` IS NULL OR \`quantidade_recebida\` >= 0))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`CREATE TABLE \`divergencia_recebimento\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`item_id\` BIGINT UNSIGNED NOT NULL,
    \`codigo_motivo\` VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, \`quantidade_esperada\` DECIMAL(18,3) NOT NULL,
    \`quantidade_recebida\` DECIMAL(18,3) NOT NULL, \`status\` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'registrada',
    \`observacao\` VARCHAR(1000) NULL, \`registrada_por\` BIGINT UNSIGNED NOT NULL, \`registrada_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_divergencia_empresa_id\` (\`empresa_id\`,\`id\`), KEY \`ix_divergencia_item\` (\`empresa_id\`,\`item_id\`),
    CONSTRAINT \`fk_divergencia_item\` FOREIGN KEY (\`empresa_id\`,\`item_id\`) REFERENCES \`item_recebimento\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_divergencia_usuario\` FOREIGN KEY (\`empresa_id\`,\`registrada_por\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_divergencia_status\` CHECK (\`status\` IN ('registrada','em_tratativa','aguardando_decisao','resolvida','anulada'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`CREATE TABLE \`putaway_recebimento\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`item_id\` BIGINT UNSIGNED NOT NULL,
    \`saldo_id\` BIGINT UNSIGNED NOT NULL, \`movimento_id\` BIGINT UNSIGNED NOT NULL, \`operacao_id\` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, \`payload_sha256\` BINARY(32) NOT NULL,
    \`quantidade\` DECIMAL(18,3) NOT NULL, \`condicao\` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    \`ator_usuario_id\` BIGINT UNSIGNED NOT NULL, \`criado_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_putaway_empresa_id\` (\`empresa_id\`,\`id\`), UNIQUE KEY \`uq_putaway_operacao\` (\`empresa_id\`,\`operacao_id\`),
    CONSTRAINT \`fk_putaway_item\` FOREIGN KEY (\`empresa_id\`,\`item_id\`) REFERENCES \`item_recebimento\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_putaway_saldo\` FOREIGN KEY (\`empresa_id\`,\`saldo_id\`) REFERENCES \`saldo_estoque\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_putaway_movimento\` FOREIGN KEY (\`empresa_id\`,\`movimento_id\`) REFERENCES \`movimento_estoque\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_putaway_usuario\` FOREIGN KEY (\`empresa_id\`,\`ator_usuario_id\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_putaway_quantidade\` CHECK (\`quantidade\` > 0),
    CONSTRAINT \`chk_putaway_condicao\` CHECK (\`condicao\` IN ('disponivel','quarentena','avariado','vencido','outro'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`INSERT IGNORE INTO \`permissao\` (\`codigo\`,\`descricao\`) VALUES
    ('wms.agendamento.gerenciar','Criar e confirmar agendamentos de recebimento'),
    ('wms.recebimento.executar','Iniciar e registrar conferências de recebimento'),
    ('wms.divergencia.tratar','Registrar e tratar divergências de recebimento'),
    ('wms.estoque.consultar','Consultar saldos de estoque')`);
}

export async function down(knex) {
  for (const table of TABLES) await knex.raw(`DROP TABLE \`${table}\``);
  await knex.raw(`DELETE pp FROM \`perfil_permissao\` pp JOIN \`permissao\` p ON p.id = pp.permissao_id WHERE p.codigo IN ('wms.agendamento.gerenciar','wms.recebimento.executar','wms.divergencia.tratar','wms.estoque.consultar')`);
  await knex('permissao').whereIn('codigo', ['wms.agendamento.gerenciar','wms.recebimento.executar','wms.divergencia.tratar','wms.estoque.consultar']).delete();
}
