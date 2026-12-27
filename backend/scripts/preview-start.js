#!/usr/bin/env node
// Arranque de la VISTA PREVIA pública (render.yaml, plan gratuito de Render, que no tiene "pre-deploy").
// Cada vez que el servicio arranca (también al despertar tras dormirse):
//   1. con NEON_DATABASE_URL, trabaja con esa base; si está vacía y había otra en DATABASE_URL, primero copia todo;
//   2. aplica las migraciones y los datos de referencia;
//   3. siembra los datos de demostración SIN cuentas con contraseñas conocidas (seed-dev --preview), solo si faltan;
//   4. pone al día las fechas de los pedidos de demostración, para que el panel siempre tenga ventas recientes;
//   5. crea el administrador del dueño si se dieron ADMIN_EMAIL y ADMIN_PASSWORD (si ya existe, no lo toca);
//   6. arranca la API, que sirve también la web (SERVE_FRONTEND).
// Si algo falla antes del último paso, el arranque se detiene y Render deja en línea la versión anterior.
// Se niega a correr sin DEMO_MODE=true: nunca es el arranque de la instalación real del negocio.
require('dotenv').config();
const path = require('path');
const { spawnSync } = require('child_process');
const { copyDatabase, cleanUrl, pastedUrl, isInternal } = require('./copy-database');

if (process.env.DEMO_MODE !== 'true') {
  console.error('[preview] Este arranque es solo para la vista previa pública (DEMO_MODE=true).');
  process.exit(1);
}

// optional: un fallo solo se avisa (p. ej. una ADMIN_PASSWORD débil no debe dejar la web caída)
const run = (file, args = [], { optional = false } = {}) => {
  const r = spawnSync(process.execPath, [path.join(__dirname, file), ...args], { stdio: 'inherit', env: process.env });
  if (r.status === 0) return;
  console.error(`[preview] Falló ${file}.`);
  if (!optional) process.exit(r.status || 1);
};

/** Base de Neon: gratuita y sin fecha de vencimiento (la gratuita de Render se borra a los 30 días). */
async function useNeon() {
  if (!process.env.NEON_DATABASE_URL) return;
  const previous = process.env.DATABASE_URL;
  const next = pastedUrl(process.env.NEON_DATABASE_URL);
  if (!next) throw new Error('NEON_DATABASE_URL no es la dirección de una base: debe empezar con postgresql://.');
  if (previous && cleanUrl(previous) !== next) await copyDatabase({ from: previous, to: next });
  process.env.DATABASE_URL = next;
  process.env.DB_SSL = isInternal(next) ? 'disable' : 'verify-full';
  // La base gratis tiene un tope de horas al mes y descansa cuando nadie la consulta: el trabajador de los reportes se
  // enciende solo cuando alguien pide uno
  process.env.JOBS_WORKER = process.env.JOBS_WORKER || 'on-demand';
}

async function main() {
  await useNeon();
  run('migrate.js');
  run('seed-reference.js');
  run('switch-canada.js'); // no hace nada si la base ya trabaja en dólares canadienses
  run('seed-dev.js', ['--preview', '--with-history']);
  run('demo-refresh.js');
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    run('create-admin.js', ['--email', process.env.ADMIN_EMAIL, '--name', 'Administrador (vista previa)'], { optional: true });
  }
  require('../src/cluster');
}

main().catch((err) => {
  console.error(`[preview] ${err.message}`);
  process.exit(1);
});
