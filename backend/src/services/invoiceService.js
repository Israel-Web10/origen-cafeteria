// Factura en PDF de un pedido, con lo que pide la CRA para que un cliente empresa recupere el impuesto (ITC):
// nombre y número de GST/HST del negocio, fecha, comprador, descripción, impuesto por tasa y condiciones de pago.
// Se arma con los importes GUARDADOS en el pedido: si después cambian los precios o la tasa, la factura no cambia.
const PDFDocument = require('pdfkit');
const { query } = require('../config/db');
const settingsService = require('./settingsService');
const storage = require('./storageService');
const { PROVINCES, cashAmount } = require('./taxService');

const T = {
  es: {
    invoice: 'FACTURA', credit: 'NOTA DE CRÉDITO', proforma: 'FACTURA PROFORMA', no: 'N.º', order: 'Pedido', date: 'Fecha', billTo: 'Facturar a', from: 'Emisor', delivery: 'Entrega',
    pickup: 'Recogida en el local', desc: 'Descripción', qty: 'Cant.', unit: 'Precio unit.', discount: 'Descuento', amount: 'Importe', taxCol: 'Imp.', subtotal: 'Subtotal', deliveryFee: 'Envío',
    taxOn: 'sobre', total: 'TOTAL', included: 'Impuestos incluidos en los precios', cash: 'A pagar en efectivo (redondeo a 5 ¢)', payment: 'Pago', gst: 'GST/HST N.º', qst: 'QST N.º',
    paid: 'PAGADA', pending: 'PENDIENTE DE PAGO', review: 'PAGO EN VERIFICACIÓN', refunded: 'REEMBOLSADA', cancelled: 'ANULADA', terms: 'Condiciones: pago al momento de la compra.',
    refundedOn: 'El importe de esta factura fue devuelto al cliente.', zero: 'Tasa 0 %', legend: 'T = gravado · P = preparado · Z = tasa 0 %', noTax: 'El negocio no está registrado para cobrar GST/HST: no se cobró impuesto.', thanks: 'Gracias por tu compra.', demo: 'DOCUMENTO DE DEMOSTRACIÓN · SIN VALOR FISCAL',
  },
  en: {
    invoice: 'INVOICE', credit: 'CREDIT NOTE', proforma: 'PRO FORMA INVOICE', no: 'No.', order: 'Order', date: 'Date', billTo: 'Bill to', from: 'From', delivery: 'Delivery',
    pickup: 'In-store pickup', desc: 'Description', qty: 'Qty', unit: 'Unit price', discount: 'Discount', amount: 'Amount', taxCol: 'Tax', subtotal: 'Subtotal', deliveryFee: 'Delivery',
    taxOn: 'on', total: 'TOTAL', included: 'Taxes included in prices', cash: 'Cash amount due (rounded to 5¢)', payment: 'Payment', gst: 'GST/HST No.', qst: 'QST No.',
    paid: 'PAID', pending: 'PAYMENT DUE', review: 'PAYMENT UNDER REVIEW', refunded: 'REFUNDED', cancelled: 'CANCELLED', terms: 'Terms: due on purchase.',
    refundedOn: 'The amount of this invoice was returned to the customer.', zero: 'Zero-rated', legend: 'T = taxable · P = prepared · Z = zero-rated', noTax: 'The business is not registered to collect GST/HST: no tax was charged.', thanks: 'Thank you for your purchase.', demo: 'DEMONSTRATION DOCUMENT · NOT A TAX INVOICE',
  },
  fr: {
    invoice: 'FACTURE', credit: 'NOTE DE CRÉDIT', proforma: 'FACTURE PRO FORMA', no: 'N°', order: 'Commande', date: 'Date', billTo: 'Facturer à', from: 'Émetteur', delivery: 'Livraison',
    pickup: 'Retrait en boutique', desc: 'Description', qty: 'Qté', unit: 'Prix unitaire', discount: 'Rabais', amount: 'Montant', taxCol: 'Taxe', subtotal: 'Sous-total', deliveryFee: 'Livraison',
    taxOn: 'sur', total: 'TOTAL', included: 'Taxes comprises dans les prix', cash: 'À payer en espèces (arrondi à 5 ¢)', payment: 'Paiement', gst: 'N° TPS/TVH', qst: 'N° TVQ',
    paid: 'PAYÉE', pending: 'À PAYER', review: 'PAIEMENT EN VÉRIFICATION', refunded: 'REMBOURSÉE', cancelled: 'ANNULÉE', terms: 'Conditions : paiement à l’achat.',
    refundedOn: 'Le montant de cette facture a été remboursé au client.', zero: 'Détaxé', legend: 'T = taxable · P = préparé · Z = détaxé', noTax: 'L’entreprise n’est pas inscrite à la TPS/TVH : aucune taxe perçue.', thanks: 'Merci de votre achat.', demo: 'DOCUMENT DE DÉMONSTRATION · SANS VALEUR FISCALE',
  },
};
// En francés los impuestos tienen su propio nombre oficial
const TAX_NAME = { fr: { GST: 'TPS', HST: 'TVH', QST: 'TVQ', PST: 'TVP', RST: 'TVD' } };
const TAG = { es: 'es-US', en: 'en-CA', fr: 'fr-CA' };
const MARK = { standard: 'T', prepared: 'P', zero: 'Z' };

