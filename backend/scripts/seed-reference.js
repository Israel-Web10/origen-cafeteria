#!/usr/bin/env node
// Datos de referencia necesarios TAMBIÉN en producción. Idempotente: solo
// inserta lo que falta y nunca sobrescribe lo que el gerente ya editó.
//  - Monedas: dólar canadiense (CAD) como única moneda activa. Las demás quedan deshabilitadas. Si la base ya
//    tenía otra moneda base (instalación anterior), no se toca aquí: para eso está scripts/switch-canada.js
//  - Métodos de pago: efectivo y datáfono (al recoger) activos; Interac e-Transfer inactivo hasta escribir el
//    correo de Interac; tarjeta en línea inactiva hasta configurar Stripe
//  - Páginas editables (plantillas)
require('dotenv').config();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'x'.repeat(32);
const { pool } = require('../src/config/db');
const pages = require('../content/defaultPages');
const { insertCanadianMethods } = require('./payment-methods');

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`
      INSERT INTO currencies (code, name, symbol, decimals, enabled, is_base) VALUES
        ('CAD', 'Dólar canadiense', 'CA$', 2, FALSE, FALSE),
        ('USD', 'Dólar estadounidense', 'US$', 2, FALSE, FALSE),
        ('EUR', 'Euro', '€', 2, FALSE, FALSE)
      ON CONFLICT (code) DO NOTHING`);
    await client.query("UPDATE currencies SET is_base = TRUE, enabled = TRUE WHERE code = 'CAD' AND NOT EXISTS (SELECT 1 FROM currencies WHERE is_base)");

    const { rows } = await client.query('SELECT COUNT(*)::int AS n FROM payment_methods');
    if (rows[0].n === 0) await insertCanadianMethods(client);

    let inserted = 0;
    for (const [slug, locales] of Object.entries(pages)) {
      for (const [locale, page] of Object.entries(locales)) {
        const r = await client.query(
          `INSERT INTO pages (slug, locale, title, body, published, version) VALUES ($1, $2, $3, $4, TRUE, 1)
           ON CONFLICT (slug, locale) DO NOTHING`,
          [slug, locale, page.title, page.body]
        );
        inserted += r.rowCount;
      }
    }
    // "Nuestra historia" nueva (capítulos con animaciones): reemplaza la de versiones anteriores SOLO si nadie la
    // editó (el texto sigue idéntico al original y no hay borrador pendiente)
    const legacyHistory = require('../content/legacyHistory');
    let upgraded = 0;
    for (const [locale, oldBody] of Object.entries(legacyHistory)) {
      const page = pages.history[locale];
      const r = await client.query(
        `UPDATE pages SET title = $3, body = $4, version = version + 1, updated_at = now()
          WHERE slug = 'history' AND locale = $1 AND body = $2 AND draft_body IS NULL AND draft_title IS NULL`,
        [locale, oldBody, page.title, page.body]
      );
      upgraded += r.rowCount;
    }
    if (upgraded) console.log(`"Nuestra historia" actualizada a la versión con capítulos (${upgraded} idioma/s).`);
    // Galería inicial: fotogramas ILUSTRATIVOS de los videos entregados por el propietario.
    // El gerente puede eliminarlos y subir fotos reales del local desde Imágenes.
    // Solo la PRIMERA vez: si después el gerente borra estas imágenes, un despliegue no debe volver a ponerlas
    const seeded = await client.query("SELECT 1 FROM settings WHERE key = 'seed_images_done'");
    const firstRun = seeded.rowCount === 0;
    const gallery = await client.query("SELECT COUNT(*)::int AS n FROM images WHERE entity_type = 'facility'");
    if (firstRun && gallery.rows[0].n === 0) {
      const frames = [
        ['interior-amplio', 'Salón principal de noche'], ['interior-mesa', 'Mesa junto a la ventana'],
        ['interior-barra', 'Barra y estanterías'], ['rincon-chimenea', 'Rincón con chimenea'], ['detalle-taza', 'Detalle de una taza'],
      ];
      for (const [i, [file, alt]] of frames.entries()) {
        await client.query(
          `INSERT INTO images (entity_type, url, alt_text, is_illustrative, source, license, display_order)
           VALUES ('facility', $1, $2, TRUE, 'Fotograma de video entregado por el propietario', 'Por confirmar (ver docs/RECURSOS-Y-LICENCIAS.md)', $3)`,
          [`/media/gallery/${file}.webp`, alt, i]
        );
      }
    }
    // "Nuestra historia": del cafetal a la taza. Fotos ILUSTRATIVAS de Unsplash (no son del negocio).
    const story = await client.query("SELECT COUNT(*)::int AS n FROM images WHERE entity_type = 'gallery'");
    if (firstRun && story.rows[0].n === 0) {
      const photos = [
        ['cafetal', 'Cafetal en las laderas'], ['cosecha', 'Cosecha a mano de cerezas de café'],
        ['cacao', 'Mazorcas de cacao en el árbol'], ['tostado', 'Granos recién tostados'], ['granos', 'Café en grano en saco de yute'],
      ];
      for (const [i, [file, alt]] of photos.entries()) {
        await client.query(
          `INSERT INTO images (entity_type, url, alt_text, is_illustrative, source, license, display_order)
           VALUES ('gallery', $1, $2, TRUE, 'Unsplash', 'Unsplash License (ver docs/RECURSOS-Y-LICENCIAS.md)', $3)`,
          [`/media/historia/${file}.webp`, alt, i]
        );
      }
    }
    await client.query("INSERT INTO settings (key, value) VALUES ('seed_images_done', 'true') ON CONFLICT (key) DO NOTHING");
    await client.query('COMMIT');
    console.log(`Datos de referencia listos (${inserted} página(s) nueva(s)).`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[seed-reference]', err.message);
  process.exit(1);
});
