#!/usr/bin/env node
// Pasa a CANADÁ una base que estaba configurada para Bolivia. Se puede repetir sin efectos.
//
//   npm run canada
//
// Qué hace: dólar canadiense como única moneda activa, zona horaria, provincia y zonas de Toronto, métodos de pago
// canadienses (el QR queda inactivo) y precios de ejemplo en CAD para los productos de demostración.
//
// Qué NO hace: convertir ventas reales. Si hay pedidos reales en otra moneda se detiene sin cambiar nada: mezclar
// dos monedas en los mismos reportes daría totales falsos. Los productos que no son de demostración quedan ocultos
// hasta que alguien les ponga su precio en CAD.
require('dotenv').config();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'x'.repeat(32);
const { pool } = require('../src/config/db');
const { CATEGORIES, PRODUCTS, SIZE_NAMES, ITEMS, ZONES, SHOP, DEMO_TAX, cents, toRow, media } = require('./demo-catalog');
const { insertCanadianMethods } = require('./payment-methods');
const pages = require('../content/defaultPages');
const bolivianPages = require('../content/bolivianPages');

async function main() {
  const client = await pool.connect();
  try {
    const base = (await client.query('SELECT code FROM currencies WHERE is_base')).rows[0]?.code;
    if (base === 'CAD') { console.log('La base ya trabaja en dólares canadienses.'); return; }
    const demo = process.env.DEMO_MODE === 'true';
    const real = (await client.query(`SELECT COUNT(*)::int AS n FROM orders WHERE observations IS DISTINCT FROM 'DEMO'`)).rows[0].n;
    if (real && !demo) {
      throw new Error(`Hay ${real} pedido(s) reales en ${base}. No se cambió nada: usa una base nueva para Canadá (DB_NAME=origen_canada) o pide ayuda para migrarlos.`);
    }

    await client.query('BEGIN');
    // Pedidos simulados (y, en la demostración pública, los de prueba de los visitantes): estaban en la otra moneda.
    // El resto de tablas (líneas, pagos, historial, factura) se borra en cascada.
    const gone = await client.query('DELETE FROM stock_movements WHERE order_id IS NOT NULL');
    const orders = await client.query('DELETE FROM orders');
    if (orders.rowCount) console.log(`${orders.rowCount} pedido(s) de demostración en ${base} retirados (${gone.rowCount} movimientos).`);

    await client.query('UPDATE currencies SET is_base = FALSE, enabled = FALSE WHERE is_base');
    await client.query(`INSERT INTO currencies (code, name, symbol, decimals, enabled, is_base) VALUES ('CAD', 'Dólar canadiense', 'CA$', 2, TRUE, TRUE)
                        ON CONFLICT (code) DO UPDATE SET enabled = TRUE, is_base = TRUE`);
    await client.query("UPDATE currencies SET enabled = FALSE WHERE code <> 'CAD'");
    await client.query('DELETE FROM exchange_rates'); // eran cotizaciones frente a la moneda anterior

    // Carta
    for (const [i, [name, slug, desc, tr, img]] of CATEGORIES.entries()) {
      await client.query(`INSERT INTO categories (name, slug, description, display_order, translations, image_url) VALUES ($1,$2,$3,$4,$5,$6)
                          ON CONFLICT (slug) DO UPDATE SET display_order = EXCLUDED.display_order`, [name, slug, desc, i + 1, tr, media(img)]);
    }
    const slugs = [];
    for (const product of PRODUCTS) {
      const row = toRow(product);
      slugs.push(row.slug);
      const p = (await client.query(
        `UPDATE products SET price_cents = $2, cost_cents = $3, tax_category = $4, translations = $5, allergens = COALESCE(allergens, $6) WHERE slug = $1 RETURNING id`,
        [row.slug, row.price_cents, row.cost_cents, row.tax_category, row.translations, row.allergens])).rows[0];
      if (!p) continue;
      for (const [name, delta] of product.sizes || []) {
        await client.query('UPDATE product_variants SET price_delta_cents = $3, translations = $4 WHERE product_id = $1 AND name = $2', [p.id, name, cents(delta), SIZE_NAMES[name] || {}]);
      }
    }
    const others = await client.query('UPDATE products SET active = FALSE WHERE active AND NOT (slug = ANY($1::text[])) RETURNING name', [slugs]);
    if (others.rowCount) console.log(`Ocultos hasta ponerles precio en CAD: ${others.rows.map((r) => r.name).join(', ')}.`);
    for (const [name, , , , cost] of ITEMS) await client.query('UPDATE inventory_items SET cost_per_unit_cents = $2 WHERE name = $1', [name, cost * 100]);
    await client.query("UPDATE promotions SET active = FALSE WHERE kind <> 'percent'"); // montos fijos en la otra moneda

    // Zonas, pagos y datos del local
    await client.query('DELETE FROM delivery_zones z WHERE NOT EXISTS (SELECT 1 FROM delivery_addresses a WHERE a.zone_id = z.id)');
    await client.query('UPDATE delivery_zones SET active = FALSE');
    for (const [name, cost, minutes, lat, lng] of ZONES) {
      await client.query('INSERT INTO delivery_zones (name, cost_cents, estimated_time_minutes, latitude, longitude) VALUES ($1,$2,$3,$4,$5)', [name, cents(cost), minutes, lat, lng]);
    }
    await client.query("UPDATE payment_methods SET active = FALSE WHERE type = 'qr'");
    await insertCanadianMethods(client);
    const values = { ...SHOP, ...DEMO_TAX, delivery_min_order_cents: '0' };
    for (const [key, value] of Object.entries(values)) {
      await client.query('INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', [key, value]);
    }
    // Páginas legales y preguntas frecuentes: solo las que nadie editó (siguen iguales a la plantilla boliviana)
    let updated = 0;
    for (const [slug, locales] of Object.entries(bolivianPages)) {
      for (const [locale, body] of Object.entries(locales)) {
        updated += (await client.query(
          `UPDATE pages SET title = $3, body = $4, version = version + 1, updated_at = now()
            WHERE slug = $1 AND locale = $2 AND body = $5 AND draft_body IS NULL AND draft_title IS NULL`,
          [slug, locale, pages[slug][locale].title, pages[slug][locale].body, body])).rowCount;
      }
    }
    await client.query('COMMIT');
    console.log(`Listo: precios en CAD, ${ZONES.length} zonas de Toronto y ${updated} página(s) actualizadas.`);
    console.log('Revisa en el panel: dirección real, número de GST/HST, correo de Interac y precios.');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => { console.error('[switch-canada]', err.message); process.exit(1); });
