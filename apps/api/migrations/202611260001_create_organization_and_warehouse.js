const TABLES = [
  'endereco', 'area', 'depositante_armazem', 'armazem', 'depositante_cliente', 'cliente', 'depositante',
];

async function create(knex, sql) { await knex.raw(sql); }

export async function up(knex) {
  await create(knex, `CREATE TABLE \`depositante\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`empresa_id\` BIGINT UNSIGNED NOT NULL,
    \`razao_social\` VARCHAR(255) NOT NULL,
    \`nome_fantasia\` VARCHAR(255) NULL,
    \`documento\` VARCHAR(14) CHARACTER SET ascii COLLATE ascii_bin NULL,
    \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    \`documento_ativo\` VARCHAR(14) CHARACTER SET ascii COLLATE ascii_bin GENERATED ALWAYS AS (CASE WHEN \`status\` = 'ativo' THEN \`documento\` ELSE NULL END) STORED,
    \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_depositante_empresa_id\` (\`empresa_id\`, \`id\`),
    UNIQUE KEY \`uq_depositante_documento_ativo\` (\`empresa_id\`, \`documento_ativo\`),
    CONSTRAINT \`fk_depositante_empresa\` FOREIGN KEY (\`empresa_id\`) REFERENCES \`empresa\` (\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_depositante_status\` CHECK (\`status\` IN ('ativo','inativo')),
    CONSTRAINT \`chk_depositante_documento\` CHECK (\`documento\` IS NULL OR \`documento\` REGEXP '^[0-9]{11}([0-9]{3})?$')
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await create(knex, `CREATE TABLE \`cliente\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL,
    \`razao_social\` VARCHAR(255) NOT NULL, \`nome_fantasia\` VARCHAR(255) NULL,
    \`documento\` VARCHAR(14) CHARACTER SET ascii COLLATE ascii_bin NULL,
    \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    \`documento_ativo\` VARCHAR(14) CHARACTER SET ascii COLLATE ascii_bin GENERATED ALWAYS AS (CASE WHEN \`status\` = 'ativo' THEN \`documento\` ELSE NULL END) STORED,
    \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_cliente_empresa_id\` (\`empresa_id\`,\`id\`), UNIQUE KEY \`uq_cliente_documento_ativo\` (\`empresa_id\`,\`documento_ativo\`),
    CONSTRAINT \`fk_cliente_empresa\` FOREIGN KEY (\`empresa_id\`) REFERENCES \`empresa\` (\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_cliente_status\` CHECK (\`status\` IN ('ativo','inativo')),
    CONSTRAINT \`chk_cliente_documento\` CHECK (\`documento\` IS NULL OR \`documento\` REGEXP '^[0-9]{11}([0-9]{3})?$')
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await create(knex, `CREATE TABLE \`depositante_cliente\` (
    \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`depositante_id\` BIGINT UNSIGNED NOT NULL, \`cliente_id\` BIGINT UNSIGNED NOT NULL,
    \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    \`ativado_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`desativado_em\` DATETIME(3) NULL,
    PRIMARY KEY (\`depositante_id\`,\`cliente_id\`), KEY \`ix_depositante_cliente_cliente\` (\`cliente_id\`),
    CONSTRAINT \`fk_depcli_depositante\` FOREIGN KEY (\`empresa_id\`,\`depositante_id\`) REFERENCES \`depositante\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_depcli_cliente\` FOREIGN KEY (\`empresa_id\`,\`cliente_id\`) REFERENCES \`cliente\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_depcli_status\` CHECK (\`status\` IN ('ativo','inativo')),
    CONSTRAINT \`chk_depcli_dates\` CHECK ((\`status\` = 'ativo' AND \`desativado_em\` IS NULL) OR (\`status\` = 'inativo' AND \`desativado_em\` IS NOT NULL))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await create(knex, `CREATE TABLE \`armazem\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL,
    \`codigo\` VARCHAR(64) NOT NULL, \`nome\` VARCHAR(255) NOT NULL, \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_armazem_empresa_codigo\` (\`empresa_id\`,\`codigo\`), UNIQUE KEY \`uq_armazem_empresa_id\` (\`empresa_id\`,\`id\`),
    CONSTRAINT \`fk_armazem_empresa\` FOREIGN KEY (\`empresa_id\`) REFERENCES \`empresa\` (\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_armazem_status\` CHECK (\`status\` IN ('ativo','inativo'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await create(knex, `CREATE TABLE \`depositante_armazem\` (
    \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`depositante_id\` BIGINT UNSIGNED NOT NULL, \`armazem_id\` BIGINT UNSIGNED NOT NULL,
    \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo', \`inicio_operacao\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`fim_operacao\` DATETIME(3) NULL,
    PRIMARY KEY (\`depositante_id\`,\`armazem_id\`), KEY \`ix_deparmazem_armazem\` (\`armazem_id\`),
    CONSTRAINT \`fk_deparmazem_depositante\` FOREIGN KEY (\`empresa_id\`,\`depositante_id\`) REFERENCES \`depositante\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_deparmazem_armazem\` FOREIGN KEY (\`empresa_id\`,\`armazem_id\`) REFERENCES \`armazem\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_deparmazem_status\` CHECK (\`status\` IN ('ativo','inativo')),
    CONSTRAINT \`chk_deparmazem_dates\` CHECK ((\`status\` = 'ativo' AND \`fim_operacao\` IS NULL) OR (\`status\` = 'inativo' AND \`fim_operacao\` IS NOT NULL))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await create(knex, `CREATE TABLE \`area\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`armazem_id\` BIGINT UNSIGNED NOT NULL, \`codigo\` VARCHAR(64) NOT NULL, \`nome\` VARCHAR(255) NOT NULL,
    \`tipo\` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_area_armazem_codigo\` (\`armazem_id\`,\`codigo\`), UNIQUE KEY \`uq_area_armazem_id\` (\`armazem_id\`,\`id\`),
    CONSTRAINT \`fk_area_armazem\` FOREIGN KEY (\`armazem_id\`) REFERENCES \`armazem\` (\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_area_tipo\` CHECK (\`tipo\` IN ('recebimento','armazenagem','separacao','expedicao','quarentena','outro')),
    CONSTRAINT \`chk_area_status\` CHECK (\`status\` IN ('ativo','inativo'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await create(knex, `CREATE TABLE \`endereco\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`armazem_id\` BIGINT UNSIGNED NOT NULL, \`area_id\` BIGINT UNSIGNED NOT NULL,
    \`codigo\` VARCHAR(64) NOT NULL, \`tipo\` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'posicao', \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    \`limite_capacidade\` DECIMAL(18,3) NULL, \`unidade_capacidade\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NULL,
    \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_endereco_armazem_codigo\` (\`armazem_id\`,\`codigo\`), UNIQUE KEY \`uq_endereco_armazem_id\` (\`armazem_id\`,\`id\`), KEY \`ix_endereco_area\` (\`area_id\`),
    CONSTRAINT \`fk_endereco_area\` FOREIGN KEY (\`armazem_id\`,\`area_id\`) REFERENCES \`area\` (\`armazem_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_endereco_tipo\` CHECK (\`tipo\` IN ('posicao','recebimento','separacao','expedicao','virtual')),
    CONSTRAINT \`chk_endereco_status\` CHECK (\`status\` IN ('ativo','inativo')),
    CONSTRAINT \`chk_endereco_capacidade\` CHECK ((\`limite_capacidade\` IS NULL AND \`unidade_capacidade\` IS NULL) OR (\`limite_capacidade\` > 0 AND \`unidade_capacidade\` IS NOT NULL))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}

export async function down(knex) {
  for (const table of TABLES) await knex.raw(`DROP TABLE \`${table}\``);
}
