# Restauración de un respaldo de ORIGEN en Windows.
# Restaura SIEMPRE en una base nueva; nunca sobre producción sin respaldo previo y con la API detenida.
#
#   $env:PGPASSWORD = "contraseña_de_origen_owner"
#   .\restore.ps1 -File "D:\Respaldos\Origen\origen-origen_cafeteria-20261020-033000.dump" -TargetDatabase origen_restaurada
param(
  [Parameter(Mandatory = $true)][string]$File,
  [Parameter(Mandatory = $true)][string]$TargetDatabase,
  [string]$DbHost = "localhost",
  [int]$Port = 5432,
  [string]$User = "origen_owner",
  [string]$PgBin = "C:\Program Files\PostgreSQL\17\bin"
)
$ErrorActionPreference = "Stop"
if (Test-Path "$File.sha256") {
  # Formato "hash  nombre" (backup.sh y backup.ps1 actuales) o solo el hash (respaldos antiguos)
  $expected = ((Get-Content "$File.sha256" -TotalCount 1).Trim() -split '\s+')[0]
  $actual = (Get-FileHash $File -Algorithm SHA256).Hash
  if ($expected -ne $actual) { throw "La suma SHA-256 no coincide: el archivo está dañado o fue modificado." }
}
& "$PgBin\createdb.exe" --host=$DbHost --port=$Port --username=$User $TargetDatabase
if ($LASTEXITCODE -ne 0) { throw "No se pudo crear la base $TargetDatabase" }
& "$PgBin\pg_restore.exe" --host=$DbHost --port=$Port --username=$User --no-owner --no-privileges --exit-on-error --dbname=$TargetDatabase $File
if ($LASTEXITCODE -ne 0) { throw "pg_restore falló" }
# Los respaldos no llevan permisos: sin esto la API (origen_app) no podría leer ni escribir las tablas restauradas
$grants = Join-Path $PSScriptRoot "..\..\database\grants-after-restore.sql"
& "$PgBin\psql.exe" --host=$DbHost --port=$Port --username=$User -v ON_ERROR_STOP=1 -q --dbname=$TargetDatabase --file="$grants"
if ($LASTEXITCODE -ne 0) { throw "No se pudieron restablecer los permisos (database/grants-after-restore.sql)" }
Write-Output "Restaurado en '$TargetDatabase'. Verifica los datos antes de usarla."
