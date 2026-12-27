// Lo que comparten migrate.js y copy-database.js sobre las migraciones.
// Cargar este archivo no lee la configuración ni abre conexiones: copy-database.js corre ANTES de saber con qué base
// va a trabajar la web, y src/config/db.js se queda con la que encuentra la primera vez.
const path = require('path');
const crypto = require('crypto');

const DIR = path.join(__dirname, '..', '..', 'migrations');
const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS schema_migrations (
  name VARCHAR(200) PRIMARY KEY,
  checksum CHAR(64) NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
)`;
/** Huella del archivo, igual con fines de línea de Windows o de Linux. */
const checksum = (sql) => crypto.createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');

module.exports = { DIR, CREATE_TABLE, checksum };
