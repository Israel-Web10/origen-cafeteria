// Asistente del chat. Responde con los datos REALES del negocio (carta, precios, horario, zonas, pagos) en
// español, inglés y francés, sin servicios de pago ni enviar las conversaciones a terceros.
//
// Su información es limitada a propósito: no consulta pedidos ni datos de clientes, no promete plazos y, si no
// entiende dos veces seguidas o la persona lo pide, pasa la conversación al equipo (chatService.js).
const settingsService = require('./settingsService');
const catalog = require('./catalogService');
const { isOpenAt } = require('./orderingStatus');
const { PROVINCES } = require('./taxService');
const { query } = require('../config/db');

const normalize = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ\s-]/g, ' ').replace(/\s+/g, ' ').trim();

/** Distancia de edición ≤ 1: perdona un dedazo ("orario", "pagoo") en palabras de 5 letras o más. */
function near(a, b) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
  const restA = a.slice(i);
  const restB = b.slice(i);
  return restA.slice(1) === restB || restA === restB.slice(1) || restA.slice(1) === restB.slice(1)
    || (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2)); // letras cambiadas de lugar
}

// Palabras clave por tema en los tres idiomas. "raiz*" acepta cualquier terminación; con espacio busca la frase.
const INTENTS = {
  human: ['persona', 'humano', 'asesor*', 'encargad*', 'administrador*', 'gerente', 'alguien', 'hablar con', 'human', 'agent', 'someone', 'manager', 'speak to', 'talk to', 'conseiller*', 'quelqu un', 'parler a', 'responsable'],
  complaint: ['queja*', 'reclam*', 'molest*', 'mal servicio', 'pesimo', 'horrible', 'complain*', 'complaint*', 'bad service', 'terrible', 'awful', 'plainte*', 'reclamation*', 'mecontent*'],
  suggestion: ['sugerencia*', 'sugerir', 'buzon', 'felicit*', 'suggest*', 'feedback', 'compliment*', 'suggestion*', 'commentaire*'],
  track: ['mi pedido', 'seguimiento', 'rastre*', 'donde esta mi', 'estado del pedido', 'track*', 'my order', 'order status', 'where is my', 'ma commande', 'suivi*', 'suivre', 'ord-*'],
  wholesale: ['mayor', 'mayorista*', 'por mayor', 'corporativ*', 'evento*', 'boda*', 'catering', 'wholesale', 'bulk', 'corporate', 'wedding*', 'event', 'events', 'gros', 'entreprise*', 'mariage*', 'evenement*'],
  allergens: ['alergi*', 'alergen*', 'gluten', 'celiac*', 'lactosa', 'nuez', 'nueces', 'mani', 'vegan*', 'vegetarian*', 'allerg*', 'coeliac*', 'lactose', 'nut', 'nuts', 'peanut*', 'dairy', 'noix', 'arachide*', 'vegetalien*'],
  delivery: ['entrega*', 'envio*', 'envia*', 'delivery', 'domicilio', 'zona*', 'reparto', 'llevan', 'deliver*', 'ship*', 'zone*', 'area', 'areas', 'livraison*', 'livrer', 'livrez', 'quartier*'],
  payment: ['pago*', 'pagar', 'tarjeta*', 'interac', 'efectivo', 'transferencia*', 'visa', 'mastercard', 'pay', 'payment*', 'card*', 'cash', 'debit', 'credit', 'e-transfer', 'etransfer', 'paiement*', 'payer', 'carte bancaire', 'especes', 'virement*'],
  tax: ['impuesto*', 'factura*', 'hst', 'gst', 'pst', 'qst', 'recibo*', 'tax', 'taxes', 'invoice*', 'receipt*', 'taxe', 'tps', 'tvq', 'facture*', 'recu'],
  hours: ['hora', 'horas', 'horario*', 'abren', 'abierto*', 'abre', 'cierran', 'cierra', 'cerrado*', 'atienden', 'hour', 'hours', 'open*', 'close*', 'horaire*', 'ouvert*', 'ouvre*', 'ferme*', 'heure*'],
  address: ['direccion', 'ubicacion', 'ubicado*', 'donde estan', 'donde queda', 'como llego', 'mapa', 'address', 'location', 'located', 'where are you', 'directions', 'map', 'adresse', 'ou etes', 'situe*', 'plan'],
  promos: ['promo*', 'oferta*', 'descuento*', 'rebaja*', 'deal*', 'discount*', 'offer*', 'sale', 'rabais', 'reduction*', 'offre*'],
  refund: ['devol*', 'reembols*', 'cancelar', 'cancelacion', 'refund*', 'return*', 'cancel*', 'rembours*', 'annul*', 'retour*'],
  howto: ['como pido', 'como pedir', 'como compro', 'como comprar', 'hacer un pedido', 'how do i order', 'how to order', 'place an order', 'comment commander', 'passer commande'],
  menu: ['carta', 'menu', 'productos', 'catalogo', 'que venden', 'que tienen', 'precio*', 'cuanto cuesta', 'cuanto vale', 'price*', 'how much', 'products', 'what do you sell', 'carte', 'prix', 'combien', 'produits'],
  hello: ['hola', 'buenas', 'buenos dias', 'buen dia', 'hello', 'hi', 'hey', 'good morning', 'bonjour', 'salut', 'bonsoir'],
  thanks: ['gracias', 'perfecto', 'listo', 'genial', 'chau', 'adios', 'thanks', 'thank you', 'bye', 'great', 'merci', 'parfait', 'au revoir'],
};
// Si empatan, gana el tema más concreto (el orden de arriba); saludar y agradecer solo cuentan si no hay otra cosa
const ORDER = Object.keys(INTENTS);

