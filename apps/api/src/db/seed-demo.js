import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createDatabase } from './knex.js';
import { readDatabaseConfig } from './config.js';
import { requireSafeDemoTarget } from './demo-seed-policy.ts';
import { readConfig } from '../config.js';
import { loadLocalEnvironment } from '../env.js';

const fixtureUrl = new URL('../../fixtures/demo-master-data.json', import.meta.url);
const fixture = JSON.parse(await readFile(fixtureUrl, 'utf8'));

async function findOrInsert(trx, table, where, values) {
  const existing = await trx(table).where(where).first();
  if (existing) return { row: existing, created: false };
  const [id] = await trx(table).insert(values);
  const row = await trx(table).where({ ...where, id }).first();
  return { row, created: true };
}

function dateOnly(value) {
  if (value == null) return '';
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
}

async function createDemoFixture() {
  loadLocalEnvironment();
  const apiConfig = readConfig();
  const databaseConfig = readDatabaseConfig();
  if (!databaseConfig) throw new Error('Configure DB_* antes de carregar dados fictícios.');
  requireSafeDemoTarget(apiConfig, databaseConfig);

  const database = createDatabase(databaseConfig);
  try {
    const result = await database.transaction(async (trx) => {
      const counts = { company: 0, depositants: 0, warehouse: 0, areas: 0, addresses: 0, products: 0, openingBalances: 0 };
      const cnpj = fixture.company.document ?? '99999999999999';
      const existingCompany = await trx('empresa').where({ cnpj }).first();
      if (existingCompany && existingCompany.razao_social !== fixture.company.name) {
        throw new Error('O CNPJ fictício está associado a outra empresa; nenhuma carga foi aplicada.');
      }
      const company = existingCompany ?? (await trx('empresa').insert({ razao_social: fixture.company.name, nome_fantasia: fixture.company.name, cnpj, status: 'ativo' }).then(async ([id]) => trx('empresa').where({ id }).first()));
      if (!existingCompany) counts.company++;
      const companyId = String(company.id);

      const depositantIds = new Map();
      for (const depositant of fixture.depositants) {
        const existing = await trx('depositante').where({ empresa_id: companyId, razao_social: depositant.name }).first();
        const row = existing ?? (await trx('depositante').insert({ empresa_id: companyId, razao_social: depositant.name, nome_fantasia: depositant.name, status: 'ativo' }).then(async ([id]) => trx('depositante').where({ id, empresa_id: companyId }).first()));
        if (!existing) counts.depositants++;
        depositantIds.set(depositant.code, String(row.id));
      }

      const warehouseSeed = fixture.warehouses[0];
      const { row: warehouse, created: warehouseCreated } = await findOrInsert(trx, 'armazem', { empresa_id: companyId, codigo: warehouseSeed.code }, { empresa_id: companyId, codigo: warehouseSeed.code, nome: warehouseSeed.name, status: 'ativo' });
      const warehouseId = String(warehouse.id);
      if (warehouseCreated) counts.warehouse++;
      for (const depositantId of depositantIds.values()) {
        await trx('depositante_armazem').insert({ empresa_id: companyId, depositante_id: depositantId, armazem_id: warehouseId, status: 'ativo' }).onConflict(['depositante_id', 'armazem_id']).ignore();
      }

      const addressIds = new Map();
      for (const areaSeed of warehouseSeed.areas) {
        const { row: area, created: areaCreated } = await findOrInsert(trx, 'area', { armazem_id: warehouseId, codigo: areaSeed.code }, { armazem_id: warehouseId, codigo: areaSeed.code, nome: areaSeed.name, tipo: areaSeed.type, status: 'ativo' });
        if (areaCreated) counts.areas++;
        for (const locationCode of areaSeed.locations) {
          const { row: address, created: addressCreated } = await findOrInsert(trx, 'endereco', { armazem_id: warehouseId, codigo: locationCode }, { armazem_id: warehouseId, area_id: area.id, codigo: locationCode, tipo: 'posicao', status: 'ativo' });
          if (addressCreated) counts.addresses++;
          addressIds.set(locationCode, String(address.id));
        }
      }

      const productIds = new Map();
      for (const productSeed of fixture.products) {
        const depositantId = depositantIds.get(productSeed.depositantCode);
        if (!depositantId) throw new Error(`Depositante fictício ausente: ${productSeed.depositantCode}`);
        const where = { empresa_id: companyId, depositante_id: depositantId, sku: productSeed.sku };
        const expectedProduct = {
          empresa_id: companyId, depositante_id: depositantId, sku: productSeed.sku, descricao: productSeed.description,
          unidade_base: productSeed.baseUnit, controla_lote: Number(productSeed.tracksLot),
          controla_validade: Number(productSeed.tracksExpiration), controla_serie: Number(productSeed.tracksSerial), status: 'ativo',
        };
        const existing = await trx('produto').where(where).first();
        if (existing && ['descricao', 'unidade_base', 'controla_lote', 'controla_validade', 'controla_serie'].some((key) => String(existing[key]) !== String(expectedProduct[key]))) {
          throw new Error(`O SKU ${productSeed.sku} já existe com dados diferentes; nenhuma carga foi aplicada.`);
        }
        const product = existing ?? (await trx('produto').insert(expectedProduct).then(async ([id]) => trx('produto').where({ ...where, id }).first()));
        if (!existing) counts.products++;
        productIds.set(productSeed.sku, { id: String(product.id), depositantId, seed: productSeed });
      }

      for (const [sku, product] of productIds) {
        for (const opening of product.seed.openingBalances ?? []) {
          const addressId = addressIds.get(opening.locationCode);
          if (!addressId) throw new Error(`Endereço fictício ausente: ${opening.locationCode}`);
          const lotCode = opening.lotCode ?? null;
          let lotId = null;
          if (lotCode) {
            const lotWhere = { produto_id: product.id, codigo: lotCode };
            const lot = await trx('lote').where(lotWhere).first();
            const lotValues = { empresa_id: companyId, depositante_id: product.depositantId, produto_id: product.id, codigo: lotCode, fabricado_em: opening.manufacturedOn ?? null, valido_ate: opening.expiresOn ?? null };
            if (lot && dateOnly(lot.valido_ate) !== dateOnly(lotValues.valido_ate)) throw new Error(`O lote ${lotCode} já existe com validade diferente.`);
            lotId = String(lot?.id ?? (await trx('lote').insert(lotValues))[0]);
          }
          let serialId = null;
          if (opening.serialCode) {
            const serial = await trx('numero_serie').where({ produto_id: product.id, codigo: opening.serialCode }).first('id');
            serialId = String(serial?.id ?? (await trx('numero_serie').insert({ empresa_id: companyId, depositante_id: product.depositantId, produto_id: product.id, lote_id: lotId, codigo: opening.serialCode }))[0]);
          }
          const condition = opening.condition ?? 'disponivel';
          const reason = `DEMO fixture ${sku}/${lotCode ?? 'sem-lote'}/${opening.serialCode ?? 'sem-serie'}`;
          const balanceWhere = { empresa_id: companyId, depositante_id: product.depositantId, armazem_id: warehouseId, endereco_id: addressId, produto_id: product.id, lote_id: lotId, serie_id: serialId, condicao: condition };
          const existingBalance = await trx('saldo_estoque').where(balanceWhere).first('id', 'quantidade_fisica');
          if (existingBalance) {
            const seededMovement = await trx('movimento_estoque').where({ empresa_id: companyId, origem_tipo: 'carga_inicial', motivo: reason }).first('id');
            if (!seededMovement || Number(existingBalance.quantidade_fisica) !== Number(opening.quantity)) {
              throw new Error(`Há saldo pré-existente conflitante para ${sku}; nenhuma carga foi aplicada.`);
            }
            continue;
          }
          const [balanceId] = await trx('saldo_estoque').insert({ ...balanceWhere, quantidade_fisica: opening.quantity });
          const payloadHash = createHash('sha256').update(JSON.stringify({ fixture: fixture.fixture, sku, opening })).digest();
          const [movementId] = await trx('movimento_estoque').insert({ empresa_id: companyId, tipo: 'abertura', operacao_id: randomUUID(), payload_sha256: payloadHash, origem_tipo: 'carga_inicial', origem_id: null, ator_usuario_id: null, motivo: reason });
          await trx('movimento_estoque_item').insert({ empresa_id: companyId, movimento_id: movementId, saldo_id: balanceId, direcao: 'entrada', quantidade: opening.quantity, unidade: product.seed.baseUnit });
          counts.openingBalances++;
        }
      }
      return counts;
    });
    process.stdout.write(`Dataset fictício carregado no schema ${databaseConfig.database}: ${JSON.stringify(result)}\n`);
  } finally {
    await database.destroy();
  }
}

try {
  await createDemoFixture();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : 'Falha ao carregar dataset fictício.'}\n`);
  process.exitCode = 1;
}
