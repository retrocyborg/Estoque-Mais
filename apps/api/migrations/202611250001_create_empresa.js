export async function up(knex) {
  await knex.raw(`
    CREATE TABLE \`empresa\` (
      \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      \`razao_social\` VARCHAR(255) NOT NULL,
      \`nome_fantasia\` VARCHAR(255) NULL,
      \`cnpj\` CHAR(14) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
      \`cnpj_ativo\` CHAR(14) CHARACTER SET ascii COLLATE ascii_bin
        GENERATED ALWAYS AS (CASE WHEN \`status\` = 'ativo' THEN \`cnpj\` ELSE NULL END) STORED,
      \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (\`id\`),
      CONSTRAINT \`chk_empresa_status\`
        CHECK (\`status\` IN ('ativo', 'inativo')),
      CONSTRAINT \`chk_empresa_cnpj\`
        CHECK (\`cnpj\` REGEXP '^[0-9]{14}$'),
      UNIQUE KEY \`uq_empresa_cnpj_ativo\` (\`cnpj_ativo\`)
    ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

export async function down(knex) {
  await knex.raw('DROP TABLE `empresa`');
}
