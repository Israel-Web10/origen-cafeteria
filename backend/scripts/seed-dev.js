#!/usr/bin/env node
// Datos de DESARROLLO / DEMOSTRACIÓN. Nunca se ejecuta en producción.
//
//   npm run seed:dev                    catálogo, inventario, recetas y cuentas de prueba
//   npm run seed:dev -- --with-history  + ~60 días de pedidos SIMULADOS (marcados como demo)
//   --preview                            vista previa PÚBLICA: los mismos datos pero SIN las cuentas de prueba
//                                        (sus contraseñas están en este archivo, que es público en GitHub)
//
// Cuentas de prueba (solo desarrollo):
//   admin@origen.dev / DevAdmin123!   gerente@origen.dev / DevManager123!   cliente@origen.dev / DevClient123!
require('dotenv').config();
const PREVIEW = process.argv.includes('--preview');
// En producción solo se permite para la vista previa pública (DEMO_MODE), nunca sobre el negocio real
if (process.env.NODE_ENV === 'production' && !(PREVIEW && process.env.DEMO_MODE === 'true')) {
  console.error('[seed-dev] Prohibido en producción (salvo --preview con DEMO_MODE=true).');
  process.exit(1);
}
process.env.JWT_SECRET = process.env.JWT_SECRET || 'x'.repeat(32);
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { pool, one, query } = require('../src/config/db');

const SYSTEM_EMAIL = 'sistema@origen.demo';
const STAFF_EMAIL = PREVIEW ? SYSTEM_EMAIL : 'admin@origen.dev';

const DEV_USERS = [
  ['Administrador ORIGEN', 'admin@origen.dev', 'DevAdmin123!', 'admin', '+1 416 555 0101'],
  ['Gerente ORIGEN', 'gerente@origen.dev', 'DevManager123!', 'manager', '+1 416 555 0102'],
  ['Cliente de Prueba', 'cliente@origen.dev', 'DevClient123!', 'client', '+1 416 555 0103'],
];

