#!/usr/bin/env bash
# Respaldo de la base de datos de ORIGEN (Linux / macOS / servidor).
#
# Uso:
#   PGHOST=... PGPORT=5432 PGUSER=origen_backup PGPASSWORD=... PGDATABASE=origen_cafeteria \
#   BACKUP_DIR=/var/backups/origen KEEP_DAYS=30 ./backup.sh
#
# Programar a diario con cron (03:30). PGHOST=127.0.0.1 hace que use contraseña por TCP (sin él, psql intenta el
# socket local con autenticación "peer", que falla porque el usuario del sistema no es origen_backup):
#   30 3 * * * PGHOST=127.0.0.1 PGUSER=origen_backup PGPASSWORD=... PGDATABASE=origen_cafeteria BACKUP_DIR=/opt/origen/backups /opt/origen/backend/scripts/backup.sh >> /opt/origen/backups/backup.log 2>&1
#
# Genera un archivo .dump (formato custom de pg_dump, comprimido) con fecha y una
# suma SHA-256 para verificar integridad. Copia los respaldos FUERA del servidor
# (otro disco, almacenamiento en la nube o una computadora del negocio).
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-30}"
DB="${PGDATABASE:-origen_cafeteria}"
STAMP="$(date +%Y%m%d-%H%M%S)"
FILE="$BACKUP_DIR/origen-$DB-$STAMP.dump"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

pg_dump --format=custom --compress=9 --no-owner --no-privileges --file="$FILE" "$DB"
# Formato "hash  nombre" (el de sha256sum), con el nombre SIN ruta: la suma sigue valiendo al copiar el respaldo
# a otro disco o a Windows (restore.ps1 lee el mismo formato).
(cd "$BACKUP_DIR" && sha256sum "$(basename "$FILE")" > "$(basename "$FILE").sha256")
chmod 600 "$FILE" "$FILE.sha256"

# Comprobación básica: el archivo debe poder listarse
pg_restore --list "$FILE" > /dev/null

# Rotación
find "$BACKUP_DIR" -name 'origen-*.dump*' -mtime +"$KEEP_DAYS" -delete

echo "[$(date -Iseconds)] Respaldo OK: $FILE ($(du -h "$FILE" | cut -f1))"
