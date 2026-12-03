export async function up(knex) {
  await knex.raw(`
    CREATE TABLE \`solicitacao_excesso_recebimento\` (
      \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      \`empresa_id\` BIGINT UNSIGNED NOT NULL,
      \`item_id\` BIGINT UNSIGNED NOT NULL,
      \`quantidade\` DECIMAL(18,3) NOT NULL,
      \`motivo_solicitacao\` VARCHAR(1000) NOT NULL,
      \`status\` VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'solicitada',
      \`solicitada_por\` BIGINT UNSIGNED NOT NULL,
      \`solicitada_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      \`decidida_por\` BIGINT UNSIGNED NULL,
      \`motivo_decisao\` VARCHAR(1000) NULL,
      \`decidida_em\` DATETIME(3) NULL,
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`uq_excesso_empresa_id\` (\`empresa_id\`,\`id\`),
      KEY \`ix_excesso_item_status\` (\`empresa_id\`,\`item_id\`,\`status\`),
      CONSTRAINT \`fk_excesso_item\` FOREIGN KEY (\`empresa_id\`,\`item_id\`)
        REFERENCES \`item_recebimento\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
      CONSTRAINT \`fk_excesso_solicitante\` FOREIGN KEY (\`empresa_id\`,\`solicitada_por\`)
        REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
      CONSTRAINT \`fk_excesso_decisor\` FOREIGN KEY (\`empresa_id\`,\`decidida_por\`)
        REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
      CONSTRAINT \`chk_excesso_quantidade\` CHECK (\`quantidade\` > 0),
      CONSTRAINT \`chk_excesso_status\` CHECK (\`status\` IN ('solicitada','marcada_para_entrega','rejeitada')),
      CONSTRAINT \`chk_excesso_decisao\` CHECK (
        (\`status\` = 'solicitada' AND \`decidida_por\` IS NULL AND \`motivo_decisao\` IS NULL AND \`decidida_em\` IS NULL)
        OR (\`status\` IN ('marcada_para_entrega','rejeitada') AND \`decidida_por\` IS NOT NULL AND \`motivo_decisao\` IS NOT NULL AND \`decidida_em\` IS NOT NULL AND \`decidida_por\` <> \`solicitada_por\`)
      )
    ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await knex.raw(`INSERT IGNORE INTO \`permissao\` (\`codigo\`,\`descricao\`) VALUES
    ('wms.excesso.solicitar','Solicitar destinação de excesso de recebimento'),
    ('wms.excesso.decidir','Decidir marcação de excesso para entrega')`);
}

export async function down(knex) {
  await knex.raw('DROP TABLE `solicitacao_excesso_recebimento`');
  await knex.raw("DELETE pp FROM `perfil_permissao` pp JOIN `permissao` p ON p.id = pp.permissao_id WHERE p.codigo IN ('wms.excesso.solicitar','wms.excesso.decidir')");
  await knex('permissao').whereIn('codigo', ['wms.excesso.solicitar','wms.excesso.decidir']).delete();
}
