-- Estoque Mais: schema export generated from versioned migrations.
-- DDL only; no application data or seed data is included.
-- Target: MySQL 8.0.16+.
-- Creates/selects the target schema; it does not drop existing objects.
SET NAMES utf8mb4;
SET time_zone = '+00:00';
CREATE DATABASE IF NOT EXISTS `estoque_mais_dev` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `estoque_mais_dev`;

-- Migration: 202611250001_create_empresa.js;

CREATE TABLE `empresa` (
      `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      `razao_social` VARCHAR(255) NOT NULL,
      `nome_fantasia` VARCHAR(255) NULL,
      `cnpj` CHAR(14) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
      `cnpj_ativo` CHAR(14) CHARACTER SET ascii COLLATE ascii_bin
        GENERATED ALWAYS AS (CASE WHEN `status` = 'ativo' THEN `cnpj` ELSE NULL END) STORED,
      `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (`id`),
      CONSTRAINT `chk_empresa_status`
        CHECK (`status` IN ('ativo', 'inativo')),
      CONSTRAINT `chk_empresa_cnpj`
        CHECK (`cnpj` REGEXP '^[0-9]{14}$'),
      UNIQUE KEY `uq_empresa_cnpj_ativo` (`cnpj_ativo`)
    ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Migration: 202611260001_create_organization_and_warehouse.js;

CREATE TABLE `depositante` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `empresa_id` BIGINT UNSIGNED NOT NULL,
    `razao_social` VARCHAR(255) NOT NULL,
    `nome_fantasia` VARCHAR(255) NULL,
    `documento` VARCHAR(14) CHARACTER SET ascii COLLATE ascii_bin NULL,
    `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    `documento_ativo` VARCHAR(14) CHARACTER SET ascii COLLATE ascii_bin GENERATED ALWAYS AS (CASE WHEN `status` = 'ativo' THEN `documento` ELSE NULL END) STORED,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`), UNIQUE KEY `uq_depositante_empresa_id` (`empresa_id`, `id`),
    UNIQUE KEY `uq_depositante_documento_ativo` (`empresa_id`, `documento_ativo`),
    CONSTRAINT `fk_depositante_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresa` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_depositante_status` CHECK (`status` IN ('ativo','inativo')),
    CONSTRAINT `chk_depositante_documento` CHECK (`documento` IS NULL OR `documento` REGEXP '^[0-9]{11}([0-9]{3})?$')
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `cliente` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `empresa_id` BIGINT UNSIGNED NOT NULL,
    `razao_social` VARCHAR(255) NOT NULL, `nome_fantasia` VARCHAR(255) NULL,
    `documento` VARCHAR(14) CHARACTER SET ascii COLLATE ascii_bin NULL,
    `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    `documento_ativo` VARCHAR(14) CHARACTER SET ascii COLLATE ascii_bin GENERATED ALWAYS AS (CASE WHEN `status` = 'ativo' THEN `documento` ELSE NULL END) STORED,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`), UNIQUE KEY `uq_cliente_empresa_id` (`empresa_id`,`id`), UNIQUE KEY `uq_cliente_documento_ativo` (`empresa_id`,`documento_ativo`),
    CONSTRAINT `fk_cliente_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresa` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_cliente_status` CHECK (`status` IN ('ativo','inativo')),
    CONSTRAINT `chk_cliente_documento` CHECK (`documento` IS NULL OR `documento` REGEXP '^[0-9]{11}([0-9]{3})?$')
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `depositante_cliente` (
    `empresa_id` BIGINT UNSIGNED NOT NULL, `depositante_id` BIGINT UNSIGNED NOT NULL, `cliente_id` BIGINT UNSIGNED NOT NULL,
    `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    `ativado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `desativado_em` DATETIME(3) NULL,
    PRIMARY KEY (`depositante_id`,`cliente_id`), KEY `ix_depositante_cliente_cliente` (`cliente_id`),
    CONSTRAINT `fk_depcli_depositante` FOREIGN KEY (`empresa_id`,`depositante_id`) REFERENCES `depositante` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_depcli_cliente` FOREIGN KEY (`empresa_id`,`cliente_id`) REFERENCES `cliente` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_depcli_status` CHECK (`status` IN ('ativo','inativo')),
    CONSTRAINT `chk_depcli_dates` CHECK ((`status` = 'ativo' AND `desativado_em` IS NULL) OR (`status` = 'inativo' AND `desativado_em` IS NOT NULL))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `armazem` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `empresa_id` BIGINT UNSIGNED NOT NULL,
    `codigo` VARCHAR(64) NOT NULL, `nome` VARCHAR(255) NOT NULL, `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`), UNIQUE KEY `uq_armazem_empresa_codigo` (`empresa_id`,`codigo`), UNIQUE KEY `uq_armazem_empresa_id` (`empresa_id`,`id`),
    CONSTRAINT `fk_armazem_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresa` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_armazem_status` CHECK (`status` IN ('ativo','inativo'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `depositante_armazem` (
    `empresa_id` BIGINT UNSIGNED NOT NULL, `depositante_id` BIGINT UNSIGNED NOT NULL, `armazem_id` BIGINT UNSIGNED NOT NULL,
    `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo', `inicio_operacao` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `fim_operacao` DATETIME(3) NULL,
    PRIMARY KEY (`depositante_id`,`armazem_id`), KEY `ix_deparmazem_armazem` (`armazem_id`),
    CONSTRAINT `fk_deparmazem_depositante` FOREIGN KEY (`empresa_id`,`depositante_id`) REFERENCES `depositante` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_deparmazem_armazem` FOREIGN KEY (`empresa_id`,`armazem_id`) REFERENCES `armazem` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_deparmazem_status` CHECK (`status` IN ('ativo','inativo')),
    CONSTRAINT `chk_deparmazem_dates` CHECK ((`status` = 'ativo' AND `fim_operacao` IS NULL) OR (`status` = 'inativo' AND `fim_operacao` IS NOT NULL))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `area` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `armazem_id` BIGINT UNSIGNED NOT NULL, `codigo` VARCHAR(64) NOT NULL, `nome` VARCHAR(255) NOT NULL,
    `tipo` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`), UNIQUE KEY `uq_area_armazem_codigo` (`armazem_id`,`codigo`), UNIQUE KEY `uq_area_armazem_id` (`armazem_id`,`id`),
    CONSTRAINT `fk_area_armazem` FOREIGN KEY (`armazem_id`) REFERENCES `armazem` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_area_tipo` CHECK (`tipo` IN ('recebimento','armazenagem','separacao','expedicao','quarentena','outro')),
    CONSTRAINT `chk_area_status` CHECK (`status` IN ('ativo','inativo'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `endereco` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `armazem_id` BIGINT UNSIGNED NOT NULL, `area_id` BIGINT UNSIGNED NOT NULL,
    `codigo` VARCHAR(64) NOT NULL, `tipo` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'posicao', `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    `limite_capacidade` DECIMAL(18,3) NULL, `unidade_capacidade` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`), UNIQUE KEY `uq_endereco_armazem_codigo` (`armazem_id`,`codigo`), UNIQUE KEY `uq_endereco_armazem_id` (`armazem_id`,`id`), KEY `ix_endereco_area` (`area_id`),
    CONSTRAINT `fk_endereco_area` FOREIGN KEY (`armazem_id`,`area_id`) REFERENCES `area` (`armazem_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_endereco_tipo` CHECK (`tipo` IN ('posicao','recebimento','separacao','expedicao','virtual')),
    CONSTRAINT `chk_endereco_status` CHECK (`status` IN ('ativo','inativo')),
    CONSTRAINT `chk_endereco_capacidade` CHECK ((`limite_capacidade` IS NULL AND `unidade_capacidade` IS NULL) OR (`limite_capacidade` > 0 AND `unidade_capacidade` IS NOT NULL))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Migration: 202611260002_create_product_catalog.js;

CREATE TABLE `produto` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `empresa_id` BIGINT UNSIGNED NOT NULL, `depositante_id` BIGINT UNSIGNED NOT NULL,
    `sku` VARCHAR(64) NOT NULL, `descricao` VARCHAR(255) NOT NULL, `unidade_base` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `controla_serie` TINYINT(1) NOT NULL DEFAULT 0, `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`), UNIQUE KEY `uq_produto_depositante_sku` (`depositante_id`,`sku`), UNIQUE KEY `uq_produto_empresa_dep_id` (`empresa_id`,`depositante_id`,`id`),
    CONSTRAINT `fk_produto_depositante` FOREIGN KEY (`empresa_id`,`depositante_id`) REFERENCES `depositante` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_produto_serie` CHECK (`controla_serie` IN (0,1)), CONSTRAINT `chk_produto_status` CHECK (`status` IN ('ativo','inativo'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `produto_excecao_lote` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `produto_id` BIGINT UNSIGNED NOT NULL, `motivo` VARCHAR(1000) NOT NULL,
    `solicitante_id` BIGINT UNSIGNED NULL, `aprovador_id` BIGINT UNSIGNED NULL, `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativa',
    `solicitada_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `decidida_em` DATETIME(3) NULL,
    `ativa_produto_id` BIGINT UNSIGNED GENERATED ALWAYS AS (CASE WHEN `status` = 'ativa' THEN `produto_id` ELSE NULL END) STORED,
    PRIMARY KEY (`id`), UNIQUE KEY `uq_excecao_lote_ativa` (`ativa_produto_id`), KEY `ix_excecao_produto` (`produto_id`),
    CONSTRAINT `fk_excecao_produto` FOREIGN KEY (`produto_id`) REFERENCES `produto` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_excecao_status` CHECK (`status` IN ('pendente','ativa','revogada','rejeitada')),
    CONSTRAINT `chk_excecao_aprovacao` CHECK ((`status` IN ('pendente','rejeitada') AND `aprovador_id` IS NULL) OR (`status` IN ('ativa','revogada') AND `aprovador_id` IS NOT NULL)),
    CONSTRAINT `chk_excecao_decisor` CHECK (`solicitante_id` IS NULL OR `aprovador_id` IS NULL OR `solicitante_id` <> `aprovador_id`)
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `codigo_barras` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `empresa_id` BIGINT UNSIGNED NOT NULL, `depositante_id` BIGINT UNSIGNED NOT NULL, `produto_id` BIGINT UNSIGNED NOT NULL,
    `codigo` VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, `tipo` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'produto', `principal` TINYINT(1) NOT NULL DEFAULT 0,
    `principal_produto_id` BIGINT UNSIGNED GENERATED ALWAYS AS (CASE WHEN `principal` = 1 THEN `produto_id` ELSE NULL END) STORED,
    PRIMARY KEY (`id`), UNIQUE KEY `uq_codigo_barras_depositante` (`depositante_id`,`codigo`), UNIQUE KEY `uq_codigo_barras_principal` (`principal_produto_id`), KEY `ix_codigo_barras_produto` (`empresa_id`,`depositante_id`,`produto_id`),
    CONSTRAINT `fk_codbar_produto` FOREIGN KEY (`empresa_id`,`depositante_id`,`produto_id`) REFERENCES `produto` (`empresa_id`,`depositante_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_codigo_barras_principal` CHECK (`principal` IN (0,1)), CONSTRAINT `chk_codigo_barras_tipo` CHECK (`tipo` IN ('produto','embalagem','unidade_logistica'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `lote` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `empresa_id` BIGINT UNSIGNED NOT NULL, `depositante_id` BIGINT UNSIGNED NOT NULL, `produto_id` BIGINT UNSIGNED NOT NULL,
    `codigo` VARCHAR(64) NOT NULL, `fabricado_em` DATE NULL, `valido_ate` DATE NULL, `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    PRIMARY KEY (`id`), UNIQUE KEY `uq_lote_produto_codigo` (`produto_id`,`codigo`), UNIQUE KEY `uq_lote_produto_id` (`produto_id`,`id`),
    CONSTRAINT `fk_lote_produto` FOREIGN KEY (`empresa_id`,`depositante_id`,`produto_id`) REFERENCES `produto` (`empresa_id`,`depositante_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_lote_status` CHECK (`status` IN ('ativo','inativo')), CONSTRAINT `chk_lote_datas` CHECK (`fabricado_em` IS NULL OR `valido_ate` IS NULL OR `valido_ate` >= `fabricado_em`)
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `numero_serie` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `empresa_id` BIGINT UNSIGNED NOT NULL, `depositante_id` BIGINT UNSIGNED NOT NULL, `produto_id` BIGINT UNSIGNED NOT NULL,
    `lote_id` BIGINT UNSIGNED NOT NULL, `codigo` VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    PRIMARY KEY (`id`), UNIQUE KEY `uq_serie_produto_codigo` (`produto_id`,`codigo`), UNIQUE KEY `uq_serie_produto_lote_id` (`produto_id`,`lote_id`,`id`), KEY `ix_serie_lote` (`produto_id`,`lote_id`),
    CONSTRAINT `fk_serie_produto` FOREIGN KEY (`empresa_id`,`depositante_id`,`produto_id`) REFERENCES `produto` (`empresa_id`,`depositante_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_serie_lote` FOREIGN KEY (`produto_id`,`lote_id`) REFERENCES `lote` (`produto_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_serie_status` CHECK (`status` IN ('ativo','inativo','expedido','devolvido'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Migration: 202611260003_create_stock_ledger.js;

CREATE TABLE `saldo_estoque` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `empresa_id` BIGINT UNSIGNED NOT NULL, `depositante_id` BIGINT UNSIGNED NOT NULL,
    `armazem_id` BIGINT UNSIGNED NOT NULL, `endereco_id` BIGINT UNSIGNED NOT NULL, `produto_id` BIGINT UNSIGNED NOT NULL,
    `lote_id` BIGINT UNSIGNED NULL, `serie_id` BIGINT UNSIGNED NULL,
    `lote_chave` BIGINT UNSIGNED GENERATED ALWAYS AS (COALESCE(`lote_id`,0)) STORED,
    `serie_chave` BIGINT UNSIGNED GENERATED ALWAYS AS (COALESCE(`serie_id`,0)) STORED,
    `condicao` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'disponivel',
    `quantidade_fisica` DECIMAL(18,3) NOT NULL DEFAULT 0, `versao` BIGINT UNSIGNED NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`), UNIQUE KEY `uq_saldo_posicao` (`depositante_id`,`endereco_id`,`produto_id`,`lote_chave`,`serie_chave`,`condicao`),
    UNIQUE KEY `uq_saldo_empresa_id` (`empresa_id`,`id`), KEY `ix_saldo_consulta` (`empresa_id`,`depositante_id`,`produto_id`,`armazem_id`),
    CONSTRAINT `fk_saldo_deparmazem` FOREIGN KEY (`depositante_id`,`armazem_id`) REFERENCES `depositante_armazem` (`depositante_id`,`armazem_id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_saldo_endereco` FOREIGN KEY (`armazem_id`,`endereco_id`) REFERENCES `endereco` (`armazem_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_saldo_produto` FOREIGN KEY (`empresa_id`,`depositante_id`,`produto_id`) REFERENCES `produto` (`empresa_id`,`depositante_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_saldo_lote` FOREIGN KEY (`produto_id`,`lote_id`) REFERENCES `lote` (`produto_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_saldo_serie` FOREIGN KEY (`produto_id`,`lote_id`,`serie_id`) REFERENCES `numero_serie` (`produto_id`,`lote_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_saldo_condicao` CHECK (`condicao` IN ('disponivel','quarentena','avariado','vencido','outro')),
    CONSTRAINT `chk_saldo_quantidade` CHECK (`quantidade_fisica` >= 0),
    CONSTRAINT `chk_saldo_serie_lote` CHECK (`serie_id` IS NULL OR `lote_id` IS NOT NULL)
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `movimento_estoque` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `empresa_id` BIGINT UNSIGNED NOT NULL,
    `tipo` VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, `operacao_id` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `payload_sha256` BINARY(32) NOT NULL, `origem_tipo` VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `origem_id` BIGINT UNSIGNED NULL, `ator_usuario_id` BIGINT UNSIGNED NULL, `motivo` VARCHAR(1000) NULL,
    `criado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`), UNIQUE KEY `uq_movimento_operacao` (`empresa_id`,`tipo`,`operacao_id`),
    UNIQUE KEY `uq_movimento_empresa_id` (`empresa_id`,`id`), KEY `ix_movimento_origem` (`origem_tipo`,`origem_id`), KEY `ix_movimento_empresa_data` (`empresa_id`,`criado_em`),
    CONSTRAINT `fk_movimento_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresa` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_movimento_tipo` CHECK (`tipo` IN ('abertura','entrada','saida','transferencia','ajuste','devolucao')),
    CONSTRAINT `chk_movimento_origem_tipo` CHECK (`origem_tipo` IN ('carga_inicial','recebimento','putaway','pedido_saida','expedicao','inventario','devolucao','operacao_manual'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `movimento_estoque_item` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `empresa_id` BIGINT UNSIGNED NOT NULL,
    `movimento_id` BIGINT UNSIGNED NOT NULL, `saldo_id` BIGINT UNSIGNED NOT NULL,
    `direcao` VARCHAR(8) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, `quantidade` DECIMAL(18,3) NOT NULL,
    `unidade` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    PRIMARY KEY (`id`), UNIQUE KEY `uq_mov_item_empresa_id` (`empresa_id`,`id`),
    UNIQUE KEY `uq_mov_item_perna` (`movimento_id`,`saldo_id`,`direcao`), KEY `ix_mov_item_saldo_mov` (`saldo_id`,`movimento_id`),
    CONSTRAINT `fk_mov_item_movimento` FOREIGN KEY (`empresa_id`,`movimento_id`) REFERENCES `movimento_estoque` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_mov_item_saldo` FOREIGN KEY (`empresa_id`,`saldo_id`) REFERENCES `saldo_estoque` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_mov_item_direcao` CHECK (`direcao` IN ('entrada','saida')),
    CONSTRAINT `chk_mov_item_quantidade` CHECK (`quantidade` > 0)
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Migration: 202611260004_create_authentication.js;

CREATE TABLE `usuario` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `empresa_id` BIGINT UNSIGNED NOT NULL,
    `nome` VARCHAR(255) NOT NULL, `email` VARCHAR(254) NOT NULL,
    `email_normalizado` VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    `senha_hash` VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    `troca_senha_obrigatoria` TINYINT(1) NOT NULL DEFAULT 0, `ultimo_login_em` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`), UNIQUE KEY `uq_usuario_empresa_id` (`empresa_id`,`id`),
    UNIQUE KEY `uq_usuario_empresa_email` (`empresa_id`,`email_normalizado`),
    CONSTRAINT `fk_usuario_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresa` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_usuario_status` CHECK (`status` IN ('ativo','inativo')),
    CONSTRAINT `chk_usuario_troca_senha` CHECK (`troca_senha_obrigatoria` IN (0,1))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `perfil` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `empresa_id` BIGINT UNSIGNED NOT NULL,
    `nome` VARCHAR(80) NOT NULL, `descricao` VARCHAR(255) NULL,
    `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    PRIMARY KEY (`id`), UNIQUE KEY `uq_perfil_empresa_nome` (`empresa_id`,`nome`),
    UNIQUE KEY `uq_perfil_empresa_id` (`empresa_id`,`id`),
    CONSTRAINT `fk_perfil_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresa` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_perfil_status` CHECK (`status` IN ('ativo','inativo'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `permissao` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `codigo` VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `descricao` VARCHAR(255) NOT NULL, `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    PRIMARY KEY (`id`), UNIQUE KEY `uq_permissao_codigo` (`codigo`),
    CONSTRAINT `chk_permissao_status` CHECK (`status` IN ('ativo','inativo'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `permissao` (`codigo`,`descricao`) VALUES ('usuarios.gerenciar','Criar usuários e redefinir suas senhas');

CREATE TABLE `usuario_perfil` (
    `empresa_id` BIGINT UNSIGNED NOT NULL, `usuario_id` BIGINT UNSIGNED NOT NULL,
    `perfil_id` BIGINT UNSIGNED NOT NULL, `atribuido_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`usuario_id`,`perfil_id`), KEY `ix_usuario_perfil_perfil` (`empresa_id`,`perfil_id`),
    CONSTRAINT `fk_usuario_perfil_usuario` FOREIGN KEY (`empresa_id`,`usuario_id`) REFERENCES `usuario` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_usuario_perfil_perfil` FOREIGN KEY (`empresa_id`,`perfil_id`) REFERENCES `perfil` (`empresa_id`,`id`) ON DELETE RESTRICT
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `perfil_permissao` (
    `empresa_id` BIGINT UNSIGNED NOT NULL, `perfil_id` BIGINT UNSIGNED NOT NULL,
    `permissao_id` BIGINT UNSIGNED NOT NULL, `atribuido_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`perfil_id`,`permissao_id`), KEY `ix_perfil_permissao_permissao` (`permissao_id`),
    CONSTRAINT `fk_perfil_perm_perfil` FOREIGN KEY (`empresa_id`,`perfil_id`) REFERENCES `perfil` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_perfil_perm_permissao` FOREIGN KEY (`permissao_id`) REFERENCES `permissao` (`id`) ON DELETE RESTRICT
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `usuario_depositante` (
    `empresa_id` BIGINT UNSIGNED NOT NULL, `usuario_id` BIGINT UNSIGNED NOT NULL,
    `depositante_id` BIGINT UNSIGNED NOT NULL, `status` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'ativo',
    `concedido_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `revogado_em` DATETIME(3) NULL,
    PRIMARY KEY (`usuario_id`,`depositante_id`), KEY `ix_usuario_depositante_depositante` (`empresa_id`,`depositante_id`),
    CONSTRAINT `fk_usuario_dep_usuario` FOREIGN KEY (`empresa_id`,`usuario_id`) REFERENCES `usuario` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_usuario_dep_depositante` FOREIGN KEY (`empresa_id`,`depositante_id`) REFERENCES `depositante` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_usuario_dep_status` CHECK (`status` IN ('ativo','inativo')),
    CONSTRAINT `chk_usuario_dep_dates` CHECK ((`status` = 'ativo' AND `revogado_em` IS NULL) OR (`status` = 'inativo' AND `revogado_em` IS NOT NULL))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `sessao_usuario` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `empresa_id` BIGINT UNSIGNED NOT NULL, `usuario_id` BIGINT UNSIGNED NOT NULL,
    `token_hash` BINARY(32) NOT NULL, `rotulo_dispositivo` VARCHAR(100) NULL,
    `criada_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `last_seen_at` DATETIME(3) NOT NULL,
    `expira_inatividade_em` DATETIME(3) NOT NULL, `expira_absoluta_em` DATETIME(3) NOT NULL,
    `revogada_em` DATETIME(3) NULL, `revogada_por_usuario_id` BIGINT UNSIGNED NULL,
    `motivo_revogacao` VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NULL,
    PRIMARY KEY (`id`), UNIQUE KEY `uq_sessao_token_hash` (`token_hash`),
    UNIQUE KEY `uq_sessao_empresa_id` (`empresa_id`,`id`),
    KEY `ix_sessao_usuario_expira` (`empresa_id`,`usuario_id`,`revogada_em`,`expira_absoluta_em`),
    CONSTRAINT `fk_sessao_usuario` FOREIGN KEY (`empresa_id`,`usuario_id`) REFERENCES `usuario` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_sessao_revogada_por` FOREIGN KEY (`empresa_id`,`revogada_por_usuario_id`) REFERENCES `usuario` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_sessao_expiracao` CHECK (`expira_inatividade_em` <= `expira_absoluta_em`),
    CONSTRAINT `chk_sessao_revogacao` CHECK ((`revogada_em` IS NULL AND `motivo_revogacao` IS NULL) OR (`revogada_em` IS NOT NULL AND `motivo_revogacao` IS NOT NULL AND `motivo_revogacao` IN ('logout','senha_alterada','administrativa','limite_dispositivos','usuario_inativo')))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `auth_login_limiter` (
    `escopo` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `chave_hash` BINARY(32) NOT NULL, `tentativas` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `janela_inicio` DATETIME(3) NOT NULL, `bloqueado_ate` DATETIME(3) NULL,
    `atualizado_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`escopo`,`chave_hash`), KEY `ix_auth_limiter_updated` (`atualizado_em`),
    CONSTRAINT `chk_auth_limiter_scope` CHECK (`escopo` IN ('conta','ip')),
    CONSTRAINT `chk_auth_limiter_attempts` CHECK (`tentativas` >= 0)
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `evento_autenticacao` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, `empresa_id` BIGINT UNSIGNED NULL,
    `usuario_id` BIGINT UNSIGNED NULL, `alvo_usuario_id` BIGINT UNSIGNED NULL, `sessao_id` BIGINT UNSIGNED NULL,
    `acao` VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `resultado` VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `login_fingerprint` BINARY(32) NULL, `request_id` CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    `ocorreu_em` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`id`), KEY `ix_evento_auth_empresa_data` (`empresa_id`,`ocorreu_em`),
    KEY `ix_evento_auth_usuario_data` (`usuario_id`,`ocorreu_em`), KEY `ix_evento_auth_alvo_data` (`alvo_usuario_id`,`ocorreu_em`), KEY `ix_evento_auth_sessao` (`sessao_id`),
    CONSTRAINT `fk_evento_auth_empresa` FOREIGN KEY (`empresa_id`) REFERENCES `empresa` (`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_evento_auth_usuario` FOREIGN KEY (`empresa_id`,`usuario_id`) REFERENCES `usuario` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_evento_auth_alvo` FOREIGN KEY (`empresa_id`,`alvo_usuario_id`) REFERENCES `usuario` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `fk_evento_auth_sessao` FOREIGN KEY (`empresa_id`,`sessao_id`) REFERENCES `sessao_usuario` (`empresa_id`,`id`) ON DELETE RESTRICT,
    CONSTRAINT `chk_evento_auth_refs` CHECK ((`usuario_id` IS NULL OR `empresa_id` IS NOT NULL) AND (`alvo_usuario_id` IS NULL OR `empresa_id` IS NOT NULL) AND (`sessao_id` IS NULL OR `empresa_id` IS NOT NULL)),
    CONSTRAINT `chk_evento_auth_action` CHECK (`acao` IN ('login','logout','senha_alterada','senha_redefinida','sessao_revogada','usuario_criado','usuario_desativado')),
    CONSTRAINT `chk_evento_auth_result` CHECK (`resultado` IN ('sucesso','falha','rejeitado'))
  ) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