const { CATEGORIES, PRODUCTS, SIZE_NAMES, PRODUCT_GALLERY, ITEMS, ZONES, SHOP, DEMO_TAX, media, cents, toRow } = require('./demo-catalog');
const { enableDemoMethods } = require('./payment-methods');

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (PREVIEW) {
      // Usuario interno que "cobra" los pedidos simulados: inactivo y con contraseña aleatoria (nadie puede entrar)
      await client.query(
        `INSERT INTO users (name, email, password_hash, role, active) VALUES ('Sistema (vista previa)', $1, $2, 'admin', FALSE)
         ON CONFLICT (lower(email)) DO NOTHING`,
        [SYSTEM_EMAIL, await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)]
      );
    } else {
      for (const [name, email, pass, role, phone] of DEV_USERS) {
        await client.query(
          `INSERT INTO users (name, email, password_hash, role, phone) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (lower(email)) DO NOTHING`,
          [name, email, await bcrypt.hash(pass, 10), role, phone]
        );
      }
    }
    const admin = await one('SELECT id FROM users WHERE email = $1', [STAFF_EMAIL], client);

    const exists = await one('SELECT COUNT(*)::int AS n FROM products', [], client);
    if (exists.n === 0) {
      const sup = await one(`INSERT INTO suppliers (name, contact, notes) VALUES ('Proveedor de ejemplo', 'Contacto demo', 'Datos de demostración') RETURNING id`, [], client);
      for (const [name, unit, qty, min, cost] of ITEMS) {
        const r = await one(
          `INSERT INTO inventory_items (name, unit, quantity, min_quantity, cost_per_unit_cents, supplier_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [name, unit, qty, min, cost * 100, sup.id], client);
        await client.query(
          `INSERT INTO stock_movements (inventory_item_id, type, quantity_delta, balance_after, unit_cost_cents, reason, created_by, supplier_id)
           VALUES ($1,'entrada',$2,$2,$3,'Stock inicial (demo)',$4,$5)`, [r.id, qty, cost * 100, admin.id, sup.id]);
      }
      for (const [name, cost, minutes, lat, lng] of ZONES) {
        await client.query('INSERT INTO delivery_zones (name, cost_cents, estimated_time_minutes, latitude, longitude) VALUES ($1,$2,$3,$4,$5)', [name, cents(cost), minutes, lat, lng]);
      }
      for (const [key, value] of Object.entries({ ...SHOP, ...DEMO_TAX })) {
        await client.query('INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING', [key, value]);
      }
    }
    // Categorías y productos: solo los que falten (idempotente)
    for (const [i, [name, slug, desc, tr, img]] of CATEGORIES.entries()) {
      await client.query(`INSERT INTO categories (name, slug, description, display_order, translations, image_url) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (slug) DO NOTHING`,
        [name, slug, desc, i + 1, tr, media(img)]);
    }
    const cats = Object.fromEntries((await client.query('SELECT slug, id FROM categories')).rows.map((r) => [r.slug, r.id]));
    const items = Object.fromEntries((await client.query('SELECT name, id FROM inventory_items')).rows.map((r) => [r.name, r.id]));
    let added = 0;
    for (const product of PRODUCTS) {
      const row = toRow(product);
      if (await one('SELECT id FROM products WHERE slug = $1', [row.slug], client)) continue;
      const cols = Object.keys(row);
      const p = await one(
        `INSERT INTO products (category_id, ${cols.join(', ')}) VALUES ($1, ${cols.map((_, i) => `$${i + 2}`).join(', ')}) RETURNING id`,
        [cats[product.cat], ...cols.map((c) => row[c])], client);
      if (row.stock) {
        await client.query(`INSERT INTO stock_movements (product_id, type, quantity_delta, balance_after, reason, created_by) VALUES ($1,'entrada',$2,$2,'Stock inicial (demo)',$3)`, [p.id, row.stock, admin.id]);
      }
      for (const [i, [name, delta]] of (product.sizes || []).entries()) {
        await client.query('INSERT INTO product_variants (product_id, name, price_delta_cents, display_order, translations) VALUES ($1,$2,$3,$4,$5)', [p.id, name, cents(delta), i, SIZE_NAMES[name] || {}]);
      }
      for (const [itemName, qty] of product.recipe || []) {
        if (items[itemName]) await client.query('INSERT INTO product_components (product_id, inventory_item_id, quantity) VALUES ($1,$2,$3)', [p.id, items[itemName], qty]);
      }
      added++;
    }
    if (added) console.log(`${added} producto(s) de demostración agregado(s).`);
    if (exists.n === 0) {
      await client.query(
        `INSERT INTO promotions (name, kind, value, category_id, starts_at, ends_at, translations)
         VALUES ('Semana del cacao', 'percent', 10, $1, now() - interval '1 day', now() + interval '30 days', '{"en":{"name":"Cacao week"},"fr":{"name":"Semaine du cacao"}}')`,
        [cats['chocolate-y-cacao']]);
    }
    // Galería del detalle: solo si el producto aún no tiene fotos adicionales
    for (const [name, [img, alt]] of Object.entries(PRODUCT_GALLERY)) {
      await client.query(
        `INSERT INTO images (entity_type, entity_id, url, alt_text, is_illustrative, source, license, display_order)
         SELECT 'product', p.id, $2, $3, TRUE, 'Unsplash', 'Unsplash License', 1 FROM products p
          WHERE p.name = $1 AND NOT EXISTS (SELECT 1 FROM images i WHERE i.entity_type = 'product' AND i.entity_id = p.id)`,
        [name, media(img), alt]);
    }
    await enableDemoMethods(client);
    await client.query('COMMIT');
    console.log('Datos de desarrollo listos.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  if (process.argv.includes('--with-history')) await simulateHistory();
  // Marca de instalación de demostración: sin ella el servidor no ofrece la entrada de demostración
  if (PREVIEW) await query("INSERT INTO settings (key, value) VALUES ('demo_instance', 'true') ON CONFLICT (key) DO UPDATE SET value = 'true'");
  await pool.end();
}

/** Fecha de hace `days` días a la hora local indicada (con su horario de verano o invierno). */
function localDate(days, hour, minute, timeZone) {
  const guess = new Date(Date.now() - days * 86400000);
  guess.setUTCHours(hour, minute, 0, 0);
  const shown = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(guess);
  return new Date(guess.getTime() + (((hour - Number(shown)) % 24) + 24) % 24 * 3600000);
}

/** Crea pedidos SIMULADOS con el servicio real y los fecha en los últimos 60 días. */
async function simulateHistory() {
  const orders = require('../src/services/orderService');
  const payments = require('../src/services/paymentService');
  const already = await one("SELECT COUNT(*)::int AS n FROM orders WHERE observations = 'DEMO'");
  if (already.n > 0) { console.log('El historial demo ya existe.'); return; }
  // Reponer insumos para que alcance el historial
  await query(`WITH u AS (UPDATE inventory_items SET quantity = quantity * 20 RETURNING id, quantity, quantity / 20 AS old)
               INSERT INTO stock_movements (inventory_item_id, type, quantity_delta, balance_after, reason)
               SELECT id, 'entrada', quantity - old, quantity, 'Reposición para historial demo' FROM u`);
  await query(`WITH u AS (UPDATE products SET stock = stock * 20 WHERE stock IS NOT NULL RETURNING id, stock, stock / 20 AS old)
               INSERT INTO stock_movements (product_id, type, quantity_delta, balance_after, reason)
               SELECT id, 'entrada', stock - old, stock, 'Reposición para historial demo' FROM u`);
  const products = await query('SELECT p.id, (SELECT MIN(v.id) FROM product_variants v WHERE v.product_id = p.id) AS variant_id FROM products p WHERE active');
  const methods = await query("SELECT id, type FROM payment_methods WHERE active AND type IN ('cash', 'terminal')");
  const zones = await query('SELECT id FROM delivery_zones WHERE active');
  const tz = (await require('../src/services/settingsService').getAll()).timezone;
  const admin = await one('SELECT id, role FROM users WHERE email = $1', [STAFF_EMAIL]);
  let rnd = 42;
  const rand = () => { rnd = (rnd * 1103515245 + 12345) % 2147483648; return rnd / 2147483648; };
  let created = 0;
  for (let day = 60; day >= 1; day--) {
    const weekday = new Date(Date.now() - day * 86400000).getDay();
    const n = 4 + Math.floor(rand() * 6) + (weekday === 6 || weekday === 0 ? 4 : 0);
    for (let k = 0; k < n; k++) {
      const lines = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => {
        const p = products[Math.floor(rand() * products.length)];
        return { product_id: p.id, variant_id: p.variant_id, quantity: 1 + Math.floor(rand() * 2) };
      });
      const method = methods[Math.floor(rand() * methods.length)];
      const home = method.type === 'cash' && zones.length && rand() < 0.3;
      const delivery = home
        ? { deliveryType: 'delivery', deliveryAddress: { address: 'Dirección de ejemplo', zone_id: zones[Math.floor(rand() * zones.length)].id } }
        : { deliveryType: 'pickup' };
      const o = await orders.createOrder({
        customerName: 'Cliente Demo', customerPhone: '+1 416 555 0100', ...delivery, paymentMethodId: method.id,
        items: lines, observations: 'DEMO', acceptTerms: true,
      }, { user: null });
      const hour = 7 + Math.floor(rand() * 12);
      const when = localDate(day, hour, Math.floor(rand() * 60), tz);
      if (rand() < 0.06) {
        await orders.changeStatus(o.id, 'cancelado', { user: admin, note: 'Demo' });
      } else {
        const pay = o.payments[0];
        await payments.review(pay.id, { decision: 'verificado', cash_received_cents: method.type === 'cash' ? o.cash_total_cents : undefined }, { user: admin });
        await query(`UPDATE orders SET status = 'entregado' WHERE id = $1`, [o.id]);
      }
      await query('UPDATE orders SET created_at = $2 WHERE id = $1', [o.id, when]);
      await query('UPDATE stock_movements SET created_at = $2 WHERE order_id = $1', [o.id, when]);
      created++;
    }
  }
  console.log(`Historial SIMULADO creado: ${created} pedidos (observación "DEMO").`);
}

main().catch(async (err) => {
  console.error('[seed-dev]', err);
  await pool.end().catch(() => {});
  process.exit(1);
});
