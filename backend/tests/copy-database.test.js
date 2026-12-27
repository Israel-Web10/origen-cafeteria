// Mudanza de la base a otro proveedor (scripts/copy-database.js): la copia queda completa y comprobada, o no queda nada.
const test = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('pg');
const { pool, resetDatabase, createUser, PNG_1PX } = require('./helpers');
const env = require('../src/config/env');
const { copyDatabase, cleanUrl, pastedUrl, isInternal, byDependency } = require('../scripts/copy-database');

const TARGET = 'origen_copia_test';
const ODD = 'Ñandú "comillas" \'simples\' \\ barra, coma; (paréntesis) {llaves} NULL\nsegunda línea\t☕';
const log = () => {};
let from;
let to;
let denied = false;

function urlFor(database) {
  const u = new URL(env.DATABASE_URL || `postgres://${env.DB_HOST}:${env.DB_PORT}/`);
  if (!env.DATABASE_URL) { u.username = encodeURIComponent(env.DB_USER); u.password = encodeURIComponent(env.DB_PASSWORD); }
  u.pathname = `/${database}`;
  return u.toString();
}

async function inTarget(fn) {
  const c = new Client({ connectionString: to });
  await c.connect();
  try { return await fn(c); } finally { await c.end(); }
}
const tableCount = () => inTarget(async (c) => (await c.query("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname = 'public'")).rows[0].n);

test.before(async () => {
  await resetDatabase();
  from = urlFor((await pool.query('SELECT current_database() AS name')).rows[0].name);
  to = urlFor(TARGET);
  const user = await createUser('client', 'mudanza@test.local');
  await pool.query('UPDATE users SET name = $1 WHERE id = $2', [ODD.slice(0, 100), user.id]);
  await pool.query("INSERT INTO categories (name, slug, description) VALUES ('Cafés', 'cafes', $1), ('Vacía', 'vacia', ''), ('Sin texto', 'sin-texto', NULL)", [ODD]);
  await pool.query("INSERT INTO products (category_id, name, slug, price_cents) SELECT id, 'Mocaccino', 'mocaccino', 375 FROM categories WHERE slug = 'cafes'");
  await pool.query("INSERT INTO stored_files (bucket, key, mime, data) VALUES ('public', '2026-12/a.png', 'image/png', $1), ('private', '2026-12/b.png', 'image/png', '')", [PNG_1PX]);
  await pool.query("SELECT setval('orders_id_seq', 4321)");
});

// Cada prueba empieza con la base nueva vacía. Sin permiso para crear bases (p. ej. el usuario de la app en una PC) se omiten.
test.beforeEach(async () => {
  try {
    await pool.query(`DROP DATABASE IF EXISTS ${TARGET} WITH (FORCE)`);
    await pool.query(`CREATE DATABASE ${TARGET}`);
  } catch (err) {
    if (err.code !== '42501') throw err;
    denied = true;
  }
});
test.after(async () => {
  if (!denied) await pool.query(`DROP DATABASE IF EXISTS ${TARGET} WITH (FORCE)`);
  await pool.end();
});

test('copia todo: textos raros, vacíos y nulos, archivos, fechas exactas y numeración', async (t) => {
  if (denied) return t.skip('el usuario de pruebas no puede crear bases');
  const lines = [];
  const result = await copyDatabase({ from, to, log: (m) => lines.push(m) });
  assert.equal(result.copied, true);
  assert.match(lines.join(), /Base copiada y comprobada: 33 tablas/);

  const read = `SELECT (SELECT json_agg(c ORDER BY id) FROM categories c)::text AS categories, (SELECT json_agg(u ORDER BY id) FROM users u)::text AS users,
    (SELECT json_agg(f ORDER BY key) FROM stored_files f)::text AS files, (SELECT json_agg(m ORDER BY name) FROM schema_migrations m)::text AS migrations,
    (SELECT json_agg(s ORDER BY key) FROM settings s)::text AS settings, (SELECT json_agg(p ORDER BY slug, locale) FROM pages p)::text AS pages`;
  const original = (await pool.query(read)).rows[0];
  await inTarget(async (c) => {
    assert.deepEqual((await c.query(read)).rows[0], original);
    const [full, empty, none] = (await c.query('SELECT description FROM categories ORDER BY id')).rows;
    assert.deepEqual([full.description, empty.description, none.description], [ODD, '', null]);
    assert.ok((await c.query("SELECT data FROM stored_files WHERE key = '2026-12/a.png'")).rows[0].data.equals(PNG_1PX));
    assert.equal(Number((await c.query("SELECT nextval('orders_id_seq') AS n")).rows[0].n), 4322, 'los pedidos siguen con el número que toca');
    // Las reglas también viajan: un producto no puede apuntar a una categoría que no existe
    await assert.rejects(c.query("INSERT INTO products (category_id, name, slug, price_cents) VALUES (999999, 'X', 'x', 100)"), { code: '23503' });
  });
});

