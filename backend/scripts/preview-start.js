#!/usr/bin/env node
// Arranque de la VISTA PREVIA pública (render.yaml, plan gratuito de Render, que no tiene "pre-deploy").
// Cada vez que el servicio arranca (también al despertar tras dormirse):
//   1. aplica las migraciones y los datos de referencia;
//   2. siembra los datos de demostración SIN cuentas con contraseñas conocidas (seed-dev --preview), solo si faltan;
//   3. pone al día las fechas de los pedidos de demostración, para que el panel siempre tenga ventas recientes;
//   4. crea el administrador del dueño si se dieron ADMIN_EMAIL y ADMIN_PASSWORD (si ya existe, no lo toca);
//   5. arranca la API, que sirve también la web (SERVE_FRONTEND).
// Se niega a correr sin DEMO_MODE=true: nunca es el arranque de la instalación real del negocio.
require('dotenv').config();
const path = require('path');
const { spawnSync } = require('child_process');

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

run('migrate.js');
run('seed-reference.js');
run('switch-canada.js'); // no hace nada si la base ya trabaja en dólares canadienses
run('seed-dev.js', ['--preview', '--with-history']);
run('demo-refresh.js');
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  run('create-admin.js', ['--email', process.env.ADMIN_EMAIL, '--name', 'Administrador (vista previa)'], { optional: true });
}
require('../src/cluster');
