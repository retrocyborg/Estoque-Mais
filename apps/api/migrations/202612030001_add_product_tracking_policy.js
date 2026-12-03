export async function up(knex) {
  await knex.raw(`
    ALTER TABLE \`produto\`
      ADD COLUMN \`controla_lote\` TINYINT(1) NOT NULL DEFAULT 1 AFTER \`unidade_base\`,
      ADD COLUMN \`controla_validade\` TINYINT(1) NOT NULL DEFAULT 0 AFTER \`controla_lote\`,
      ADD CONSTRAINT \`chk_produto_controles\`
        CHECK (\`controla_lote\` IN (0,1) AND \`controla_validade\` IN (0,1))
  `);
}

export async function down(knex) {
  await knex.raw(`
    ALTER TABLE \`produto\`
      DROP CHECK \`chk_produto_controles\`,
      DROP COLUMN \`controla_validade\`,
      DROP COLUMN \`controla_lote\`
  `);
}
