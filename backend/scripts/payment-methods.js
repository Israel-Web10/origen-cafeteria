// Métodos de pago habituales en Canadá. Los usan seed-reference.js y switch-canada.js.
const METHODS = [
  ['card', 'Tarjeta o billetera digital', false,
    { instructions: 'Visa, Mastercard, American Express, Apple Pay o Google Pay. Pagas en la página segura de Stripe.', instructions_en: 'Visa, Mastercard, American Express, Apple Pay or Google Pay. You pay on Stripe’s secure page.', instructions_fr: 'Visa, Mastercard, American Express, Apple Pay ou Google Pay. Paiement sur la page sécurisée de Stripe.' },
    { en: { name: 'Card or digital wallet' }, fr: { name: 'Carte ou portefeuille numérique' } }],
  ['interac', 'Interac e-Transfer', false,
    { instructions: 'Envía el importe exacto por Interac e-Transfer desde la app de tu banco y escribe el número de confirmación.', instructions_en: 'Send the exact amount by Interac e-Transfer from your banking app and enter the confirmation number.', instructions_fr: 'Envoyez le montant exact par Virement Interac depuis votre appli bancaire et indiquez le numéro de confirmation.', interac_email: '', interac_autodeposit: true },
    { en: { name: 'Interac e-Transfer' }, fr: { name: 'Virement Interac' } }],
  ['terminal', 'Interac Débito o tarjeta en el local', true,
    { instructions: 'Paga en el datáfono al recoger tu pedido: Interac Débito, tarjeta de crédito o celular.', instructions_en: 'Pay at the terminal when you pick up: Interac Debit, credit card or phone.', instructions_fr: 'Payez au terminal lors du retrait : Interac Débit, carte de crédit ou téléphone.' },
    { en: { name: 'Interac Debit or card in store' }, fr: { name: 'Interac Débit ou carte en boutique' } }],
  ['cash', 'Efectivo', true,
    { instructions: 'Paga en efectivo al recoger tu pedido o al recibirlo. El total se redondea a 5 centavos.', instructions_en: 'Pay cash on pickup or delivery. The total is rounded to the nearest 5 cents.', instructions_fr: 'Payez en espèces au retrait ou à la livraison. Le total est arrondi à 5 cents près.', cash_on_pickup: true, cash_on_delivery: true },
    { en: { name: 'Cash' }, fr: { name: 'Espèces' } }],
];

/** Inserta los tipos que falten; no toca los que ya existen. */
async function insertCanadianMethods(client) {
  for (const [i, [type, name, active, config, translations]] of METHODS.entries()) {
    await client.query(
      `INSERT INTO payment_methods (type, name, active, display_order, config, translations)
       SELECT $1::varchar, $2, $3, $4, $5, $6 WHERE NOT EXISTS (SELECT 1 FROM payment_methods WHERE type = $1::varchar)`,
      [type, name, active, i + 1, config, translations]);
  }
}

/** Demostración: enseña también tarjeta (simulada) e Interac con un correo de ejemplo. Nunca se llama en la tienda real. */
async function enableDemoMethods(client) {
  await client.query("UPDATE payment_methods SET active = TRUE WHERE type = 'card'");
  await client.query(
    `UPDATE payment_methods SET active = TRUE, config = config || '{"interac_email":"pagos@example.com"}'::jsonb
      WHERE type = 'interac' AND COALESCE(config->>'interac_email', '') = ''`);
}

module.exports = { insertCanadianMethods, enableDemoMethods, METHODS };
