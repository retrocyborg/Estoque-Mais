const TABLES = ['numero_serie', 'lote', 'codigo_barras', 'produto_excecao_lote', 'produto'];

export async function up(knex) {
  await knex.raw(`CREATE TABLE \`produto\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`depositante_id\` BIGINT UNSIGNED NOT NULL,
    \`sku\` VARCHAR(64) NOT NULL, \`descricao\` VARCHAR(255) NOT NULL, \`unidade_base\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    \`controla_serie\` TINYINT(1) NOT NULL DEFAULT 0, \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_produto_depositante_sku\` (\`depositante_id\`,\`sku\`), UNIQUE KEY \`uq_produto_empresa_dep_id\` (\`empresa_id\`,\`depositante_id\`,\`id\`),
    CONSTRAINT \`fk_produto_depositante\` FOREIGN KEY (\`empresa_id\`,\`depositante_id\`) REFERENCES \`depositante\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_produto_serie\` CHECK (\`controla_serie\` IN (0,1)), CONSTRAINT \`chk_produto_status\` CHECK (\`status\` IN ('ativo','inativo'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`CREATE TABLE \`produto_excecao_lote\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`produto_id\` BIGINT UNSIGNED NOT NULL, \`motivo\` VARCHAR(1000) NOT NULL,
    \`solicitante_id\` BIGINT UNSIGNED NULL, \`aprovador_id\` BIGINT UNSIGNED NULL, \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativa',
    \`solicitada_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`decidida_em\` DATETIME(3) NULL,
    \`ativa_produto_id\` BIGINT UNSIGNED GENERATED ALWAYS AS (CASE WHEN \`status\` = 'ativa' THEN \`produto_id\` ELSE NULL END) STORED,
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_excecao_lote_ativa\` (\`ativa_produto_id\`), KEY \`ix_excecao_produto\` (\`produto_id\`),
    CONSTRAINT \`fk_excecao_produto\` FOREIGN KEY (\`produto_id\`) REFERENCES \`produto\` (\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_excecao_status\` CHECK (\`status\` IN ('pendente','ativa','revogada','rejeitada')),
    CONSTRAINT \`chk_excecao_aprovacao\` CHECK ((\`status\` IN ('pendente','rejeitada') AND \`aprovador_id\` IS NULL) OR (\`status\` IN ('ativa','revogada') AND \`aprovador_id\` IS NOT NULL)),
    CONSTRAINT \`chk_excecao_decisor\` CHECK (\`solicitante_id\` IS NULL OR \`aprovador_id\` IS NULL OR \`solicitante_id\` <> \`aprovador_id\`)
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`CREATE TABLE \`codigo_barras\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`depositante_id\` BIGINT UNSIGNED NOT NULL, \`produto_id\` BIGINT UNSIGNED NOT NULL,
    \`codigo\` VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, \`tipo\` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'produto', \`principal\` TINYINT(1) NOT NULL DEFAULT 0,
    \`principal_produto_id\` BIGINT UNSIGNED GENERATED ALWAYS AS (CASE WHEN \`principal\` = 1 THEN \`produto_id\` ELSE NULL END) STORED,
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_codigo_barras_depositante\` (\`depositante_id\`,\`codigo\`), UNIQUE KEY \`uq_codigo_barras_principal\` (\`principal_produto_id\`), KEY \`ix_codigo_barras_produto\` (\`empresa_id\`,\`depositante_id\`,\`produto_id\`),
    CONSTRAINT \`fk_codbar_produto\` FOREIGN KEY (\`empresa_id\`,\`depositante_id\`,\`produto_id\`) REFERENCES \`produto\` (\`empresa_id\`,\`depositante_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_codigo_barras_principal\` CHECK (\`principal\` IN (0,1)), CONSTRAINT \`chk_codigo_barras_tipo\` CHECK (\`tipo\` IN ('produto','embalagem','unidade_logistica'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`CREATE TABLE \`lote\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`depositante_id\` BIGINT UNSIGNED NOT NULL, \`produto_id\` BIGINT UNSIGNED NOT NULL,
    \`codigo\` VARCHAR(64) NOT NULL, \`fabricado_em\` DATE NULL, \`valido_ate\` DATE NULL, \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_lote_produto_codigo\` (\`produto_id\`,\`codigo\`), UNIQUE KEY \`uq_lote_produto_id\` (\`produto_id\`,\`id\`),
    CONSTRAINT \`fk_lote_produto\` FOREIGN KEY (\`empresa_id\`,\`depositante_id\`,\`produto_id\`) REFERENCES \`produto\` (\`empresa_id\`,\`depositante_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_lote_status\` CHECK (\`status\` IN ('ativo','inativo')), CONSTRAINT \`chk_lote_datas\` CHECK (\`fabricado_em\` IS NULL OR \`valido_ate\` IS NULL OR \`valido_ate\` >= \`fabricado_em\`)
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`CREATE TABLE \`numero_serie\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`depositante_id\` BIGINT UNSIGNED NOT NULL, \`produto_id\` BIGINT UNSIGNED NOT NULL,
    \`lote_id\` BIGINT UNSIGNED NOT NULL, \`codigo\` VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_serie_produto_codigo\` (\`produto_id\`,\`codigo\`), UNIQUE KEY \`uq_serie_produto_lote_id\` (\`produto_id\`,\`lote_id\`,\`id\`), KEY \`ix_serie_lote\` (\`produto_id\`,\`lote_id\`),
    CONSTRAINT \`fk_serie_produto\` FOREIGN KEY (\`empresa_id\`,\`depositante_id\`,\`produto_id\`) REFERENCES \`produto\` (\`empresa_id\`,\`depositante_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_serie_lote\` FOREIGN KEY (\`produto_id\`,\`lote_id\`) REFERENCES \`lote\` (\`produto_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_serie_status\` CHECK (\`status\` IN ('ativo','inativo','expedido','devolvido'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}

export async function down(knex) {
  for (const table of TABLES) await knex.raw(`DROP TABLE \`${table}\``);
}
