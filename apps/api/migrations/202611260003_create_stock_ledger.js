const TABLES = ['movimento_estoque_item', 'movimento_estoque', 'saldo_estoque'];

export async function up(knex) {
  await knex.raw(`CREATE TABLE \`saldo_estoque\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`depositante_id\` BIGINT UNSIGNED NOT NULL,
    \`armazem_id\` BIGINT UNSIGNED NOT NULL, \`endereco_id\` BIGINT UNSIGNED NOT NULL, \`produto_id\` BIGINT UNSIGNED NOT NULL,
    \`lote_id\` BIGINT UNSIGNED NULL, \`serie_id\` BIGINT UNSIGNED NULL,
    \`lote_chave\` BIGINT UNSIGNED GENERATED ALWAYS AS (COALESCE(\`lote_id\`,0)) STORED,
    \`serie_chave\` BIGINT UNSIGNED GENERATED ALWAYS AS (COALESCE(\`serie_id\`,0)) STORED,
    \`condicao\` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'disponivel',
    \`quantidade_fisica\` DECIMAL(18,3) NOT NULL DEFAULT 0, \`versao\` BIGINT UNSIGNED NOT NULL DEFAULT 0,
    \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_saldo_posicao\` (\`depositante_id\`,\`endereco_id\`,\`produto_id\`,\`lote_chave\`,\`serie_chave\`,\`condicao\`),
    UNIQUE KEY \`uq_saldo_empresa_id\` (\`empresa_id\`,\`id\`), KEY \`ix_saldo_consulta\` (\`empresa_id\`,\`depositante_id\`,\`produto_id\`,\`armazem_id\`),
    CONSTRAINT \`fk_saldo_deparmazem\` FOREIGN KEY (\`depositante_id\`,\`armazem_id\`) REFERENCES \`depositante_armazem\` (\`depositante_id\`,\`armazem_id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_saldo_endereco\` FOREIGN KEY (\`armazem_id\`,\`endereco_id\`) REFERENCES \`endereco\` (\`armazem_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_saldo_produto\` FOREIGN KEY (\`empresa_id\`,\`depositante_id\`,\`produto_id\`) REFERENCES \`produto\` (\`empresa_id\`,\`depositante_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_saldo_lote\` FOREIGN KEY (\`produto_id\`,\`lote_id\`) REFERENCES \`lote\` (\`produto_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_saldo_serie\` FOREIGN KEY (\`produto_id\`,\`lote_id\`,\`serie_id\`) REFERENCES \`numero_serie\` (\`produto_id\`,\`lote_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_saldo_condicao\` CHECK (\`condicao\` IN ('disponivel','quarentena','avariado','vencido','outro')),
    CONSTRAINT \`chk_saldo_quantidade\` CHECK (\`quantidade_fisica\` >= 0),
    CONSTRAINT \`chk_saldo_serie_lote\` CHECK (\`serie_id\` IS NULL OR \`lote_id\` IS NOT NULL)
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`CREATE TABLE \`movimento_estoque\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL,
    \`tipo\` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, \`operacao_id\` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    \`payload_sha256\` BINARY(32) NOT NULL, \`origem_tipo\` VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    \`origem_id\` BIGINT UNSIGNED NULL, \`ator_usuario_id\` BIGINT UNSIGNED NULL, \`motivo\` VARCHAR(1000) NULL,
    \`criado_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_movimento_operacao\` (\`empresa_id\`,\`tipo\`,\`operacao_id\`),
    UNIQUE KEY \`uq_movimento_empresa_id\` (\`empresa_id\`,\`id\`), KEY \`ix_movimento_origem\` (\`origem_tipo\`,\`origem_id\`), KEY \`ix_movimento_empresa_data\` (\`empresa_id\`,\`criado_em\`),
    CONSTRAINT \`fk_movimento_empresa\` FOREIGN KEY (\`empresa_id\`) REFERENCES \`empresa\` (\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_movimento_tipo\` CHECK (\`tipo\` IN ('abertura','entrada','saida','transferencia','ajuste','devolucao')),
    CONSTRAINT \`chk_movimento_origem_tipo\` CHECK (\`origem_tipo\` IN ('carga_inicial','recebimento','putaway','pedido_saida','expedicao','inventario','devolucao','operacao_manual'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`CREATE TABLE \`movimento_estoque_item\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL,
    \`movimento_id\` BIGINT UNSIGNED NOT NULL, \`saldo_id\` BIGINT UNSIGNED NOT NULL,
    \`direcao\` VARCHAR(8) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, \`quantidade\` DECIMAL(18,3) NOT NULL,
    \`unidade\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_mov_item_empresa_id\` (\`empresa_id\`,\`id\`),
    UNIQUE KEY \`uq_mov_item_perna\` (\`movimento_id\`,\`saldo_id\`,\`direcao\`), KEY \`ix_mov_item_saldo_mov\` (\`saldo_id\`,\`movimento_id\`),
    CONSTRAINT \`fk_mov_item_movimento\` FOREIGN KEY (\`empresa_id\`,\`movimento_id\`) REFERENCES \`movimento_estoque\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_mov_item_saldo\` FOREIGN KEY (\`empresa_id\`,\`saldo_id\`) REFERENCES \`saldo_estoque\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_mov_item_direcao\` CHECK (\`direcao\` IN ('entrada','saida')),
    CONSTRAINT \`chk_mov_item_quantidade\` CHECK (\`quantidade\` > 0)
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}

export async function down(knex) {
  for (const table of TABLES) await knex.raw(`DROP TABLE \`${table}\``);
}