function detect(text) {
  const words = text.split(' ');
  const scores = {};
  for (const [intent, keys] of Object.entries(INTENTS)) {
    let score = 0;
    for (const k of keys) {
      if (k.includes(' ')) { if (` ${text} `.includes(` ${k} `) || text.startsWith(`${k} `)) score += 3; continue; }
      const stem = k.endsWith('*') ? k.slice(0, -1) : null;
      if (words.some((w) => (stem ? w.startsWith(stem) : near(w, k)))) score += 2;
    }
    if (score) scores[intent] = ['hello', 'thanks'].includes(intent) ? 1 : score;
  }
  return ORDER.filter((i) => scores[i]).sort((a, b) => scores[b] - scores[a] || ORDER.indexOf(a) - ORDER.indexOf(b))[0] || null;
}

const STOP = new Set(('de la el los las un una unos unas y o con sin para por que me mi tu su es son hay tienen tiene quiero quisiera cuanto cuesta vale precio ' +
  'the a an and or with without for of is are do you have want how much price your my le les des du et ou avec sans pour est sont avez vous je veux combien prix ' +
  'cafe coffee chocolate chocolat').split(' '));

/** Busca productos de la carta por nombre en cualquier idioma. */
function findProducts(text, products) {
  const all = text.split(' ').filter((w) => w.length > 2);
  const words = all.filter((w) => !STOP.has(w));
  const score = (p, list) => {
    const names = normalize([p.name, p.translations?.en?.name, p.translations?.fr?.name].filter(Boolean).join(' ')).split(' ');
    return list.filter((w) => names.some((n) => near(w, n) || (w.length > 4 && n.startsWith(w)))).length;
  };
  // "café" o "chocolate" solos describen media carta: solo se usan si no hay una palabra más concreta
  const list = words.length ? words : all;
  return products.map((p) => ({ p, s: score(p, list) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || b.p.popularity - a.p.popularity).map((x) => x.p);
}

const T = {
  es: {
    hello: (n) => `¡Hola! Soy el asistente de ${n}. Puedo ayudarte con la carta, precios, entregas, pagos y horarios. ¿Qué necesitas?`,
    thanks: '¡Con gusto! Si necesitas algo más, aquí estoy.',
    open: (h) => `Ahora mismo estamos **abiertos**. Horario de hoy: ${h}.`,
    closed: (h) => `Ahora mismo estamos **cerrados**. Horario de hoy: ${h}.`,
    noHours: 'Todavía no publicamos el horario. Puedo pasarte con el equipo.',
    closedDay: 'cerrado', address: (a) => `Estamos en **${a}**. En [Visítanos](/visitanos) tienes el mapa y cómo llegar.`,
    noAddress: (c) => `Estamos en **${c}**. La dirección exacta se publicará en [Visítanos](/visitanos).`,
    delivery: (l) => `Entregamos en estas zonas:\n${l}\n\nTambién puedes pedir y recoger en el local sin costo.`,
    noDelivery: 'Por ahora solo se recoge en el local, sin costo de envío.',
    payment: (l) => `Aceptamos:\n${l}\n\nTodos los precios están en dólares canadienses (CAD).`,
    noPayment: 'En este momento no hay medios de pago activos. Puedo pasarte con el equipo.',
    tax: (p, r) => `Los precios se muestran **sin impuestos**. El impuesto (${r} en ${p}) se suma antes de pagar y sale desglosado en tu factura, que puedes descargar en PDF desde la página de tu pedido.`,
    noTax: 'El total que ves al pagar es el definitivo. La factura en PDF se descarga desde la página de tu pedido.',
    track: 'Puedes ver el estado en [Seguimiento](/seguimiento) con tu número de pedido (ORD-…) y los últimos 4 dígitos de tu teléfono. Por seguridad no consulto pedidos desde el chat.',
    allergens: 'La ficha de cada producto muestra sus ingredientes y alérgenos. Si tienes una **alergia grave**, confírmalo con una persona del equipo antes de pedir: en la cocina se trabaja con leche, gluten y frutos secos.',
    product: (n, p, d) => `**${n}** cuesta ${p}.${d ? ` ${d}` : ''}`, allergensOf: (a) => `Alérgenos declarados: ${a}.`, unavailable: 'Ahora mismo no está disponible.',
    found: 'Encontré esto en la carta:', menu: (l) => `En la carta tenemos:\n${l}`, from: 'desde',
    promos: (l) => `Promociones vigentes:\n${l}`, noPromos: 'Ahora mismo no hay promociones activas.',
    refund: 'Puedes cancelar desde la página de tu pedido mientras siga **pendiente**. Para devoluciones mira las [condiciones](/legal/refunds) o te paso con el equipo.',
    howto: '1. Elige en la [carta](/carta) y toca **Añadir**.\n2. Abre el carrito y continúa.\n3. Escribe tus datos, elige recoger o entrega y cómo pagar.\nTe damos un enlace para seguir el pedido.',
    wholesale: 'Para eventos, regalos de empresa o compras grandes te atiende una persona del equipo. ¿Te paso con alguien?',
    complaint: 'Lamento lo que pasó. Puedes dejar tu queja en el buzón (la lee la administración) o hablar ahora con una persona.',
    suggestion: '¡Gracias por querer ayudarnos a mejorar! Déjalo en el buzón: lo lee directamente la administración.',
    unsure: 'No estoy seguro de haberte entendido. ¿Es sobre alguno de estos temas?',
    o: { menu: 'Ver la carta', delivery: 'Zonas de entrega', payment: 'Formas de pago', hours: 'Horario', human: 'Hablar con una persona', mailbox: 'Abrir el buzón', track: 'Ver mi pedido', view: 'Ver', map: 'Ver el mapa' },
    q: { delivery: '¿A qué zonas entregan?', payment: '¿Cómo puedo pagar?', hours: '¿Cuál es el horario?' },
  },
  en: {
    hello: (n) => `Hi! I'm the ${n} assistant. I can help with the menu, prices, delivery, payments and opening hours. What do you need?`,
    thanks: 'Happy to help! I’m here if you need anything else.',
    open: (h) => `We're **open** right now. Today's hours: ${h}.`, closed: (h) => `We're **closed** right now. Today's hours: ${h}.`,
    noHours: 'Our hours aren’t published yet. I can put you through to the team.', closedDay: 'closed',
    address: (a) => `We're at **${a}**. See the map and directions in [Visit us](/visitanos).`,
    noAddress: (c) => `We're in **${c}**. The exact address will be published in [Visit us](/visitanos).`,
    delivery: (l) => `We deliver to:\n${l}\n\nYou can also order and pick up in store for free.`,
    noDelivery: 'For now it’s in-store pickup only, with no delivery fee.',
    payment: (l) => `We accept:\n${l}\n\nAll prices are in Canadian dollars (CAD).`,
    noPayment: 'There are no active payment methods right now. I can put you through to the team.',
    tax: (p, r) => `Prices are shown **before tax**. Tax (${r} in ${p}) is added before you pay and itemized on your invoice, which you can download as a PDF from your order page.`,
    noTax: 'The total at checkout is final. You can download your invoice as a PDF from your order page.',
    track: 'Check your order in [Track order](/seguimiento) with your order number (ORD-…) and the last 4 digits of your phone. For security I don’t look up orders in the chat.',
    allergens: 'Each product page lists ingredients and allergens. If you have a **severe allergy**, please confirm with a team member before ordering: our kitchen handles milk, gluten and nuts.',
    product: (n, p, d) => `**${n}** is ${p}.${d ? ` ${d}` : ''}`, allergensOf: (a) => `Declared allergens: ${a}.`, unavailable: 'It’s not available right now.',
    found: 'I found this on the menu:', menu: (l) => `On the menu we have:\n${l}`, from: 'from',
    promos: (l) => `Current promotions:\n${l}`, noPromos: 'There are no active promotions right now.',
    refund: 'You can cancel from your order page while it’s still **pending**. For refunds see the [conditions](/legal/refunds) or I can put you through to the team.',
    howto: '1. Pick items from the [menu](/carta) and tap **Add**.\n2. Open the cart and continue.\n3. Enter your details, choose pickup or delivery and how to pay.\nYou’ll get a link to follow your order.',
    wholesale: 'For events, corporate gifts or large orders, a team member will help you. Shall I put you through?',
    complaint: 'I’m sorry about that. You can leave a complaint in the mailbox (management reads it) or talk to a person now.',
    suggestion: 'Thanks for helping us improve! Leave it in the mailbox: management reads it directly.',
    unsure: 'I’m not sure I understood. Is it about one of these?',
    o: { menu: 'See the menu', delivery: 'Delivery areas', payment: 'Payment methods', hours: 'Opening hours', human: 'Talk to a person', mailbox: 'Open the mailbox', track: 'Track my order', view: 'View', map: 'See the map' },
    q: { delivery: 'Where do you deliver?', payment: 'How can I pay?', hours: 'What are your hours?' },
  },
  fr: {
    hello: (n) => `Bonjour ! Je suis l’assistant de ${n}. Je peux vous aider pour la carte, les prix, la livraison, les paiements et les horaires. Que cherchez-vous ?`,
    thanks: 'Avec plaisir ! Je reste là si besoin.',
    open: (h) => `Nous sommes **ouverts** en ce moment. Horaires du jour : ${h}.`, closed: (h) => `Nous sommes **fermés** en ce moment. Horaires du jour : ${h}.`,
    noHours: 'Les horaires ne sont pas encore publiés. Je peux vous passer l’équipe.', closedDay: 'fermé',
    address: (a) => `Nous sommes au **${a}**. Plan et itinéraire dans [Nous rendre visite](/visitanos).`,
    noAddress: (c) => `Nous sommes à **${c}**. L’adresse exacte sera publiée dans [Nous rendre visite](/visitanos).`,
    delivery: (l) => `Nous livrons dans ces quartiers :\n${l}\n\nLe retrait sur place est gratuit.`,
    noDelivery: 'Pour l’instant, retrait sur place uniquement, sans frais.',
    payment: (l) => `Nous acceptons :\n${l}\n\nTous les prix sont en dollars canadiens (CAD).`,
    noPayment: 'Aucun moyen de paiement n’est actif pour le moment. Je peux vous passer l’équipe.',
    tax: (p, r) => `Les prix sont affichés **hors taxes**. La taxe (${r} en ${p}) s’ajoute avant le paiement et figure sur votre facture, à télécharger en PDF depuis la page de votre commande.`,
    noTax: 'Le total affiché au paiement est définitif. La facture PDF se télécharge depuis la page de votre commande.',
    track: 'Consultez [Suivi](/seguimiento) avec votre numéro de commande (ORD-…) et les 4 derniers chiffres de votre téléphone. Par sécurité, je ne consulte pas les commandes dans le chat.',
    allergens: 'La fiche de chaque produit indique ingrédients et allergènes. En cas d’**allergie grave**, confirmez avec l’équipe avant de commander : notre cuisine utilise lait, gluten et noix.',
    product: (n, p, d) => `**${n}** coûte ${p}.${d ? ` ${d}` : ''}`, allergensOf: (a) => `Allergènes déclarés : ${a}.`, unavailable: 'Il n’est pas disponible pour le moment.',
    found: 'Voici ce que j’ai trouvé à la carte :', menu: (l) => `À la carte :\n${l}`, from: 'à partir de',
    promos: (l) => `Promotions en cours :\n${l}`, noPromos: 'Aucune promotion en cours.',
    refund: 'Vous pouvez annuler depuis la page de la commande tant qu’elle est **en attente**. Pour un remboursement, voir les [conditions](/legal/refunds) ou parlez à l’équipe.',
    howto: '1. Choisissez dans la [carte](/carta) et touchez **Ajouter**.\n2. Ouvrez le panier et continuez.\n3. Saisissez vos coordonnées, choisissez retrait ou livraison et le paiement.\nVous recevrez un lien pour suivre la commande.',
    wholesale: 'Pour un événement, des cadeaux d’entreprise ou une grosse commande, l’équipe s’occupe de vous. Je vous mets en relation ?',
    complaint: 'Je suis désolé. Vous pouvez laisser une plainte dans la boîte (lue par la direction) ou parler à quelqu’un maintenant.',
    suggestion: 'Merci de nous aider à progresser ! Laissez-la dans la boîte : la direction la lit directement.',
    unsure: 'Je ne suis pas sûr d’avoir compris. Est-ce à propos de :',
    o: { menu: 'Voir la carte', delivery: 'Zones de livraison', payment: 'Moyens de paiement', hours: 'Horaires', human: 'Parler à quelqu’un', mailbox: 'Ouvrir la boîte', track: 'Suivre ma commande', view: 'Voir', map: 'Voir le plan' },
    q: { delivery: 'Où livrez-vous ?', payment: 'Comment payer ?', hours: 'Quels sont vos horaires ?' },
  },
};

const LOCALE_TAG = { es: 'es-US', en: 'en-CA', fr: 'fr-CA' };
const money = (cents, l) => {
  const v = new Intl.NumberFormat(LOCALE_TAG[l], { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
  return l === 'fr' ? `${v} $ CA` : `CA$${v}`;
};
const local = (entity, l, field = 'name') => (l !== 'es' && entity.translations?.[l]?.[field]) || entity[field] || '';

/** Responde un mensaje. Devuelve { text, options, understood, intent }. */
async function reply(message, locale) {
  const l = T[locale] ? locale : 'es';
  const t = T[l];
  const text = normalize(message);
  const settings = await settingsService.getAll();
  const intent = detect(text);
  const say = { delivery: { label: t.o.delivery, send: t.q.delivery }, payment: { label: t.o.payment, send: t.q.payment }, hours: { label: t.o.hours, send: t.q.hours } };
  const menu = { label: t.o.menu, href: '/carta' };
  const human = { label: t.o.human, action: 'human' };
  const mailbox = { label: t.o.mailbox, action: 'mailbox' };
  const ok = (body, options = []) => ({ text: body, options, understood: true, intent });

  // Un producto concreto pesa más que un tema general ("¿cuánto cuesta el brownie?", "¿el brownie tiene gluten?")
  if (!intent || ['menu', 'allergens', 'hello', 'promos'].includes(intent)) {
    const products = await catalog.listProducts({});
    const found = findProducts(text, products);
    if (found.length && (intent !== 'hello' || text.split(' ').length > 2)) {
      const describe = (p) => t.product(local(p, l), money(p.final_price_cents, l), local(p, l, 'description'));
      const links = found.slice(0, 3).map((p) => ({ label: `${t.o.view} ${local(p, l)}`, href: `/producto/${p.slug}` }));
      if (intent === 'allergens') {
        const p = found[0];
        return ok([`**${local(p, l)}**`, p.allergens ? t.allergensOf(p.allergens) : '', t.allergens].filter(Boolean).join('\n'), [links[0], human]);
      }
      if (found.length === 1) return ok([describe(found[0]), found[0].purchasable ? '' : t.unavailable].filter(Boolean).join(' '), links);
      return ok(`${t.found}\n${found.slice(0, 4).map((p) => `• [${local(p, l)}](/producto/${p.slug}) — ${money(p.final_price_cents, l)}`).join('\n')}`, [menu]);
    }
  }

  switch (intent) {
    case 'human': return { ...ok(''), escalate: true };
    case 'complaint': return ok(t.complaint, [mailbox, human]);
    case 'suggestion': return ok(t.suggestion, [mailbox]);
    case 'track': return ok(t.track, [{ label: t.o.track, href: '/seguimiento' }, human]);
    case 'wholesale': return ok(t.wholesale, [human]);
    case 'allergens': return ok(t.allergens, [menu, human]);
    case 'delivery': {
      const zones = settings.delivery_enabled === 'true' ? await query('SELECT name, cost_cents, estimated_time_minutes FROM delivery_zones WHERE active ORDER BY cost_cents, name') : [];
      if (!zones.length) return ok(t.noDelivery, [{ label: t.o.map, href: '/visitanos' }]);
      return ok(t.delivery(zones.map((z) => `• **${z.name}** — ${money(z.cost_cents, l)} · ~${z.estimated_time_minutes} min`).join('\n')), [{ label: t.o.map, href: '/visitanos' }, menu]);
    }
    case 'payment': {
      const { listMethods } = require('./paymentService'); // diferido: evita una dependencia circular
      const methods = (await listMethods()).filter((m) => !m.unavailable_reason);
      if (!methods.length) return ok(t.noPayment, [human]);
      return ok(t.payment(methods.map((m) => `• ${local(m, l)}`).join('\n')), [menu]);
    }
    case 'tax': {
      const p = PROVINCES[settings.province] || PROVINCES.ON;
      const rate = p.taxes.map((x) => `${x.code} ${(x.milli / 1000).toLocaleString(LOCALE_TAG[l])} %`).join(' + ');
      return ok(settings.tax_enabled === 'true' && settings.prices_include_tax !== 'true' ? t.tax(p.name, rate) : t.noTax);
    }
    case 'hours': {
      let hours;
      try { hours = JSON.parse(settings.opening_hours); } catch { return ok(t.noHours, [human]); }
      const day = new Intl.DateTimeFormat('en-US', { timeZone: settings.timezone, weekday: 'short' }).format(new Date()).toLowerCase().slice(0, 3);
      const today = (hours[day] || []).map(([a, b]) => `${a}–${b}`).join(', ') || t.closedDay;
      return ok((isOpenAt(settings.opening_hours, settings.timezone) ? t.open : t.closed)(today), [{ label: t.o.map, href: '/visitanos' }]);
    }
    case 'address': return ok(settings.address ? t.address(settings.address) : t.noAddress(settings.city), [{ label: t.o.map, href: '/visitanos' }, say.hours]);
    case 'promos': {
      const promos = await query(`SELECT name, kind, value, translations FROM promotions WHERE active AND now() >= starts_at AND now() < ends_at ORDER BY ends_at LIMIT 5`);
      if (!promos.length) return ok(t.noPromos, [menu]);
      return ok(t.promos(promos.map((p) => `• **${local(p, l)}** — ${p.kind === 'percent' ? `−${p.value} %` : `−${money(p.value, l)}`}`).join('\n')), [{ label: t.o.view, href: '/promociones' }]);
    }
    case 'refund': return ok(t.refund, [{ label: t.o.track, href: '/seguimiento' }, human]);
    case 'howto': return ok(t.howto, [menu, say.payment]);
    case 'menu': {
      const cats = await query(
        `SELECT c.name, c.slug, c.translations, MIN(p.price_cents) AS min FROM categories c JOIN products p ON p.category_id = c.id AND p.active
          WHERE c.active GROUP BY c.id ORDER BY c.display_order, c.name`);
      return ok(t.menu(cats.map((c) => `• [${local(c, l)}](/carta/${c.slug}) — ${t.from} ${money(c.min, l)}`).join('\n')), [menu, say.delivery]);
    }
    case 'hello': return ok(t.hello(settings.business_name), [menu, say.delivery, say.payment, say.hours]);
    case 'thanks': return ok(t.thanks);
    default: return { text: t.unsure, options: [menu, say.delivery, say.payment, say.hours, human], understood: false, intent: null };
  }
}

module.exports = { reply, detect, findProducts, normalize };
