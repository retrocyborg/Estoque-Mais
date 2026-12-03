export async function up(knex) {
  await knex.raw(`
    CREATE TABLE \`conferencia_recebimento\` (
      \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      \`empresa_id\` BIGINT UNSIGNED NOT NULL,
      \`item_id\` BIGINT UNSIGNED NOT NULL,
      \`operacao_id\` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      \`payload_sha256\` BINARY(32) NOT NULL,
      \`quantidade\` DECIMAL(18,3) NOT NULL,
      \`motivos_json\` JSON NOT NULL,
      \`observacao\` VARCHAR(1000) NULL,
      \`registrada_por\` BIGINT UNSIGNED NOT NULL,
      \`registrada_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`uq_conferencia_empresa_id\` (\`empresa_id\`,\`id\`),
      UNIQUE KEY \`uq_conferencia_operacao\` (\`empresa_id\`,\`operacao_id\`),
      KEY \`ix_conferencia_item_data\` (\`empresa_id\`,\`item_id\`,\`registrada_em\`),
      CONSTRAINT \`fk_conferencia_item\` FOREIGN KEY (\`empresa_id\`,\`item_id\`)
        REFERENCES \`item_recebimento\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
      CONSTRAINT \`fk_conferencia_usuario\` FOREIGN KEY (\`empresa_id\`,\`registrada_por\`)
        REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
      CONSTRAINT \`chk_conferencia_quantidade\` CHECK (\`quantidade\` >= 0)
    ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

export async function down(knex) {
  await knex.raw('DROP TABLE `conferencia_recebimento`');
}