test('si la base nueva ya tiene tablas, no la toca (se puede correr en cada arranque)', async (t) => {
  if (denied) return t.skip('el usuario de pruebas no puede crear bases');
  await copyDatabase({ from, to, log });
  await inTarget((c) => c.query("UPDATE categories SET name = 'Cambiada después de la mudanza' WHERE slug = 'cafes'"));
  assert.deepEqual(await copyDatabase({ from, to, log }), { copied: false, tables: 0, rows: 0 });
  // Ni siquiera necesita la base anterior: puede haberse borrado
  assert.equal((await copyDatabase({ from: 'postgres://nadie@127.0.0.1:1/borrada', to, log })).copied, false);
  assert.equal(await inTarget(async (c) => (await c.query("SELECT name FROM categories WHERE slug = 'cafes'")).rows[0].name), 'Cambiada después de la mudanza');
});

test('dos arranques a la vez hacen una sola copia', async (t) => {
  if (denied) return t.skip('el usuario de pruebas no puede crear bases');
  const results = await Promise.all([copyDatabase({ from, to, log }), copyDatabase({ from, to, log })]);
  assert.deepEqual(results.map((r) => r.copied).sort(), [false, true]);
  assert.equal(await inTarget(async (c) => (await c.query('SELECT count(*)::int AS n FROM categories')).rows[0].n), 3);
});

test('si algo falla a mitad de camino, la base nueva queda vacía y la anterior igual', async (t) => {
  if (denied) return t.skip('el usuario de pruebas no puede crear bases');
  await assert.rejects(copyDatabase({ from: 'postgres://nadie@127.0.0.1:1/apagada', to, log }), /No se pudo abrir la base anterior/);
  assert.equal(await tableCount(), 0, 'la base anterior no responde');

  const real = Client.prototype.query;
  t.after(() => { Client.prototype.query = real; });
  Client.prototype.query = function lossy(text, params, ...rest) {
    const lost = typeof text === 'string' && text.startsWith('INSERT INTO public."stored_files"'); // se pierde un archivo por el camino
    return real.call(this, text, lost ? [[]] : params, ...rest);
  };
  await assert.rejects(copyDatabase({ from, to, log }), /"stored_files" no coincide con el original \(2 filas allá, 0 aquí\)/);
  Client.prototype.query = real;
  assert.equal(await tableCount(), 0, 'una copia distinta del original no se guarda');

  await pool.query('CREATE TABLE extra_test (id INT)');
  await assert.rejects(copyDatabase({ from, to, log }), /no tienen la misma estructura/);
  await pool.query('DROP TABLE extra_test');
  assert.equal(await tableCount(), 0, 'la base anterior tiene tablas que este código no conoce');
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM stored_files')).rows[0].n, 2);
});

test('la dirección pegada se entiende con comillas, con el comando completo o con la del repartidor', () => {
  const direct = 'postgresql://u:c-_.e@ep-x-1.c-2.us-east-1.aws.neon.tech/tienda';
  for (const text of [direct, `  ${direct}?sslmode=require&channel_binding=require\n`, `psql '${direct}?sslmode=require'`, `DATABASE_URL="${direct}"`,
    direct.replace('ep-x-1.', 'ep-x-1-pooler.')]) assert.equal(pastedUrl(text), direct);
  for (const text of ['', undefined, 'https://neon.com', 'hola']) assert.equal(pastedUrl(text), null);
  assert.equal(cleanUrl(`${direct}?sslmode=require&application_name=x`), `${direct}?application_name=x`);
  assert.equal(isInternal(direct), false);
  assert.equal(isInternal('postgresql://usuario@dpg-abc123-a/origen_preview'), true, 'red privada de Render');
});

test('orden de copia: primero las tablas de las que dependen las demás', () => {
  const links = [{ child: 'pedidos', parent: 'usuarios' }, { child: 'pagos', parent: 'pedidos' }, { child: 'pagos', parent: 'usuarios' }];
  assert.deepEqual(byDependency(['pagos', 'pedidos', 'usuarios'], links), ['usuarios', 'pedidos', 'pagos']);
  assert.throws(() => byDependency(['a', 'b'], [{ child: 'a', parent: 'b' }, { child: 'b', parent: 'a' }]), /en círculo: a, b/);
});
