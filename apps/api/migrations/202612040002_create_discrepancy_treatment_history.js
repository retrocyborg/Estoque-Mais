export async function up(knex) {
  await knex.raw(`CREATE TABLE \`tratativa_divergencia_recebimento\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`empresa_id\` BIGINT UNSIGNED NOT NULL,
    \`divergencia_id\` BIGINT UNSIGNED NOT NULL,
    \`tipo_evento\` VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    \`observacao\` VARCHAR(1000) NULL,
    \`referencia_evidencia\` VARCHAR(512) NULL,
    \`representante_depositante\` VARCHAR(160) NULL,
    \`decisao_depositante\` VARCHAR(1000) NULL,
    \`decisao_recebida_em\` DATETIME(3) NULL,
    \`registrada_por\` BIGINT UNSIGNED NOT NULL,
    \`registrada_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`),
    KEY \`ix_tratativa_divergencia\` (\`empresa_id\`,\`divergencia_id\`,\`registrada_em\`),
    CONSTRAINT \`fk_tratativa_divergencia\` FOREIGN KEY (\`empresa_id\`,\`divergencia_id\`) REFERENCES \`divergencia_recebimento\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_tratativa_usuario\` FOREIGN KEY (\`empresa_id\`,\`registrada_por\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_tratativa_tipo\` CHECK (\`tipo_evento\` IN ('contato_depositante','aguardando_retorno','decisao_depositante')),
    CONSTRAINT \`chk_tratativa_decisao\` CHECK ((\`tipo_evento\` = 'decisao_depositante' AND \`representante_depositante\` IS NOT NULL AND \`decisao_depositante\` IS NOT NULL AND \`decisao_recebida_em\` IS NOT NULL) OR (\`tipo_evento\` <> 'decisao_depositante' AND \`representante_depositante\` IS NULL AND \`decisao_depositante\` IS NULL AND \`decisao_recebida_em\` IS NULL))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`INSERT IGNORE INTO \`permissao\` (\`codigo\`,\`descricao\`) VALUES
    ('wms.divergencia.registrar_decisao','Registrar decisão recebida do depositante em divergência')`);
}

export async function down(knex) {
  await knex.raw('DROP TABLE `tratativa_divergencia_recebimento`');
  await knex.raw("DELETE pp FROM `perfil_permissao` pp JOIN `permissao` p ON p.id = pp.permissao_id WHERE p.codigo = 'wms.divergencia.registrar_decisao'");
  await knex('permissao').where({ codigo: 'wms.divergencia.registrar_decisao' }).delete();
}
