// Impuestos de venta en Canadá, siempre calculados en el servidor y en centavos enteros.
//
// La tasa depende de la PROVINCIA DONDE SE ENTREGA (recoger = la del local), no de dónde esté registrada la
// empresa. Los porcentajes se guardan en milésimas (9975 = 9,975 %) para no usar decimales flotantes.
// Tasas revisadas el 2026-12-22 (fuentes en docs/CANADA.md). Antes de abrir, las confirma el contador.
//
// Solo se cobra si el negocio está registrado: tax_enabled = "true" exige un número de GST/HST (settingsService).
const GST = { code: 'GST', milli: 5000 };
const PROVINCES = {
  ON: { name: 'Ontario', taxes: [{ code: 'HST', milli: 13000 }] },
  QC: { name: 'Québec', taxes: [GST, { code: 'QST', milli: 9975 }] },
  BC: { name: 'British Columbia', taxes: [GST, { code: 'PST', milli: 7000 }], check: true },
  AB: { name: 'Alberta', taxes: [GST] },
  MB: { name: 'Manitoba', taxes: [GST, { code: 'RST', milli: 7000 }], check: true },
  SK: { name: 'Saskatchewan', taxes: [GST, { code: 'PST', milli: 6000 }], check: true },
  NS: { name: 'Nova Scotia', taxes: [{ code: 'HST', milli: 14000 }] },
  NB: { name: 'New Brunswick', taxes: [{ code: 'HST', milli: 15000 }] },
  NL: { name: 'Newfoundland and Labrador', taxes: [{ code: 'HST', milli: 15000 }] },
  PE: { name: 'Prince Edward Island', taxes: [{ code: 'HST', milli: 15000 }] },
  NT: { name: 'Northwest Territories', taxes: [GST] },
  NU: { name: 'Nunavut', taxes: [GST] },
  YT: { name: 'Yukon', taxes: [GST] },
};
const PROVINCE_CODES = Object.keys(PROVINCES);
const CATEGORIES = ['standard', 'prepared', 'zero'];

// Ontario devuelve en caja el 8 % provincial de la comida y bebida preparada si el total preparado es de CA$4 o menos
const ON_PREPARED_LIMIT_CENTS = 400;

const rateLabel = (milli) => String(milli / 1000);
const amountOf = (base, milli, included) =>
  included ? base - Math.round((base * 100000) / (100000 + milli)) : Math.round((base * milli) / 100000);

/**
 * lines: [{ tax_category, amount_cents }] con el descuento ya restado.
 * Devuelve { region, included, tax_cents, lines: [{ code, rate, base_cents, amount_cents }] }.
 * El impuesto se redondea una sola vez por tasa, sobre la suma, y no producto por producto.
 */
function compute({ lines, deliveryFeeCents = 0, settings, region }) {
  const included = settings.prices_include_tax === 'true';
  const code = PROVINCES[region] ? region : PROVINCES[settings.province] ? settings.province : 'ON';
  const empty = { region: code, included, tax_cents: 0, lines: [] };
  if (settings.tax_enabled !== 'true') return empty;

  const sum = (cat) => lines.filter((l) => (l.tax_category || 'standard') === cat).reduce((s, l) => s + l.amount_cents, 0);
  let standard = sum('standard');
  const prepared = sum('prepared');
  // El envío sigue el tratamiento de lo que se lleva: si todo es de tasa 0 %, no lleva impuesto
  if (standard + prepared > 0) standard += deliveryFeeCents;

  // Dos grupos: tasa completa y (solo Ontario, compras preparadas pequeñas) únicamente la parte federal
  const reduced = code === 'ON' && prepared > 0 && prepared <= ON_PREPARED_LIMIT_CENTS;
  const groups = [
    { base: standard + (reduced ? 0 : prepared), taxes: PROVINCES[code].taxes },
    { base: reduced ? prepared : 0, taxes: [GST] },
  ].filter((g) => g.base > 0);

  const out = [];
  for (const g of groups) {
    // Con precios que ya incluyen el impuesto hay que separar primero la suma de tasas y luego repartirla
    const totalMilli = g.taxes.reduce((s, t) => s + t.milli, 0);
    const totalTax = amountOf(g.base, totalMilli, included);
    const net = included ? g.base - totalTax : g.base;
    let left = totalTax;
    g.taxes.forEach((t, i) => {
      const amount = !included ? amountOf(g.base, t.milli, false) : i === g.taxes.length - 1 ? left : Math.round((net * t.milli) / 100000);
      left -= amount;
      out.push({ code: t.code, rate: rateLabel(t.milli), base_cents: net, amount_cents: amount });
    });
  }
  return { region: code, included, tax_cents: out.reduce((s, l) => s + l.amount_cents, 0), lines: out };
}

/** En Canadá ya no hay monedas de 1 centavo: SOLO al pagar en efectivo el total se redondea a 5 centavos. */
const cashAmount = (cents, currency) => (currency === 'CAD' ? Math.round(cents / 5) * 5 : cents);

module.exports = { compute, cashAmount, PROVINCES, PROVINCE_CODES, CATEGORIES };
