-- Cola de trabajos largos (reportes PDF/Excel) en PostgreSQL, sin servicios nuevos.
--
-- Medición del 29-11-2026 con 14 meses de pedidos: el Excel anual de pedidos (40.342 filas) congelaba el
-- servidor 1,1 s y el de movimientos 1,6 s (nadie más recibía respuesta); los PDF grandes usaban 7–11 s de
-- CPU dentro de la petición. Ahora la petición solo encola el trabajo y un proceso aparte lo genera.
--
-- - El proceso trabajador toma los trabajos con FOR UPDATE SKIP LOCKED: dos trabajadores nunca toman el mismo.
-- - dedupe_key: si alguien pide el mismo reporte dos veces (doble clic, dos pestañas) mientras el primero sigue
--   en cola o en curso, se devuelve el mismo trabajo en vez de generar dos.
-- - El archivo se guarda en el almacenamiento PRIVADO y se borra a las 24 horas.
CREATE TABLE jobs (
  id           BIGSERIAL PRIMARY KEY,
  kind         VARCHAR(40)  NOT NULL CHECK (kind IN ('report')),
  params       JSONB        NOT NULL,
  dedupe_key   VARCHAR(120) NOT NULL,
  status       VARCHAR(12)  NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'done', 'failed')),
  attempts     SMALLINT     NOT NULL DEFAULT 0,
  created_by   INTEGER      REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  started_at   TIMESTAMPTZ,
  finished_at  TIMESTAMPTZ,
  result_key   VARCHAR(120),
  result_name  VARCHAR(160),
  result_size  INTEGER,
  rows_count   INTEGER,
  error        VARCHAR(300)
);

-- Siguiente trabajo pendiente, en orden de llegada
CREATE INDEX jobs_queue_idx ON jobs (created_at) WHERE status = 'queued';
-- "Mis reportes" del panel
CREATE INDEX jobs_user_idx ON jobs (created_by, created_at DESC);
-- Un mismo trabajo activo no se duplica, aunque lleguen dos peticiones en el mismo instante
CREATE UNIQUE INDEX jobs_dedupe_active_uq ON jobs (dedupe_key) WHERE status IN ('queued', 'running');
