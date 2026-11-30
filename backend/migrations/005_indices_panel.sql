-- Índices para listados del panel que crecen con el historial (revisión de rendimiento, 30-11-2026).
--
-- - Movimientos de inventario: la página lista los más recientes primero; con 139.000 movimientos (14 meses)
--   PostgreSQL tenía que ordenar la tabla entera antes de mostrar los primeros 100.
-- - Alertas de vencimiento: buscaban entradas con fecha de vencimiento recorriendo toda la tabla.
CREATE INDEX IF NOT EXISTS stock_movements_created_id_idx ON stock_movements (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS stock_movements_expiring_idx ON stock_movements (expires_at) WHERE type = 'entrada' AND expires_at IS NOT NULL;
-- Auditoría filtrada por tipo de registro y fecha
CREATE INDEX IF NOT EXISTS audit_log_entity_created_idx ON audit_log (entity, created_at DESC);
