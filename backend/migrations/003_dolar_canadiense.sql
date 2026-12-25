-- Dólar canadiense (CAD) como moneda de referencia, igual que USD y EUR.
--
-- Llega DESHABILITADA y sin tipo de cambio: el gerente la habilita en Panel → Monedas y carga la tasa del día
-- con su fuente (p. ej. la cotización del BCB). Los precios y los cobros siguen siendo en bolivianos; CAD solo
-- sirve para mostrar un precio aproximado a quien lo pida.
INSERT INTO currencies (code, name, symbol, decimals, enabled, is_base)
VALUES ('CAD', 'Dólar canadiense', 'CA$', 2, FALSE, FALSE)
ON CONFLICT (code) DO NOTHING;
