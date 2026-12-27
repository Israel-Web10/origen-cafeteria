#!/usr/bin/env node
// Copia COMPLETA de una base de ORIGEN a otra vacía, para cambiar de proveedor sin perder datos. La vista previa la usa
// al arrancar (preview-start.js) para pasar de la base gratuita de Render, que vence a los 30 días, a la de Neon.
//
//   $env:COPY_FROM_DATABASE_URL="postgres://…"; $env:DATABASE_URL="postgres://…"; node scripts/copy-database.js
//
//  - Solo escribe si la base nueva NO tiene ninguna tabla. Si ya tiene, no toca nada: se puede correr en cada arranque.
//  - Todo va en una transacción: o queda la copia completa y comprobada, o la base nueva sigue vacía.
//  - La anterior se lee en modo de solo lectura y con una foto fija de los datos: nunca se modifica.
//  - Antes de confirmar compara, tabla por tabla, la cantidad de filas y la huella de todo su contenido.
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const migrations = require('./lib/migration-files');

const ident = (name) => `"${String(name).replace(/"/g, '""')}"`;
const table = (name) => `public.${ident(name)}`;

/** Misma máquina o red privada del proveedor (p. ej. "dpg-abc-a" dentro de Render): nombre de servidor sin puntos. */
function isInternal(url) {
  const { hostname } = new URL(url);
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname) || !hostname.includes('.');
}

/** Quita de la dirección las opciones de cifrado: las decide quien se conecta (fuera de la red privada, siempre verificado). */
function cleanUrl(url) {
  const u = new URL(String(url).trim());
  for (const key of ['sslmode', 'channel_binding']) u.searchParams.delete(key);
  return u.toString();
}

/**
 * Dirección tal como la pegó una persona: también con espacios, comillas o el comando completo ("psql 'postgresql://…'").
 * Devuelve la conexión directa: el repartidor de Neon ("-pooler") no sirve para las migraciones, que bloquean la base
 * mientras corren. Si no hay ninguna dirección, devuelve null.
 */
