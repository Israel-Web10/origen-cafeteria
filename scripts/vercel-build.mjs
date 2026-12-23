#!/usr/bin/env node
// Compilación en Vercel (vercel.json): la web y, si hay base de datos, sus tablas y datos de referencia.
//   DEMO_MODE=true  → vista previa: carga además productos y pedidos de ejemplo y pide a los buscadores no mostrarla.
//   ADMIN_EMAIL + ADMIN_PASSWORD → crea la cuenta de administrador si todavía no existe.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const root = new URL('..', import.meta.url);
const at = (p) => new URL(p, root);
createRequire(import.meta.url)('../backend/src/config/vercel.js');
const env = { ...process.env };
// Las tablas se crean por la conexión directa: el repartidor de conexiones no admite todo lo que usan las migraciones
if (env.DATABASE_URL_UNPOOLED) env.DATABASE_URL = env.DATABASE_URL_UNPOOLED;

const run = (cwd, command, args, { optional = false } = {}) => {
  // En Windows npm es un .cmd y necesita la consola
  const r = spawnSync(command, args, { cwd: at(cwd), env, stdio: 'inherit', shell: command === 'npm' && process.platform === 'win32' });
  if (r.status === 0) return;
  console.error(`[vercel] Falló: ${command} ${args[0]}`);
  if (!optional) process.exit(r.status || 1);
};
const db = (file, ...args) => run('backend/', process.execPath, [`scripts/${file}`, ...args]);
const demo = env.DEMO_MODE === 'true';

run('frontend/', 'npm', ['run', 'build']);
if (demo) {
  writeFileSync(at('frontend/dist/robots.txt'), 'User-agent: *\nDisallow: /\n');
  const index = at('frontend/dist/index.html');
  writeFileSync(index, readFileSync(index, 'utf8').replace('</title>', '</title>\n    <meta name="robots" content="noindex, nofollow" />'));
}

// Solo la publicación principal toca la base: una rama de prueba no debe cambiar las tablas del negocio
if (env.DATABASE_URL && env.VERCEL_ENV === 'production') {
  db('migrate.js');
  db('seed-reference.js');
  db('switch-canada.js');
  if (demo) {
    db('seed-dev.js', '--preview', '--with-history');
    db('demo-refresh.js');
  }
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    run('backend/', process.execPath, ['scripts/create-admin.js', '--email', env.ADMIN_EMAIL, '--name', 'Administrador'], { optional: true });
  }
} else console.log('[vercel] Sin base de datos en esta publicación: solo se compila la web.');
