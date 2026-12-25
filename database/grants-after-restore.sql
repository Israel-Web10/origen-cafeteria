-- ============================================================
-- ORIGEN — Permisos después de RESTAURAR un respaldo
--
-- Los respaldos se hacen con --no-owner --no-privileges: al restaurarlos en una base nueva las tablas quedan a
-- nombre de quien restaura y SIN los permisos de origen_app. Sin este paso la API arranca pero cada consulta
-- falla con "permission denied". Lo ejecutan solos restore.sh y restore.ps1; a mano:
--   psql -d origen_restaurada -v ON_ERROR_STOP=1 -f database/grants-after-restore.sql
--
-- Debe ejecutarlo el dueño de las tablas restauradas (origen_owner) o un superusuario.
-- Si los roles de database/roles.sql no existen (instalación de desarrollo con un solo usuario), no hace nada.
-- ============================================================
DO $$
DECLARE
  can_set_defaults boolean := current_user = 'origen_owner'
    OR (SELECT rolsuper FROM pg_roles WHERE rolname = current_user);
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'origen_app') THEN
    GRANT USAGE ON SCHEMA public TO origen_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO origen_app;
    GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO origen_app;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO origen_app;
    RAISE NOTICE 'Permisos de origen_app restablecidos.';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'origen_backup') THEN
    GRANT USAGE ON SCHEMA public TO origen_backup;
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO origen_backup;
    GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO origen_backup;
    RAISE NOTICE 'Permisos de origen_backup restablecidos.';
  END IF;
  -- Permisos por defecto de esta base (las migraciones futuras crean tablas como origen_owner)
  IF can_set_defaults AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'origen_owner')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'origen_app')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'origen_backup') THEN
    ALTER DEFAULT PRIVILEGES FOR ROLE origen_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO origen_app;
    ALTER DEFAULT PRIVILEGES FOR ROLE origen_owner IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO origen_app;
    ALTER DEFAULT PRIVILEGES FOR ROLE origen_owner IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO origen_app;
    ALTER DEFAULT PRIVILEGES FOR ROLE origen_owner IN SCHEMA public GRANT SELECT ON TABLES TO origen_backup;
    ALTER DEFAULT PRIVILEGES FOR ROLE origen_owner IN SCHEMA public GRANT SELECT ON SEQUENCES TO origen_backup;
  END IF;
END $$;