function pastedUrl(text) {
  const found = /postgres(?:ql)?:\/\/[^\s'"]+/.exec(text || '');
  return found && URL.canParse(found[0]) ? cleanUrl(found[0].replace(/-pooler\./, '.')) : null;
}

function client(url) {
  const c = new Client({
    connectionString: cleanUrl(url), ssl: isInternal(url) ? false : { rejectUnauthorized: true },
    connectionTimeoutMillis: 20_000, application_name: 'origen-copia',
  });
  c.on('error', () => {}); // si se corta la conexión, falla la consulta en curso: ahí se informa
  return c;
}
const open = (db, which) => db.connect().catch((err) => { throw new Error(`No se pudo abrir la base ${which}: ${err.message}`, { cause: err }); });

// Las dos bases escriben fechas, números y binarios igual: así el texto de una fila se puede volver a leer y comparar.
// Con SET LOCAL vale solo dentro de la transacción.
const SESSION = `SET LOCAL search_path = public; SET LOCAL TimeZone = 'UTC'; SET LOCAL DateStyle = 'ISO, YMD';
  SET LOCAL IntervalStyle = 'postgres'; SET LOCAL extra_float_digits = 1; SET LOCAL bytea_output = 'hex';
  SET LOCAL statement_timeout = 0; SET LOCAL idle_in_transaction_session_timeout = 0`;

/** Tablas y columnas, en orden: las dos bases deben tener exactamente la misma estructura. */
async function columns(db) {
  return (await db.query(
    `SELECT c.relname AS "table", a.attname AS "column", format_type(a.atttypid, a.atttypmod) AS type
       FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
      WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND a.attnum > 0 AND NOT a.attisdropped
      ORDER BY c.relname COLLATE "C", a.attnum`
  )).rows;
}

/** Primero las tablas de las que dependen las demás (p. ej. usuarios antes que pedidos). */
function byDependency(names, links) {
  const pending = new Set(names);
  const order = [];
  while (pending.size) {
    const ready = [...pending].filter((n) => !links.some((l) => l.child === n && pending.has(l.parent)));
    if (!ready.length) throw new Error(`Hay tablas que dependen unas de otras en círculo: ${[...pending].join(', ')}.`);
    for (const n of ready) { pending.delete(n); order.push(n); }
  }
  return order;
}

/** De cada tabla, cantidad de filas y huella de todo el contenido, sin importar en qué orden esté guardado. */
async function fingerprints(db, names) {
  return (await db.query(names.map((name, i) =>
    `SELECT ${i} AS i, count(*)::int AS rows, md5(coalesce(string_agg(md5(row_::text), '' ORDER BY md5(row_::text) COLLATE "C"), '')) AS hash
       FROM ${table(name)} row_`
  ).join(' UNION ALL ') + ' ORDER BY i')).rows;
}

/** Numeración de pedidos, usuarios, etc.: en la base nueva sigue desde donde iba. */
async function copySequences(src, dst) {
  const names = (await src.query("SELECT sequencename AS name FROM pg_sequences WHERE schemaname = 'public'")).rows.map((r) => table(r.name));
  if (!names.length) return;
  const { rows } = await src.query(names.map((name, i) => `SELECT ${i} AS i, last_value::text AS last, is_called AS called FROM ${name}`).join(' UNION ALL '));
  await dst.query(
    'SELECT setval(s.name::regclass, s.last::bigint, s.called) FROM unnest($1::text[], $2::text[], $3::boolean[]) AS s(name, last, called)',
    [rows.map((r) => names[r.i]), rows.map((r) => r.last), rows.map((r) => r.called)]
  );
}

/** Crea en la base nueva las mismas tablas, con las mismas migraciones que ya tiene la anterior. */
async function createSchema(src, dst) {
  const known = (await src.query("SELECT to_regclass('public.schema_migrations') IS NOT NULL AS ok")).rows[0].ok;
  if (!known) throw new Error('La base anterior no es de ORIGEN o está vacía (no tiene schema_migrations).');
  const applied = (await src.query('SELECT name, checksum FROM schema_migrations ORDER BY name')).rows;
  await dst.query(migrations.CREATE_TABLE);
  for (const { name, checksum } of applied) {
    const file = path.join(migrations.DIR, path.basename(name));
    const sql = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    if (sql === null || migrations.checksum(sql) !== checksum) throw new Error(`La migración ${name} de la base anterior no es la de este código.`);
    await dst.query(sql);
  }
}

async function copyRows(src, dst, name, batch) {
  await src.query(`DECLARE copy_rows NO SCROLL CURSOR FOR SELECT row_::text AS row FROM ${table(name)} row_`);
  for (;;) {
    const { rows } = await src.query(`FETCH ${batch} FROM copy_rows`);
    if (!rows.length) break;
    await dst.query(`INSERT INTO ${table(name)} SELECT * FROM unnest($1::${table(name)}[])`, [rows.map((r) => r.row)]);
  }
  await src.query('CLOSE copy_rows');
}

/**
 * Copia la base `from` en la base `to` solo si `to` no tiene ninguna tabla.
 * Devuelve { copied, tables, rows }. Ante cualquier problema lanza el error y la base nueva queda como estaba.
 */
async function copyDatabase({ from, to, log = console.log }) {
  const src = client(from);
  const dst = client(to);
  try {
    await open(dst, 'nueva');
    await dst.query('BEGIN');
    await dst.query(SESSION);
    await dst.query('SELECT pg_advisory_xact_lock(727002)'); // dos arranques a la vez: el segundo espera y encuentra la copia hecha
    if ((await columns(dst)).length) return { copied: false, tables: 0, rows: 0 };

    await open(src, 'anterior, y la nueva está vacía');
    await src.query('BEGIN ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    await src.query(SESSION);
    await createSchema(src, dst);
    const structure = await columns(src);
    if (JSON.stringify(structure) !== JSON.stringify(await columns(dst))) throw new Error('Las tablas de las dos bases no tienen la misma estructura.');

    const names = [...new Set(structure.map((c) => c.table))];
    const links = (await src.query(
      `SELECT c.relname AS child, p.relname AS parent FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_class p ON p.oid = k.confrelid
        WHERE k.contype = 'f' AND k.connamespace = 'public'::regnamespace`
    )).rows;
    await dst.query(`TRUNCATE ${names.map(table).join(', ')}`); // las tablas recién creadas solo traen lo que insertan las migraciones
    for (const name of byDependency(names, links)) {
      const files = structure.some((c) => c.table === name && c.type === 'bytea');
      await copyRows(src, dst, name, files ? 1 : 500); // las fotos, de una en una: el servidor gratuito tiene poca memoria
    }
    await copySequences(src, dst);

    const [before, after] = await Promise.all([fingerprints(src, names), fingerprints(dst, names)]);
    names.forEach((name, i) => {
      if (before[i].rows === after[i].rows && before[i].hash === after[i].hash) return;
      throw new Error(`La copia de "${name}" no coincide con el original (${before[i].rows} filas allá, ${after[i].rows} aquí).`);
    });
    await dst.query('COMMIT');
    await dst.query('ANALYZE').catch(() => {}); // estadísticas para que las consultas vayan rápido desde el principio
    const rows = after.reduce((sum, t) => sum + t.rows, 0);
    log(`Base copiada y comprobada: ${names.length} tablas, ${rows} filas (${names.map((n, i) => `${n} ${after[i].rows}`).filter((t) => !t.endsWith(' 0')).join(', ')}).`);
    return { copied: true, tables: names.length, rows };
  } finally {
    // Cerrar sin COMMIT deshace todo lo de esa conexión
    await Promise.all([src, dst].map((c) => c.end().catch(() => {})));
  }
}

module.exports = { copyDatabase, cleanUrl, pastedUrl, isInternal, byDependency };

if (require.main === module) {
  require('dotenv').config();
  const { COPY_FROM_DATABASE_URL: from, DATABASE_URL: to } = process.env;
  if (!from || !to) {
    console.error('Faltan COPY_FROM_DATABASE_URL (la base actual) y DATABASE_URL (la nueva, vacía).');
    process.exit(1);
  }
  copyDatabase({ from, to })
    .then((r) => { if (!r.copied) console.log('La base nueva ya tiene tablas: no se copió nada.'); })
    .catch((err) => { console.error(`[copy-database] ${err.message}`); process.exitCode = 1; });
}
