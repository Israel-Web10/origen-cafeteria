// Contenido INICIAL de las páginas editables. Se inserta una sola vez
// (npm run setup) y después el gerente lo edita desde el panel.
//
// IMPORTANTE: los textos legales son PLANTILLAS de buenas prácticas y NO
// garantizan el cumplimiento normativo. Deben revisarlos un abogado y un
// contador canadienses antes de publicarse (ver docs/CANADA.md).
// Formato: Markdown limitado (## títulos, párrafos, listas "- ", **negrita**).

const REVIEW = {
  es: '> **Plantilla pendiente de revisión legal.** Este texto no constituye asesoramiento jurídico ni garantiza el cumplimiento normativo.',
  en: '> **Template pending legal review.** This text is not legal advice and does not guarantee regulatory compliance.',
  fr: '> **Modèle en attente de révision juridique.** Ce texte ne constitue pas un conseil juridique et ne garantit pas la conformité réglementaire.',
};

module.exports = {
  // Nuestra historia: cada "## " es un capítulo de la página con animaciones (frontend/src/pages/HistoryPage.tsx).
  // Las listas "- **Título** — texto" se ven como tarjetas, "> " como frase destacada e ![texto](/media/... "pie") como fotos.
  history: {
    es: { title: 'Nuestra historia', body: `ORIGEN nació de una idea sencilla: el café, el chocolate y el cacao merecen cuidado en cada paso, desde quien los cultiva hasta la taza.

## El origen
En los Yungas, el café crece en laderas empinadas, entre neblina y sol de altura, y madura despacio. En el norte amazónico de Bolivia, el cacao crece desde hace siglos; parte de él todavía es **silvestre**.

Por eso nos llamamos ORIGEN: cada taza empieza mucho antes de llegar a la barra, en la tierra y en las manos de quienes la trabajan.

![Cafetal de altura](/media/historia/cafetal.webp "Cafetal de altura · imagen ilustrativa")
![Cosecha a mano](/media/historia/cosecha.webp "Cosecha a mano · imagen ilustrativa")

## La receta
No tenemos secretos: tenemos paciencia. Cada bebida sigue tres pasos que no se apuran.

- **Selección** — Elegimos granos y cacao por su origen y su sabor.
- **Tueste** — Un tueste atento saca los matices de cada grano: dulzor, cuerpo y aroma.
- **Preparación** — Cada café y cada chocolate se prepara al momento, a mano.

> Una buena taza no se apura: se cuida en cada paso.

![Granos de café](/media/historia/granos.webp "Granos de café · imagen ilustrativa")
![El tueste](/media/historia/tostado.webp "El tueste · imagen ilustrativa")

## La casa
Un espacio cálido para trabajar, conversar o simplemente bajar el ritmo. La barra está a la vista: queremos que veas cómo se prepara lo que vas a tomar.

![La barra](/media/gallery/interior-barra.webp "La barra · imagen ilustrativa")
![Un rincón tranquilo](/media/gallery/rincon-chimenea.webp "Un rincón tranquilo · imagen ilustrativa")

## Futuro
Queremos crecer sin perder el origen: más recetas con cacao boliviano, menos desperdicio y una relación cada vez más cercana con quienes cultivan.

- **Productores cercanos** — Conocer a quienes cultivan y valorar su trabajo.
- **Menos desperdicio** — Vasos y envases que se puedan reutilizar o reciclar.
- **Cacao de nuestra tierra** — Nuevas bebidas y postres con cacao boliviano.

![Cacao](/media/historia/cacao.webp "Cacao · imagen ilustrativa")

## Gracias
Gracias por elegirnos, por cada pedido y por cada conversación en nuestras mesas. **Esta historia también es tuya.**` },
    en: { title: 'Our story', body: `ORIGEN was born from a simple idea: coffee, chocolate and cacao deserve care at every step, from the grower to the cup.

## The origin
In the Yungas, coffee grows on steep slopes, between mist and high-altitude sun, and ripens slowly. In Bolivia's Amazonian north, cacao has grown for centuries; some of it is still **wild**.

That is why we are called ORIGEN: every cup starts long before it reaches the counter, in the land and in the hands of those who work it.

![High-altitude coffee farm](/media/historia/cafetal.webp "High-altitude coffee farm · illustrative image")
![Hand harvest](/media/historia/cosecha.webp "Hand harvest · illustrative image")

## The recipe
We have no secrets, just patience. Every drink follows three steps that are never rushed.

- **Selection** — We choose beans and cacao for their origin and flavour.
- **Roasting** — A careful roast brings out each bean's nuances: sweetness, body and aroma.
- **Preparation** — Every coffee and every chocolate is made to order, by hand.

> A good cup is never rushed: it is cared for at every step.

![Coffee beans](/media/historia/granos.webp "Coffee beans · illustrative image")
![Roasting](/media/historia/tostado.webp "Roasting · illustrative image")

## The house
A warm space to work, talk or simply slow down. The counter is in plain view: we want you to see how your drink is made.

![The counter](/media/gallery/interior-barra.webp "The counter · illustrative image")
![A quiet corner](/media/gallery/rincon-chimenea.webp "A quiet corner · illustrative image")

## Future
We want to grow without losing our origin: more recipes with Bolivian cacao, less waste and an ever closer relationship with growers.

- **Close to growers** — Knowing who grows our coffee and valuing their work.
- **Less waste** — Cups and packaging that can be reused or recycled.
- **Cacao from our land** — New drinks and desserts made with Bolivian cacao.

![Cacao](/media/historia/cacao.webp "Cacao · illustrative image")

## Thank you
Thank you for choosing us, for every order and every conversation at our tables. **This story is yours too.**` },
    fr: { title: 'Notre histoire', body: `ORIGEN est né d'une idée simple : le café, le chocolat et le cacao méritent du soin à chaque étape, du producteur jusqu'à la tasse.

## L'origine
Dans les Yungas, le café pousse sur des pentes abruptes, entre brume et soleil d'altitude, et mûrit lentement. Dans le nord amazonien de la Bolivie, le cacao pousse depuis des siècles ; une partie est encore **sauvage**.

Voilà pourquoi nous nous appelons ORIGEN : chaque tasse commence bien avant d'arriver au comptoir, dans la terre et entre les mains de ceux qui la travaillent.

![Caféière d'altitude](/media/historia/cafetal.webp "Caféière d'altitude · image d'illustration")
![Récolte à la main](/media/historia/cosecha.webp "Récolte à la main · image d'illustration")

## La recette
Pas de secrets, seulement de la patience. Chaque boisson suit trois étapes qui ne se pressent pas.

- **Sélection** — Nous choisissons grains et cacao pour leur origine et leur goût.
- **Torréfaction** — Une torréfaction attentive révèle les nuances de chaque grain : douceur, corps et arôme.
- **Préparation** — Chaque café et chaque chocolat est préparé à la minute, à la main.

> Une bonne tasse ne se presse pas : on en prend soin à chaque étape.

![Grains de café](/media/historia/granos.webp "Grains de café · image d'illustration")
![La torréfaction](/media/historia/tostado.webp "La torréfaction · image d'illustration")

## La maison
Un lieu chaleureux pour travailler, discuter ou simplement ralentir. Le comptoir est à la vue de tous : nous voulons que vous voyiez comment se prépare votre boisson.

![Le comptoir](/media/gallery/interior-barra.webp "Le comptoir · image d'illustration")
![Un coin tranquille](/media/gallery/rincon-chimenea.webp "Un coin tranquille · image d'illustration")

## Avenir
Nous voulons grandir sans perdre notre origine : plus de recettes au cacao bolivien, moins de gaspillage et une relation toujours plus proche avec les producteurs.

- **Proches des producteurs** — Connaître ceux qui cultivent et valoriser leur travail.
- **Moins de gaspillage** — Des gobelets et emballages réutilisables ou recyclables.
- **Cacao de notre terre** — De nouvelles boissons et desserts au cacao bolivien.

![Cacao](/media/historia/cacao.webp "Cacao · image d'illustration")

## Merci
Merci de nous choisir, pour chaque commande et chaque conversation à nos tables. **Cette histoire est aussi la vôtre.**` },
  },
  facilities: {
    es: { title: 'La cafetería', body: `Un espacio cálido para trabajar, conversar o simplemente bajar el ritmo.

## Espacios
- Barra de café con vista a la preparación
- Mesas para grupos y rincones tranquilos
- Wi-Fi para clientes

*Las fotografías oficiales del local se administran en el panel: Imágenes → Instalaciones.*` },
    en: { title: 'The café', body: `A warm space to work, talk or simply slow down.

## Spaces
- Coffee bar with a view of the preparation
- Tables for groups and quiet corners
- Wi-Fi for guests` },
    fr: { title: 'Le café', body: `Un espace chaleureux pour travailler, discuter ou simplement ralentir.

## Espaces
- Bar à café avec vue sur la préparation
- Tables pour les groupes et coins calmes
- Wi-Fi pour les clients` },
  },
  faq: {
    es: { title: 'Preguntas frecuentes', body: `## ¿Cómo hago un pedido?
Elige tus productos en la carta, revisa el carrito y confirma. Recibirás un número de pedido y un enlace de seguimiento.

## ¿Cómo puedo pagar?
Con los medios activos al confirmar: tarjeta o billetera digital, Interac e-Transfer, Interac Débito en el local o efectivo. Los envíos por Interac e-Transfer los verifica una persona antes de preparar el pedido.

## ¿Los precios incluyen impuestos?
No. El impuesto de tu provincia (en Ontario, HST) se calcula y se muestra antes de pagar, y aparece desglosado en tu factura.

## ¿Dónde descargo mi factura?
En la página de tu pedido, con el botón "Descargar factura".

## ¿En qué moneda se cobra?
En dólares canadienses (CAD).

## ¿Puedo cancelar mi pedido?
Sí, mientras esté en estado "pendiente". Después, escríbenos por el chat.

## Tengo una alergia, ¿qué hago?
Cada producto muestra sus alérgenos declarados. Si tu alergia es grave, confirma con una persona del equipo antes de pedir.` },
    en: { title: 'Frequently asked questions', body: `## How do I order?
Choose products from the menu, review your cart and confirm. You will receive an order number and a tracking link.

## How can I pay?
With the methods enabled at checkout: card or digital wallet, Interac e-Transfer, Interac Debit in store, or cash. A person verifies each Interac e-Transfer before we prepare the order.

## Do prices include tax?
No. The tax for your province (HST in Ontario) is calculated and shown before you pay, and itemized on your invoice.

## Where can I download my invoice?
On your order page, with the "Download invoice" button.

## Which currency do you charge in?
Canadian dollars (CAD).

## Can I cancel my order?
Yes, while it is "pending". After that, message us in the chat.

## I have an allergy. What should I do?
Each product lists its declared allergens. If your allergy is severe, confirm with a team member before ordering.` },
    fr: { title: 'Questions fréquentes', body: `## Comment passer commande ?
Choisissez vos produits dans la carte, vérifiez le panier et confirmez. Vous recevrez un numéro de commande et un lien de suivi.

## Comment puis-je payer ?
Avec les moyens activés : carte ou portefeuille numérique, Virement Interac, Interac Débit en boutique ou espèces. Une personne vérifie chaque Virement Interac avant la préparation.

## Les prix comprennent-ils les taxes ?
Non. La taxe de votre province (TVH en Ontario) est calculée et affichée avant le paiement, puis détaillée sur votre facture.

## Où télécharger ma facture ?
Sur la page de votre commande, avec le bouton « Télécharger la facture ».

## Dans quelle devise facturez-vous ?
En dollars canadiens (CAD).

## Puis-je annuler ma commande ?
Oui, tant qu'elle est « en attente ». Ensuite, écrivez-nous dans le chat.

## J'ai une allergie, que faire ?
Chaque produit indique ses allergènes déclarés. En cas d'allergie grave, confirmez avec l'équipe avant de commander.` },
  },
  privacy: {
    es: { title: 'Política de privacidad', body: `${REVIEW.es}

## Responsable
ORIGEN (razón social indicada en el pie de página). Persona encargada de la privacidad: por designar antes de publicar. Contacto: el correo y teléfono de la página de contacto.

## Qué datos recogemos y para qué
- **Pedidos:** nombre, teléfono y, si eliges entrega a domicilio, dirección. Finalidad: preparar, entregar y comunicarnos sobre tu pedido.
- **Cuenta (opcional):** nombre, correo y contraseña (guardada con un algoritmo de hash, nunca en texto plano). Finalidad: historial de pedidos.
- **Pagos con Interac e-Transfer:** número de confirmación y comprobante que decidas adjuntar. Finalidad: verificar el pago. Los comprobantes no son públicos.
- **Pagos con tarjeta:** los procesa Stripe en su propia página. **Nunca recibimos ni guardamos** números de tarjeta, CVV ni PIN.
- **Chat y buzón:** lo que escribes y, si los dejas, tu nombre y contacto. Finalidad: responderte.

## Consentimiento
Usamos tus datos solo para lo que indicas arriba. No enviamos publicidad por correo ni por mensaje sin tu permiso expreso, y puedes retirarlo en cualquier momento.

## Conservación
Los datos de contacto se conservan mientras tengas una cuenta o el tiempo necesario para atender el pedido y las obligaciones contables. Las conversaciones del chat se borran al cumplirse el plazo de conservación.

## Proveedores y ubicación de los servidores
La plataforma se aloja en proveedores que pueden operar servidores fuera de Canadá, donde rigen otras leyes. La lista de proveedores se publicará aquí antes de la puesta en producción.

## Tus derechos
Puedes descargar tus datos y eliminar tu cuenta desde "Mi perfil", o escribirnos para pedir acceso o corrección. Si no quedas conforme, puedes acudir a la Oficina del Comisionado de Privacidad de Canadá.

## Cambios
Publicaremos cualquier cambio en esta página indicando la fecha de actualización.` },
    en: { title: 'Privacy policy', body: `${REVIEW.en}

## Who is responsible
ORIGEN (legal name shown in the footer). Privacy officer: to be appointed before going live. Contact: the email and phone on the contact page.

## What we collect and why
- **Orders:** name, phone and, for delivery, address — to prepare, deliver and contact you about your order.
- **Account (optional):** name, email and password (stored as a one-way hash, never in plain text) — for order history.
- **Interac e-Transfer payments:** the confirmation number and any receipt you attach — to verify payment. Receipts are not public.
- **Card payments:** processed by Stripe on its own page. We **never receive or store** card numbers, CVV or PIN.
- **Chat and mailbox:** what you write and, if you leave them, your name and contact details — to reply to you.

## Consent
We use your information only for the purposes above. We do not send marketing by email or text without your express permission, which you can withdraw at any time.

## Retention
Contact data is kept while you have an account or as long as needed for the order and accounting obligations. Chat conversations are deleted when the retention period ends.

## Service providers and server location
The platform is hosted by providers that may operate servers outside Canada, where other laws apply. The list of providers will be published here before going live.

## Your rights
You can download your data and delete your account from "My profile", or contact us to request access or correction. If you are not satisfied, you may contact the Office of the Privacy Commissioner of Canada.

## Changes
Any change will be published on this page with its date.` },
    fr: { title: 'Politique de confidentialité', body: `${REVIEW.fr}

## Responsable
ORIGEN (raison sociale indiquée en pied de page). Personne responsable de la protection des renseignements personnels : à désigner avant la mise en ligne. Coordonnées sur la page contact.

## Renseignements recueillis et finalités
- **Commandes :** nom, téléphone et, en cas de livraison, adresse — pour préparer, livrer et vous joindre.
- **Compte (facultatif) :** nom, courriel et mot de passe (stocké sous forme de hachage, jamais en clair) — pour l'historique.
- **Virement Interac :** le numéro de confirmation et le justificatif que vous joignez — pour vérifier le paiement. Les justificatifs ne sont pas publics.
- **Paiements par carte :** traités par Stripe sur sa propre page. Nous **ne recevons ni ne conservons jamais** de numéro de carte, CVV ou NIP.
- **Chat et boîte à suggestions :** ce que vous écrivez et, si vous les laissez, vos nom et coordonnées — pour vous répondre.

## Consentement
Vos renseignements servent uniquement aux fins ci-dessus. Aucune publicité par courriel ou texto sans votre permission expresse, que vous pouvez retirer à tout moment.

## Conservation
Les coordonnées sont conservées tant que votre compte existe ou le temps nécessaire à la commande et aux obligations comptables. Les conversations du chat sont supprimées à la fin du délai de conservation.

## Fournisseurs et emplacement des serveurs
La plateforme est hébergée par des fournisseurs qui peuvent exploiter des serveurs hors du Canada, où d'autres lois s'appliquent. La liste sera publiée ici avant la mise en ligne.

## Vos droits
Vous pouvez télécharger vos données et supprimer votre compte depuis « Mon profil », ou nous écrire pour demander l'accès ou une correction. Vous pouvez aussi vous adresser au Commissariat à la protection de la vie privée du Canada.

## Modifications
Toute modification sera publiée sur cette page avec sa date.` },
  },
  cookies: {
    es: { title: 'Política de cookies', body: `${REVIEW.es}

## Qué usamos
Esta web usa únicamente almacenamiento **estrictamente necesario** en tu navegador:
- **Sesión** (si inicias sesión): mantener tu cuenta abierta.
- **Carrito**: recordar los productos que agregaste.
- **Preferencias**: idioma, moneda de referencia y tu elección sobre cookies.

## Analítica y publicidad
Actualmente **no** usamos cookies analíticas ni publicitarias de terceros. Si en el futuro se activan, solo se cargarán después de que las aceptes, y podrás cambiar tu elección en cualquier momento desde "Preferencias de cookies" en el pie de página.` },
    en: { title: 'Cookie policy', body: `${REVIEW.en}

## What we use
This site only uses **strictly necessary** browser storage:
- **Session** (if you sign in), **cart**, and **preferences** (language, reference currency and your cookie choice).

## Analytics and advertising
We currently do **not** use third-party analytics or advertising cookies. If enabled in the future, they will only load after you accept, and you can change your choice at any time from "Cookie preferences" in the footer.` },
    fr: { title: 'Politique de cookies', body: `${REVIEW.fr}

## Ce que nous utilisons
Ce site n'utilise que du stockage **strictement nécessaire** : **session** (si vous vous connectez), **panier** et **préférences** (langue, devise de référence, choix concernant les cookies).

## Mesure d'audience et publicité
Nous n'utilisons **pas** actuellement de cookies d'analyse ou publicitaires tiers. S'ils sont activés à l'avenir, ils ne seront chargés qu'après votre accord, modifiable à tout moment via « Préférences cookies » en pied de page.` },
  },
  terms: {
    es: { title: 'Términos y condiciones', body: `${REVIEW.es}

## Uso de la plataforma
Esta web permite consultar la carta de ORIGEN y realizar pedidos para recoger en el local o, si está habilitado, para entrega a domicilio dentro de las zonas publicadas.

## Precios e impuestos
Los precios están en dólares canadienses (CAD) y **no incluyen impuestos** salvo que se indique lo contrario. El GST/HST y, cuando corresponda, el impuesto provincial se calculan según la provincia de entrega y se muestran antes de confirmar. En efectivo, el total se redondea a 5 centavos.

## Pedidos
El pedido se considera aceptado cuando su estado pasa a "confirmado". ORIGEN puede rechazar o cancelar un pedido por falta de disponibilidad, error evidente de precio o imposibilidad de verificar el pago, informando al cliente.

## Pagos
Los pagos con tarjeta los procesa Stripe. Los envíos por Interac e-Transfer se verifican manualmente; escribir un número de confirmación no confirma el pago por sí solo.

## Facturación
Cada pedido tiene su factura con el número de GST/HST del negocio y el impuesto desglosado, disponible en la página del pedido.

## Contacto y reclamos
Para cualquier reclamo usa el buzón, el chat o los datos de contacto publicados.` },
    en: { title: 'Terms and conditions', body: `${REVIEW.en}

## Using this site
This site lets you view the ORIGEN menu and order for in-store pickup or, when enabled, delivery within the published areas.

## Prices and tax
Prices are in Canadian dollars (CAD) and **do not include tax** unless stated otherwise. GST/HST and, where applicable, provincial tax are calculated for the province of delivery and shown before you confirm. Cash totals are rounded to the nearest 5 cents.

## Orders
An order is accepted when its status becomes "confirmed". ORIGEN may decline or cancel an order due to unavailability, an obvious pricing error or inability to verify payment, informing the customer.

## Payments
Card payments are processed by Stripe. Interac e-Transfers are verified manually; entering a confirmation number does not by itself confirm payment.

## Invoices
Every order has an invoice with the business GST/HST number and itemized tax, available on the order page.

## Contact and complaints
For any complaint use the mailbox, the chat or the published contact details.` },
    fr: { title: 'Conditions générales', body: `${REVIEW.fr}

## Utilisation du site
Ce site permet de consulter la carte d'ORIGEN et de commander pour un retrait en boutique ou, si l'option est activée, une livraison dans les quartiers indiqués.

## Prix et taxes
Les prix sont en dollars canadiens (CAD) et **ne comprennent pas les taxes**, sauf indication contraire. La TPS/TVH et, le cas échéant, la taxe provinciale sont calculées selon la province de livraison et affichées avant la confirmation. En espèces, le total est arrondi à 5 cents près.

## Commandes
Une commande est acceptée lorsque son statut passe à « confirmée ». ORIGEN peut refuser ou annuler une commande (indisponibilité, erreur manifeste de prix, paiement non vérifiable) en informant le client.

## Paiements
Les paiements par carte sont traités par Stripe. Les Virements Interac sont vérifiés manuellement ; indiquer un numéro de confirmation ne confirme pas à lui seul le paiement.

## Factures
Chaque commande a sa facture, avec le numéro de TPS/TVH de l'entreprise et la taxe détaillée, sur la page de la commande.

## Contact et plaintes
Pour toute plainte, utilisez la boîte à suggestions, le chat ou les coordonnées publiées.` },
  },
  refunds: {
    es: { title: 'Cambios, cancelaciones y reembolsos', body: `${REVIEW.es}

## Cancelaciones
- Puedes cancelar tu pedido desde su página de seguimiento mientras esté **pendiente**.
- Si ya está en preparación, contáctanos; por tratarse de alimentos preparados al momento, puede no ser posible cancelarlo.

## Reembolsos
- Si pagaste y el pedido se cancela por causa de ORIGEN (falta de producto, imposibilidad de entrega), se reembolsa el importe pagado por el mismo medio o el que se acuerde.
- Cada reembolso queda registrado en el sistema con fecha, motivo y responsable.

## Productos con problemas
Si un producto llega en mal estado o no corresponde a lo pedido, avísanos lo antes posible con tu número de pedido.` },
    en: { title: 'Changes, cancellations and refunds', body: `${REVIEW.en}

- You can cancel your order from its tracking page while it is **pending**.
- If it is already being prepared, contact us; freshly made food may not be cancellable.
- If you paid and the order is cancelled for reasons attributable to ORIGEN, the amount paid is refunded. Each refund is recorded with date, reason and responsible person.` },
    fr: { title: 'Modifications, annulations et remboursements', body: `${REVIEW.fr}

- Vous pouvez annuler votre commande depuis sa page de suivi tant qu'elle est **en attente**.
- Si elle est déjà en préparation, contactez-nous.
- Si vous avez payé et que la commande est annulée pour une raison imputable à ORIGEN, le montant est remboursé. Chaque remboursement est enregistré.` },
  },
  'order-conditions': {
    es: { title: 'Condiciones de pedido', body: `${REVIEW.es}

- Los precios y totales los calcula el sistema en el momento de confirmar el pedido.
- Los tiempos de preparación y entrega son estimados.
- Para entrega a domicilio puede aplicarse un costo de envío según la zona y un pedido mínimo.
- Guarda tu número de pedido y el enlace de seguimiento: los necesitarás para consultar el estado o informar tu pago.` },
    en: { title: 'Order conditions', body: `${REVIEW.en}

- Prices and totals are calculated by the system when the order is confirmed.
- Preparation and delivery times are estimates.
- Delivery may include a zone-based fee and a minimum order.
- Keep your order number and tracking link.` },
    fr: { title: 'Conditions de commande', body: `${REVIEW.fr}

- Les prix et totaux sont calculés par le système lors de la confirmation.
- Les délais de préparation et de livraison sont estimatifs.
- La livraison peut inclure des frais selon la zone et un minimum de commande.
- Conservez votre numéro de commande et le lien de suivi.` },
  },
};
