import { openSync, closeSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';

const [source, target] = process.argv.slice(2);
if (!source || !target || !target.endsWith('.sqlite')) {
  throw new Error('Uso: node scripts/restaurar-respaldo.mjs respaldo.json recuperacion-nueva.sqlite');
}

const backup = JSON.parse(readFileSync(source, 'utf8'));
if (backup?.version !== 1 || !Array.isArray(backup.products) || !Array.isArray(backup.movements)) {
  throw new Error('Se requiere un respaldo JSON de inventario MYS, versión 1.');
}

function string(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Campo inválido: ${field}.`);
  return value;
}

function count(value, field) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Cantidad inválida: ${field}.`);
  return value;
}

function timestamp(value, field) {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) throw new Error(`Fecha inválida: ${field}.`);
  return value;
}

// Reserve a new file before opening it so an existing database can never be replaced.
closeSync(openSync(target, 'wx', 0o600));
let db;
try {
  db = new DatabaseSync(target);
  db.exec('BEGIN');
  const migrations = new URL('../migrations/', import.meta.url);
  for (const file of readdirSync(migrations).filter(name => /^\d+_.*\.sql$/.test(name)).sort()) {
    db.exec(readFileSync(new URL(file, migrations), 'utf8'));
  }
  if (backup.business != null) {
    const fields = ['name', 'catalogTitle', 'description', 'whatsapp', 'address', 'hours', 'logo'];
    if (fields.some(field => typeof backup.business[field] !== 'string')) throw new Error('La información del negocio no es válida.');
    string(backup.business.name, 'negocio.name');
    string(backup.business.catalogTitle, 'negocio.catalogTitle');
    const business = Object.fromEntries(fields.map(field => [field, backup.business[field]]));
    db.prepare('INSERT INTO business_profile (id, data, version) VALUES (1, ?, ?)').run(JSON.stringify(business), randomUUID());
  }
  const addProduct = db.prepare('INSERT INTO products (id, code, stock, data, updated_at) VALUES (?, ?, ?, ?, ?)');
  for (const product of backup.products) {
    const id = string(product?.id, 'producto.id');
    const code = string(product.code, `${id}.code`);
    string(product.name, `${code}.name`);
    string(product.category, `${code}.category`);
    string(product.unit, `${code}.unit`);
    if (!Array.isArray(product.tags) || product.tags.some(tag => typeof tag !== 'string')) throw new Error(`Etiquetas inválidas para ${code}.`);
    for (const field of ['costPrice', 'sellingPrice']) {
      if (typeof product[field] !== 'number' || !Number.isFinite(product[field]) || product[field] < 0) {
        throw new Error(`Precio inválido: ${code}.${field}.`);
      }
    }
    count(product.minStock, `${code}.minStock`);
    if (product.image !== undefined && typeof product.image !== 'string') throw new Error(`Foto inválida para ${code}.`);
    if (product.additionalImages !== undefined && (!Array.isArray(product.additionalImages) || product.additionalImages.length > 4 || product.additionalImages.some(photo => typeof photo !== 'string' || !photo))) {
      throw new Error(`Galería inválida para ${code}.`);
    }
    const stock = count(product.stock, `${code}.stock`);
    const date = timestamp(product.updatedAt, `${code}.updatedAt`);
    addProduct.run(id, code, stock, JSON.stringify(product), date);
  }
  const addMovement = db.prepare(`INSERT INTO movements
    (id, product_id, product_name, product_code, type, quantity, previous_stock, new_stock, reason, username, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const movement of backup.movements) {
    const id = string(movement?.id, 'movimiento.id');
    addMovement.run(id, string(movement.productId, 'movimiento.productId'),
      string(movement.productName, 'movimiento.productName'), string(movement.productCode, 'movimiento.productCode'),
      string(movement.type, 'movimiento.type'), count(movement.quantity, 'movimiento.quantity'),
      count(movement.previousStock, 'movimiento.previousStock'), count(movement.newStock, 'movimiento.newStock'),
      string(movement.reason, 'movimiento.reason'), string(movement.user, 'movimiento.user'),
      timestamp(movement.date, 'movimiento.date'));
  }
  db.exec('COMMIT');
  if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('La base recuperada no superó la verificación de integridad.');
  console.log(`Recuperación verificada: ${backup.products.length} productos y ${backup.movements.length} movimientos en ${target}.`);
} catch (cause) {
  db?.close();
  db = undefined;
  unlinkSync(target);
  throw cause;
} finally {
  db?.close();
}
