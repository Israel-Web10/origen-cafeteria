#!/usr/bin/env bash
# Restauración de un respaldo de ORIGEN.
#
# ⚠️  Restaura sobre una base VACÍA o de prueba. Nunca sobre producción sin
#     antes hacer un respaldo nuevo y detener la API.
#
# Uso:
#   PGHOST=... PGUSER=origen_owner PGPASSWORD=... ./restore.sh origen-origen_cafeteria-20261020-033000.dump origen_restaurada
set -euo pipefail

FILE="${1:?Indica el archivo .dump}"
TARGET_DB="${2:?Indica la base de destino (p. ej. origen_restaurada)}"

# Acepta el formato "hash  nombre" (backup.sh, backup.ps1) y el antiguo de Windows (solo el hash)
if [ -f "$FILE.sha256" ]; then
  expected="$(awk 'NR==1 {print tolower($1)}' "$FILE.sha256")"
  actual="$(sha256sum "$FILE" | awk '{print $1}')"
  if [ "$expected" != "$actual" ]; then
    echo "La suma SHA-256 no coincide: el archivo está dañado o fue modificado." >&2
    exit 1
  fi
  echo "Suma SHA-256 correcta."
fi

createdb "$TARGET_DB"
pg_restore --no-owner --no-privileges --exit-on-error --dbname="$TARGET_DB" "$FILE"
# Los respaldos no llevan permisos: sin esto la API (origen_app) no podría leer ni escribir las tablas restauradas
psql -v ON_ERROR_STOP=1 -q -d "$TARGET_DB" -f "$(dirname "$0")/../../database/grants-after-restore.sql"

echo "Restaurado en la base '$TARGET_DB'. Verifica con:"
echo "  psql -d $TARGET_DB -c \"SELECT COUNT(*) FROM orders\""
echo "Si es correcto, apunta DB_NAME a '$TARGET_DB' o renombra las bases con la API detenida."