const INK = '#2A1A12';
const GOLD = '#96702F';
const SOFT = '#F6EFE4';
const GREY = '#6B5D54';

// Helvetica (WinAnsi) no incluye el espacio fino del francés ni emojis
const clean = (v) => String(v ?? '').replace(/[\u202F\u00A0\u2009]/g, ' ')
  // eslint-disable-next-line no-control-regex -- se conservan los saltos de línea
  .replace(/[^\x0A\x20-\x7E\u00A0-\u00FF\u20AC\u0152\u0153\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, '');

async function logo(url) {
  const key = storage.keyFromPublicUrl(url);
  if (!key || key.endsWith('.webp')) return null;
  return (await storage.read('public', key))?.buffer ?? null;
}

/** Escribe la factura de `order` (orderService.findById) en `stream`. */
async function render(order, stream, { locale, demo = false }) {
  const l = T[locale] ? locale : 'en';
  const t = T[l];
  const s = await settingsService.getAll();
  const image = await logo(s.logo_url);
  // Nombre de los productos en el idioma de la factura (si el producto ya no existe, queda el guardado)
  const names = new Map((await query('SELECT id, translations FROM products WHERE id = ANY($1::int[])', [order.items.map((i) => i.product_id).filter(Boolean)]))
    .map((p) => [p.id, l !== 'es' ? p.translations?.[l]?.name : null]));
  const money = (c) => clean(new Intl.NumberFormat(TAG[l], { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(c / 100));
  const cur = (c) => (l === 'fr' ? `${money(c)} $` : `$${money(c)}`);
  const taxName = (code) => TAX_NAME[l]?.[code] || code;
  const date = (d) => clean(new Intl.DateTimeFormat(TAG[l], { timeZone: s.timezone, dateStyle: 'long' }).format(new Date(d)));
  const payment = order.payments[0];

  const state = order.payment_status === 'reembolsado' ? 'refunded' : order.status === 'cancelado' ? 'cancelled'
    : order.payment_status === 'pagado' ? 'paid' : order.payment_status === 'en_verificacion' ? 'review' : 'pending';
  const title = state === 'refunded' ? t.credit : state === 'paid' ? t.invoice : t.proforma;

  const doc = new PDFDocument({ size: 'LETTER', margin: 48, bufferPages: true, info: { Title: `${title} ${order.ticket_number}`, Author: s.legal_name || s.business_name, Creator: s.business_name } });
  doc.pipe(stream);
  const L = 48;
  const W = doc.page.width - 96;
  const R = L + W;

  // ---------- Encabezado ----------
  doc.rect(0, 0, doc.page.width, 6).fill(GOLD);
  let x = L;
  if (image) { try { doc.image(image, L, 34, { fit: [54, 54] }); x = L + 66; } catch { /* formato no admitido */ } }
  doc.font('Helvetica-Bold').fontSize(20).fillColor(INK).text(clean(s.business_name), x, 38, { width: 250 });
  doc.font('Helvetica').fontSize(8.5).fillColor(GREY).text(clean(s.slogan), x, doc.y + 1, { width: 250 });
  doc.font('Helvetica-Bold').fontSize(16).fillColor(GOLD).text(title, L + W / 2, 38, { width: W / 2, align: 'right' });
  doc.font('Helvetica').fontSize(9.5).fillColor(INK)
    .text(`${t.no} ${order.ticket_number}`, L + W / 2, 60, { width: W / 2, align: 'right' })
    .text(`${t.order}: ${order.order_number}`, { width: W / 2, align: 'right' })
    .text(`${t.date}: ${date(order.created_at)}`, { width: W / 2, align: 'right' });

  // ---------- Emisor y comprador ----------
  let y = 122;
  const block = (label, lines, bx, width) => {
    doc.font('Helvetica-Bold').fontSize(8).fillColor(GOLD).text(label.toUpperCase(), bx, y, { width, characterSpacing: 0.8 });
    doc.font('Helvetica').fontSize(9.5).fillColor(INK);
    let by = y + 13;
    for (const line of lines.filter(Boolean)) { doc.text(clean(line), bx, by, { width }); by = doc.y + 1; }
    return by;
  };
  const fromLines = [s.legal_name || s.business_name, s.address, s.city, s.email, s.phone,
    s.tax_id && `${t.gst}: ${s.tax_id}`, s.qst_number && order.tax_region === 'QC' && `${t.qst}: ${s.qst_number}`];
  const toLines = [order.customer_name, order.customer_email, order.customer_phone,
    order.delivery_type === 'delivery' ? `${t.delivery}: ${[order.delivery_address, order.delivery_zone_name].filter(Boolean).join(', ')}` : t.pickup];
  y = Math.max(block(t.from, fromLines, L, W / 2 - 20), block(t.billTo, toLines, L + W / 2, W / 2)) + 16;

  // ---------- Detalle ----------
  const cols = [
    { label: t.desc, x: L + 8, w: W - 292, align: 'left' }, { label: t.qty, x: R - 280, w: 36, align: 'right' },
    { label: t.unit, x: R - 240, w: 66, align: 'right' }, { label: t.discount, x: R - 170, w: 60, align: 'right' },
    { label: t.taxCol, x: R - 106, w: 30, align: 'center' }, { label: t.amount, x: R - 74, w: 66, align: 'right' },
  ];
  const head = () => {
    doc.rect(L, y, W, 20).fill(INK);
    doc.font('Helvetica-Bold').fontSize(8).fillColor(SOFT);
    for (const c of cols) doc.text(c.label, c.x, y + 6.5, { width: c.w, align: c.align, lineBreak: false });
    y += 20;
  };
  head();
  order.items.forEach((i, n) => {
    const name = clean(`${names.get(i.product_id) || i.product_name}${i.variant_name ? ` — ${i.variant_name}` : ''}`);
    doc.font('Helvetica').fontSize(9.5);
    const h = Math.max(22, doc.heightOfString(name, { width: cols[0].w }) + 11);
    if (y + h > doc.page.height - 90) { doc.addPage(); y = 48; head(); doc.font('Helvetica').fontSize(9.5); }
    if (n % 2) doc.rect(L, y, W, h).fill(SOFT);
    doc.fillColor(INK);
    const row = [name, String(i.quantity), money(i.unit_price_cents), i.discount_cents ? `-${money(i.discount_cents)}` : '—', order.tax_lines.length ? MARK[i.tax_category] || 'T' : '—', money(i.subtotal_cents)];
    cols.forEach((c, k) => doc.text(row[k], c.x, y + 6, { width: c.w, align: c.align }));
    y += h;
  });
  doc.moveTo(L, y).lineTo(R, y).strokeColor(GOLD).lineWidth(0.8).stroke();
  y += 12;

  // ---------- Totales ----------
  const need = 120 + order.tax_lines.length * 16;
  if (y + need > doc.page.height - 80) { doc.addPage(); y = 48; }
  const top = y;
  const line = (label, value, { bold = false, color = INK, size = 9.5 } = {}) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color);
    doc.text(clean(label), R - 270, y, { width: 185 }).text(value, R - 90, y, { width: 82, align: 'right' });
    y += size + 6.5;
  };
  line(t.subtotal, cur(order.subtotal_cents));
  if (order.discount_cents) line(t.discount, `-${cur(order.discount_cents)}`);
  if (order.delivery_fee_cents) line(t.deliveryFee, cur(order.delivery_fee_cents));
  for (const x1 of order.tax_lines) {
    const rate = Number(x1.rate).toLocaleString(TAG[l], { maximumFractionDigits: 3 });
    line(`${taxName(x1.code)} ${rate} % ${t.taxOn} ${cur(x1.base_cents)}`, cur(x1.amount_cents), { color: GREY });
  }
  y += 2;
  doc.rect(R - 278, y, 278, 28).fill(INK);
  doc.font('Helvetica-Bold').fontSize(12).fillColor(SOFT).text(`${t.total} ${order.currency_code}`, R - 270, y + 8.5).text(cur(order.total_cents), R - 130, y + 8.5, { width: 122, align: 'right' });
  y += 36;
  const cash = cashAmount(order.total_cents, order.currency_code);
  if (order.payment_method_type === 'cash' && cash !== order.total_cents) line(t.cash, cur(cash), { size: 8.5, color: GREY });
  if (order.tax_included && order.tax_lines.length) line(t.included, '', { size: 8.5, color: GREY });

  // ---------- Pago y condiciones ----------
  const color = { paid: '#40522F', refunded: '#96302F', cancelled: '#96302F' }[state] || GOLD;
  doc.roundedRect(L, top, 190, 24, 12).lineWidth(1.2).strokeColor(color).stroke();
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor(color).text(t[state], L, top + 8, { width: 190, align: 'center', lineBreak: false });
  const notes = [
    `${t.payment}: ${order.payment_method_name}${payment?.reference ? ` · ${payment.reference}` : ''}`,
    t.terms, state === 'refunded' && t.refundedOn, order.tax_lines.length ? t.legend : t.noTax,
    order.tax_region && PROVINCES[order.tax_region] && order.tax_lines.length ? PROVINCES[order.tax_region].name : '',
  ].filter(Boolean);
  doc.font('Helvetica').fontSize(8.5).fillColor(GREY);
  let ny = top + 34;
  for (const n of notes) { doc.text(clean(n), L, ny, { width: 200 }); ny = doc.y + 2; }

  // ---------- Pie en todas las páginas ----------
  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0;
    const fy = doc.page.height - 44;
    if (demo) doc.font('Helvetica-Bold').fontSize(8).fillColor('#96302F').text(t.demo, L, fy - 14, { width: W, align: 'center', lineBreak: false });
    doc.font('Helvetica').fontSize(8).fillColor(GREY)
      .text(clean([s.invoice_footer || t.thanks, `${i + 1}/${pages.count}`].join('  ·  ')), L, fy, { width: W, align: 'center', lineBreak: false });
  }
  doc.end();
}

module.exports = { render };
