const TABLES = [
  'evento_autenticacao', 'auth_login_limiter', 'sessao_usuario', 'usuario_depositante',
  'perfil_permissao', 'usuario_perfil', 'permissao', 'perfil', 'usuario',
];

export async function up(knex) {
  await knex.raw(`CREATE TABLE \`usuario\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL,
    \`nome\` VARCHAR(255) NOT NULL, \`email\` VARCHAR(254) NOT NULL,
    \`email_normalizado\` VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    \`senha_hash\` VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    \`troca_senha_obrigatoria\` TINYINT(1) NOT NULL DEFAULT 0, \`ultimo_login_em\` DATETIME(3) NULL,
    \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    \`updated_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_usuario_empresa_id\` (\`empresa_id\`,\`id\`),
    UNIQUE KEY \`uq_usuario_empresa_email\` (\`empresa_id\`,\`email_normalizado\`),
    CONSTRAINT \`fk_usuario_empresa\` FOREIGN KEY (\`empresa_id\`) REFERENCES \`empresa\` (\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_usuario_status\` CHECK (\`status\` IN ('ativo','inativo')),
    CONSTRAINT \`chk_usuario_troca_senha\` CHECK (\`troca_senha_obrigatoria\` IN (0,1))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await knex.raw(`CREATE TABLE \`perfil\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL,
    \`nome\` VARCHAR(80) NOT NULL, \`descricao\` VARCHAR(255) NULL,
    \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_perfil_empresa_nome\` (\`empresa_id\`,\`nome\`),
    UNIQUE KEY \`uq_perfil_empresa_id\` (\`empresa_id\`,\`id\`),
    CONSTRAINT \`fk_perfil_empresa\` FOREIGN KEY (\`empresa_id\`) REFERENCES \`empresa\` (\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_perfil_status\` CHECK (\`status\` IN ('ativo','inativo'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await knex.raw(`CREATE TABLE \`permissao\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`codigo\` VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    \`descricao\` VARCHAR(255) NOT NULL, \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_permissao_codigo\` (\`codigo\`),
    CONSTRAINT \`chk_permissao_status\` CHECK (\`status\` IN ('ativo','inativo'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await knex.raw(`INSERT INTO \`permissao\` (\`codigo\`,\`descricao\`) VALUES ('usuarios.gerenciar','Criar usuários e redefinir suas senhas')`);

  await knex.raw(`CREATE TABLE \`usuario_perfil\` (
    \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`usuario_id\` BIGINT UNSIGNED NOT NULL,
    \`perfil_id\` BIGINT UNSIGNED NOT NULL, \`atribuido_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`usuario_id\`,\`perfil_id\`), KEY \`ix_usuario_perfil_perfil\` (\`empresa_id\`,\`perfil_id\`),
    CONSTRAINT \`fk_usuario_perfil_usuario\` FOREIGN KEY (\`empresa_id\`,\`usuario_id\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_usuario_perfil_perfil\` FOREIGN KEY (\`empresa_id\`,\`perfil_id\`) REFERENCES \`perfil\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await knex.raw(`CREATE TABLE \`perfil_permissao\` (
    \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`perfil_id\` BIGINT UNSIGNED NOT NULL,
    \`permissao_id\` BIGINT UNSIGNED NOT NULL, \`atribuido_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`perfil_id\`,\`permissao_id\`), KEY \`ix_perfil_permissao_permissao\` (\`permissao_id\`),
    CONSTRAINT \`fk_perfil_perm_perfil\` FOREIGN KEY (\`empresa_id\`,\`perfil_id\`) REFERENCES \`perfil\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_perfil_perm_permissao\` FOREIGN KEY (\`permissao_id\`) REFERENCES \`permissao\` (\`id\`) ON DELETE RESTRICT
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await knex.raw(`CREATE TABLE \`usuario_depositante\` (
    \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`usuario_id\` BIGINT UNSIGNED NOT NULL,
    \`depositante_id\` BIGINT UNSIGNED NOT NULL, \`status\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    \`concedido_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`revogado_em\` DATETIME(3) NULL,
    PRIMARY KEY (\`usuario_id\`,\`depositante_id\`), KEY \`ix_usuario_depositante_depositante\` (\`empresa_id\`,\`depositante_id\`),
    CONSTRAINT \`fk_usuario_dep_usuario\` FOREIGN KEY (\`empresa_id\`,\`usuario_id\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_usuario_dep_depositante\` FOREIGN KEY (\`empresa_id\`,\`depositante_id\`) REFERENCES \`depositante\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_usuario_dep_status\` CHECK (\`status\` IN ('ativo','inativo')),
    CONSTRAINT \`chk_usuario_dep_dates\` CHECK ((\`status\` = 'ativo' AND \`revogado_em\` IS NULL) OR (\`status\` = 'inativo' AND \`revogado_em\` IS NOT NULL))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await knex.raw(`CREATE TABLE \`sessao_usuario\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NOT NULL, \`usuario_id\` BIGINT UNSIGNED NOT NULL,
    \`token_hash\` BINARY(32) NOT NULL, \`rotulo_dispositivo\` VARCHAR(100) NULL,
    \`criada_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`last_seen_at\` DATETIME(3) NOT NULL,
    \`expira_inatividade_em\` DATETIME(3) NOT NULL, \`expira_absoluta_em\` DATETIME(3) NOT NULL,
    \`revogada_em\` DATETIME(3) NULL, \`revogada_por_usuario_id\` BIGINT UNSIGNED NULL,
    \`motivo_revogacao\` VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NULL,
    PRIMARY KEY (\`id\`), UNIQUE KEY \`uq_sessao_token_hash\` (\`token_hash\`),
    UNIQUE KEY \`uq_sessao_empresa_id\` (\`empresa_id\`,\`id\`),
    KEY \`ix_sessao_usuario_expira\` (\`empresa_id\`,\`usuario_id\`,\`revogada_em\`,\`expira_absoluta_em\`),
    CONSTRAINT \`fk_sessao_usuario\` FOREIGN KEY (\`empresa_id\`,\`usuario_id\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_sessao_revogada_por\` FOREIGN KEY (\`empresa_id\`,\`revogada_por_usuario_id\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_sessao_expiracao\` CHECK (\`expira_inatividade_em\` <= \`expira_absoluta_em\`),
    CONSTRAINT \`chk_sessao_revogacao\` CHECK ((\`revogada_em\` IS NULL AND \`motivo_revogacao\` IS NULL) OR (\`revogada_em\` IS NOT NULL AND \`motivo_revogacao\` IS NOT NULL AND \`motivo_revogacao\` IN ('logout','senha_alterada','administrativa','limite_dispositivos','usuario_inativo')))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await knex.raw(`CREATE TABLE \`auth_login_limiter\` (
    \`escopo\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    \`chave_hash\` BINARY(32) NOT NULL, \`tentativas\` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    \`janela_inicio\` DATETIME(3) NOT NULL, \`bloqueado_ate\` DATETIME(3) NULL,
    \`atualizado_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`escopo\`,\`chave_hash\`), KEY \`ix_auth_limiter_updated\` (\`atualizado_em\`),
    CONSTRAINT \`chk_auth_limiter_scope\` CHECK (\`escopo\` IN ('conta','ip')),
    CONSTRAINT \`chk_auth_limiter_attempts\` CHECK (\`tentativas\` >= 0)
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  await knex.raw(`CREATE TABLE \`evento_autenticacao\` (
    \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, \`empresa_id\` BIGINT UNSIGNED NULL,
    \`usuario_id\` BIGINT UNSIGNED NULL, \`alvo_usuario_id\` BIGINT UNSIGNED NULL, \`sessao_id\` BIGINT UNSIGNED NULL,
    \`acao\` VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    \`resultado\` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    \`login_fingerprint\` BINARY(32) NULL, \`request_id\` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    \`ocorreu_em\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (\`id\`), KEY \`ix_evento_auth_empresa_data\` (\`empresa_id\`,\`ocorreu_em\`),
    KEY \`ix_evento_auth_usuario_data\` (\`usuario_id\`,\`ocorreu_em\`), KEY \`ix_evento_auth_alvo_data\` (\`alvo_usuario_id\`,\`ocorreu_em\`), KEY \`ix_evento_auth_sessao\` (\`sessao_id\`),
    CONSTRAINT \`fk_evento_auth_empresa\` FOREIGN KEY (\`empresa_id\`) REFERENCES \`empresa\` (\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_evento_auth_usuario\` FOREIGN KEY (\`empresa_id\`,\`usuario_id\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_evento_auth_alvo\` FOREIGN KEY (\`empresa_id\`,\`alvo_usuario_id\`) REFERENCES \`usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`fk_evento_auth_sessao\` FOREIGN KEY (\`empresa_id\`,\`sessao_id\`) REFERENCES \`sessao_usuario\` (\`empresa_id\`,\`id\`) ON DELETE RESTRICT,
    CONSTRAINT \`chk_evento_auth_refs\` CHECK ((\`usuario_id\` IS NULL OR \`empresa_id\` IS NOT NULL) AND (\`alvo_usuario_id\` IS NULL OR \`empresa_id\` IS NOT NULL) AND (\`sessao_id\` IS NULL OR \`empresa_id\` IS NOT NULL)),
    CONSTRAINT \`chk_evento_auth_action\` CHECK (\`acao\` IN ('login','logout','senha_alterada','senha_redefinida','sessao_revogada','usuario_criado','usuario_desativado')),
    CONSTRAINT \`chk_evento_auth_result\` CHECK (\`resultado\` IN ('sucesso','falha','rejeitado'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}

export async function down(knex) {
  for (const table of TABLES) await knex.raw(`DROP TABLE \`${table}\``);
}
