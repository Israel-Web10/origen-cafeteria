-- Índice para buscar los movimientos de inventario de un pedido.
--
-- Al cancelar un pedido se buscan sus movimientos de venta para reponer el stock exacto. Sin este índice
-- PostgreSQL recorría la tabla completa, que crece con cada venta: con 14 meses de un local concurrido
-- (139.000 movimientos) cada búsqueda leía todas las filas (13 ms) y el tiempo seguía subiendo con el
-- historial. La prueba de carga (npm run test:load) lo detectó. Con el índice es una búsqueda directa.
--
-- Solo las ventas y anulaciones tienen order_id; el índice parcial deja fuera las entradas, ajustes y mermas.
CREATE INDEX IF NOT EXISTS stock_movements_order_idx ON stock_movements (order_id) WHERE order_id IS NOT NULL;
