// Textos de las páginas "Arquitectura" y "Presentación" del panel, en los tres idiomas.
// Son textos largos y explicativos: viven aquí y no en los JSON de i18n para que esos archivos sigan siendo
// la lista de textos cortos de la interfaz. Las cifras salen de docs/PRUEBAS.md y docs/DESPLIEGUE.md.
import type { NodeId } from './archModel';

export type Lang = 'es' | 'en' | 'fr';
export interface NodeInfo { id: NodeId; label: string; sub: string; what: string; tech: string; fact: string }
export type Visual = 'cup' | 'steps' | 'panel' | 'arch' | 'numbers' | 'security' | 'phone' | 'gallery' | 'cost' | 'next';
/** Capturas reales de la web en un celular de 390 px (frontend/public/presentacion/), con su nombre por idioma. */
export type ShotId = 'portada' | 'carta' | 'producto' | 'carrito' | 'pago' | 'pedido' | 'panel' | 'pedidos';
export interface Slide { title: string; text: string; visual: Visual; items?: string[]; figures?: [string, string][] }

interface Content {
  arch: {
    title: string; subtitle: string; live: string; dbOk: string; dbDown: string; uptime: string; queue: string;
    flowCta: string; flowStop: string; dragHint: string; pick: string; whatLabel: string; techLabel: string; factLabel: string;
    nodes: NodeInfo[]; flow: string[]; stackTitle: string; stack: [string, string][]; umlTitle: string; umlHint: string; uml: Record<string, string>;
  };
  present: {
    title: string; subtitle: string; prev: string; next: string; fullscreen: string; exit: string; keys: string; swipe: string;
    shots: Record<ShotId, string>; slides: Slide[];
  };
}

const es: Content = {
  arch: {
    title: 'Arquitectura del sistema',
    subtitle: 'Cómo está construido ORIGEN y por dónde viaja cada pedido. Arrastra el modelo para girarlo y toca una pieza para ver qué hace.',
    live: 'En vivo', dbOk: 'Base de datos conectada', dbDown: 'Base de datos sin respuesta', uptime: 'API encendida hace {{min}} min', queue: 'Cola de reportes activa',
    flowCta: 'Ver el recorrido de un pedido', flowStop: 'Detener el recorrido', dragHint: 'Arrastra para girar · rueda para acercar', pick: 'Piezas',
    whatLabel: 'Qué hace', techLabel: 'Con qué está hecho', factLabel: 'Dato medido',
    nodes: [
      { id: 'client', label: 'Clientes', sub: 'celular y computadora', what: 'La web que usan clientes y personal, instalable como app en el celular y en tres idiomas.', tech: 'React 18, TypeScript y Vite. Aplicación web instalable (PWA).', fact: 'La portada hace 6 consultas a la API; al volver a una página ya visitada, ninguna.' },
      { id: 'web', label: 'Web', sub: 'Cloudflare Pages', what: 'Entrega los archivos de la web desde servidores cercanos a cada cliente.', tech: 'Cloudflare Pages, plan gratuito con uso comercial permitido.', fact: 'La web pública pesa unos 235 KB comprimidos la primera vez.' },
      { id: 'api', label: 'API', sub: 'Node.js en Render', what: 'Recibe los pedidos, calcula los totales y aplica las reglas: precios, stock, pagos y límites por cliente.', tech: 'Node.js y Express, micro-caché de 10 s, varios procesos, versión /api/v1.', fact: '1000 personas a la vez sin un solo error en la prueba de carga.' },
      { id: 'db', label: 'Base de datos', sub: 'PostgreSQL', what: 'Guarda pedidos, pagos, inventario y auditoría. Bloquea el stock al vender para no vender de más.', tech: 'PostgreSQL 17, migraciones versionadas y respaldos verificados con SHA-256.', fact: '300 compras simultáneas con stock para 200: exactamente 200 aceptadas.' },
      { id: 'worker', label: 'Cola de reportes', sub: 'proceso aparte', what: 'Genera los PDF y Excel grandes sin frenar la web. Si alguien pide dos veces el mismo, se reutiliza.', tech: 'Cola en PostgreSQL con reintentos y limpieza automática a las 24 horas.', fact: 'Mientras se genera el Excel anual, la web responde en 6 ms.' },
      { id: 'storage', label: 'Archivos', sub: 'Cloudflare R2', what: 'Fotos de productos y comprobantes de pago; los comprobantes son privados.', tech: 'Almacenamiento compatible con S3, gratis hasta 10 GB.', fact: 'Cada archivo se valida por su contenido real antes de guardarse.' },
    ],
    flow: [
      'El cliente abre la carta: la web llega desde Cloudflare.',
      'Confirma su pedido y este viaja a la API.',
      'La API bloquea el stock en PostgreSQL y calcula el total.',
      'La API responde con el número de pedido.',
      'El cliente sigue su pedido en vivo y el cajero lo ve en «Ahora mismo».',
    ],
    stackTitle: 'Con qué está hecho',
    stack: [
      ['React + TypeScript', 'Interfaz rápida, tipada y en tres idiomas.'],
      ['Node.js + Express', 'API versionada con validación estricta de cada dato.'],
      ['PostgreSQL 17', 'Transacciones y bloqueos que evitan vender de más.'],
      ['Cola de trabajos', 'Reportes largos en un proceso aparte.'],
      ['Cloudflare', 'Web y archivos cerca de cada cliente.'],
      ['App instalable', 'Se instala desde el navegador, sin tienda de apps.'],
      ['Seguridad', 'Contraseñas protegidas, límites por cliente y auditoría.'],
      ['Pruebas', '56 pruebas automáticas y una prueba de carga repetible.'],
    ],
    umlTitle: 'Diagramas de análisis y diseño', umlHint: 'Toca un diagrama para verlo en grande.',
    uml: {
      '01-proceso': 'Proceso del pedido', '02-cu-cliente': 'Casos de uso del cliente', '03-cu-personal': 'Casos de uso del personal',
      '04-act-pedido': 'Actividad: hacer un pedido', '05-act-qr': 'Actividad: pago verificado por el local', '06-secuencia': 'Secuencia del pedido',
      '07-estados-pedido': 'Estados del pedido', '08-estados-pago': 'Estados del pago', '09-clases': 'Diagrama de clases',
      '10-er': 'Modelo de datos', '11-componentes': 'Componentes', '12-despliegue': 'Despliegue', '13-ci': 'Integración continua', '14-movil': 'App en el celular',
    },
  },
  present: {
    title: 'Presentación de ORIGEN', subtitle: 'Para mostrar el proyecto en una reunión o en pantalla grande.',
    prev: 'Anterior', next: 'Siguiente', fullscreen: 'Pantalla completa', exit: 'Salir de pantalla completa', keys: 'Usa ← → para avanzar y F para pantalla completa.', swipe: 'Desliza a los lados para cambiar de diapositiva.',
    shots: { portada: 'Portada', carta: 'Carta', producto: 'Producto', carrito: 'Carrito', pago: 'Pago', pedido: 'Seguimiento', panel: 'Panel del gerente', pedidos: 'Pedidos del día' },
    slides: [
      { visual: 'cup', title: 'ORIGEN Chocolates y Cafés', text: 'Pide en línea, paga con tarjeta o Interac y recoge sin hacer fila.' },
      { visual: 'steps', title: 'Cómo pide un cliente', text: 'Cuatro pasos, desde el celular y sin crear una cuenta.', items: ['Elige en la carta', 'Confirma: el total lo calcula el servidor', 'Paga con tarjeta, Interac o efectivo', 'Sigue su pedido en vivo'] },
      { visual: 'panel', title: 'El panel del gerente', text: 'Todo lo del local en una pantalla.', items: ['Ventas del periodo y su ritmo', 'Mapa de calor de la demanda', 'Inventario con recetas y alertas', 'Reportes PDF y Excel en segundo plano', 'Impuestos GST/HST, chat y buzón de clientes'] },
      { visual: 'arch', title: 'Cómo está construido', text: 'Web en Cloudflare, API en Node.js, base de datos PostgreSQL y una cola para los trabajos largos.' },
      { visual: 'numbers', title: 'Probado con datos', text: 'Resultados de las pruebas del 15 al 30 de noviembre de 2026.', figures: [['1000', 'personas a la vez, sin errores'], ['200 de 200', 'ventas exactas con stock limitado'], ['< 1 s', 'para recuperarse si se cae la base'], ['66', 'pruebas automáticas']] },
      { visual: 'security', title: 'Seguro desde el diseño', text: 'Las reglas importantes viven en el servidor, no en el navegador.', items: ['Precios y totales siempre calculados en el servidor', 'Contraseñas protegidas y sesiones que se pueden cerrar', 'Límites por cliente contra abusos', 'Auditoría de cada cambio del personal'] },
      { visual: 'phone', title: 'En el bolsillo', text: 'Se instala desde el navegador, sin tienda de apps.', items: ['Español, inglés y francés', 'Precios en dólares canadienses', 'El panel también funciona en el celular'] },
      { visual: 'gallery', title: 'Así se ve en el celular', text: 'Capturas reales de la web en un teléfono. Las fotos de los productos son ilustrativas.', items: ['Carta con filtros y búsqueda', 'Pago con tarjeta o Interac', 'Seguimiento del pedido en vivo', 'Panel y pedidos del día'] },
      { visual: 'cost', title: 'Cuánto cuesta publicarlo', text: 'Cloudflare Pages + Render + R2, más el dominio.', figures: [['USD 13,30', 'al mes por el alojamiento'], ['2,9 % + CA$0,30', 'por venta con tarjeta (Stripe)']] },
      { visual: 'next', title: 'Siguientes pasos', text: 'Lo que falta para abrir al público.', items: ['Comprar el dominio', 'Plan de pago y almacenamiento de fotos', 'Fotos reales y cuenta de Stripe de la empresa', 'Número de GST/HST y revisión del contador', 'Abrir al público'] },
    ],
  },
};

const en: Content = {
  arch: {
    title: 'System architecture',
    subtitle: 'How ORIGEN is built and where each order travels. Drag the model to rotate it and tap a piece to see what it does.',
    live: 'Live', dbOk: 'Database connected', dbDown: 'Database not responding', uptime: 'API up for {{min}} min', queue: 'Report queue running',
    flowCta: 'Show an order’s journey', flowStop: 'Stop the journey', dragHint: 'Drag to rotate · scroll to zoom', pick: 'Pieces',
    whatLabel: 'What it does', techLabel: 'Built with', factLabel: 'Measured',
    nodes: [
      { id: 'client', label: 'Customers', sub: 'phone and computer', what: 'The site customers and staff use, installable as an app and in three languages.', tech: 'React 18, TypeScript and Vite. Installable web app (PWA).', fact: 'The home page makes 6 API calls; coming back to a visited page makes none.' },
      { id: 'web', label: 'Website', sub: 'Cloudflare Pages', what: 'Serves the site’s files from servers close to each customer.', tech: 'Cloudflare Pages, free plan with commercial use allowed.', fact: 'The public site weighs about 235 KB compressed on first load.' },
      { id: 'api', label: 'API', sub: 'Node.js on Render', what: 'Receives orders, calculates totals and enforces the rules: prices, stock, payments and per-customer limits.', tech: 'Node.js and Express, 10 s micro-cache, several processes, versioned /api/v1.', fact: '1000 people at once without a single error in the load test.' },
      { id: 'db', label: 'Database', sub: 'PostgreSQL', what: 'Stores orders, payments, inventory and the audit log. Locks stock when selling so nothing is oversold.', tech: 'PostgreSQL 17, versioned migrations and SHA-256-checked backups.', fact: '300 simultaneous purchases with stock for 200: exactly 200 accepted.' },
      { id: 'worker', label: 'Report queue', sub: 'separate process', what: 'Builds large PDFs and spreadsheets without slowing the site. A repeated request reuses the same job.', tech: 'PostgreSQL queue with retries and automatic cleanup after 24 hours.', fact: 'While the yearly spreadsheet is built, the site answers in 6 ms.' },
      { id: 'storage', label: 'Files', sub: 'Cloudflare R2', what: 'Product photos and payment receipts; receipts are private.', tech: 'S3-compatible storage, free up to 10 GB.', fact: 'Every file is checked by its real content before it is stored.' },
    ],
    flow: [
      'The customer opens the menu: the site arrives from Cloudflare.',
      'They confirm the order and it travels to the API.',
      'The API locks the stock in PostgreSQL and calculates the total.',
      'The API answers with the order number.',
      'The customer follows the order live and the cashier sees it under “Right now”.',
    ],
    stackTitle: 'Built with',
    stack: [
      ['React + TypeScript', 'Fast, typed interface in three languages.'],
      ['Node.js + Express', 'Versioned API with strict validation of every field.'],
      ['PostgreSQL 17', 'Transactions and locks that prevent overselling.'],
      ['Job queue', 'Long reports in a separate process.'],
      ['Cloudflare', 'Site and files close to every customer.'],
      ['Installable app', 'Installs from the browser, no app store.'],
      ['Security', 'Protected passwords, per-customer limits and an audit log.'],
      ['Tests', '56 automated tests and a repeatable load test.'],
    ],
    umlTitle: 'Analysis and design diagrams', umlHint: 'Tap a diagram to open it full size.',
    uml: {
      '01-proceso': 'Order process', '02-cu-cliente': 'Customer use cases', '03-cu-personal': 'Staff use cases',
      '04-act-pedido': 'Activity: placing an order', '05-act-qr': 'Activity: payment verified by the shop', '06-secuencia': 'Order sequence',
      '07-estados-pedido': 'Order states', '08-estados-pago': 'Payment states', '09-clases': 'Class diagram',
      '10-er': 'Data model', '11-componentes': 'Components', '12-despliegue': 'Deployment', '13-ci': 'Continuous integration', '14-movil': 'Mobile app',
    },
  },
  present: {
    title: 'ORIGEN presentation', subtitle: 'To present the project in a meeting or on a big screen.',
    prev: 'Previous', next: 'Next', fullscreen: 'Full screen', exit: 'Exit full screen', keys: 'Use ← → to move and F for full screen.', swipe: 'Swipe sideways to change slides.',
    shots: { portada: 'Home', carta: 'Menu', producto: 'Product', carrito: 'Cart', pago: 'Payment', pedido: 'Order tracking', panel: 'Manager panel', pedidos: 'Today’s orders' },
    slides: [
      { visual: 'cup', title: 'ORIGEN Chocolates & Coffee', text: 'Order online, pay by card or Interac and pick up without queuing.' },
      { visual: 'steps', title: 'How a customer orders', text: 'Four steps, from a phone, no account needed.', items: ['Choose from the menu', 'Confirm: the server calculates the total', 'Pay by card, Interac or cash', 'Follow the order live'] },
      { visual: 'panel', title: 'The manager’s panel', text: 'Everything about the shop on one screen.', items: ['Sales for the period and their pace', 'Demand heat map', 'Inventory with recipes and alerts', 'PDF and Excel reports in the background', 'GST/HST taxes, customer chat and mailbox'] },
      { visual: 'arch', title: 'How it is built', text: 'Site on Cloudflare, API on Node.js, PostgreSQL database and a queue for long jobs.' },
      { visual: 'numbers', title: 'Tested with data', text: 'Test results from 15 to 30 November 2026.', figures: [['1000', 'people at once, no errors'], ['200 of 200', 'exact sales with limited stock'], ['< 1 s', 'to recover if the database goes down'], ['66', 'automated tests']] },
      { visual: 'security', title: 'Secure by design', text: 'The important rules live on the server, not in the browser.', items: ['Prices and totals always calculated on the server', 'Protected passwords and revocable sessions', 'Per-customer limits against abuse', 'Audit log of every staff change'] },
      { visual: 'phone', title: 'In your pocket', text: 'Installs from the browser, no app store.', items: ['Spanish, English and French', 'Prices in Canadian dollars', 'The panel works on phones too'] },
      { visual: 'gallery', title: 'How it looks on a phone', text: 'Real screenshots of the site on a phone. Product photos are illustrative.', items: ['Menu with filters and search', 'Pay by card or Interac', 'Live order tracking', 'Panel and today’s orders'] },
      { visual: 'cost', title: 'What it costs to publish', text: 'Cloudflare Pages + Render + R2, plus the domain.', figures: [['USD 13.30', 'per month for hosting'], ['2.9% + CA$0.30', 'per card sale (Stripe)']] },
      { visual: 'next', title: 'Next steps', text: 'What is left before opening to the public.', items: ['Buy the domain', 'Paid plan and photo storage', 'Real photos and the company’s Stripe account', 'GST/HST number and accountant review', 'Open to the public'] },
    ],
  },
};

const fr: Content = {
  arch: {
    title: 'Architecture du système',
    subtitle: 'Comment ORIGEN est construit et le trajet de chaque commande. Faites glisser le modèle pour le tourner et touchez une pièce pour voir son rôle.',
    live: 'En direct', dbOk: 'Base de données connectée', dbDown: 'Base de données sans réponse', uptime: 'API active depuis {{min}} min', queue: 'File de rapports active',
    flowCta: 'Voir le trajet d’une commande', flowStop: 'Arrêter le trajet', dragHint: 'Glisser pour tourner · molette pour zoomer', pick: 'Pièces',
    whatLabel: 'Rôle', techLabel: 'Technologie', factLabel: 'Mesuré',
    nodes: [
      { id: 'client', label: 'Clients', sub: 'téléphone et ordinateur', what: 'Le site des clients et du personnel, installable comme une application et en trois langues.', tech: 'React 18, TypeScript et Vite. Application web installable (PWA).', fact: 'L’accueil fait 6 appels à l’API ; revenir sur une page déjà vue n’en fait aucun.' },
      { id: 'web', label: 'Site', sub: 'Cloudflare Pages', what: 'Sert les fichiers du site depuis des serveurs proches de chaque client.', tech: 'Cloudflare Pages, offre gratuite avec usage commercial autorisé.', fact: 'Le site public pèse environ 235 Ko compressés au premier chargement.' },
      { id: 'api', label: 'API', sub: 'Node.js sur Render', what: 'Reçoit les commandes, calcule les totaux et applique les règles : prix, stock, paiements et limites par client.', tech: 'Node.js et Express, micro-cache de 10 s, plusieurs processus, /api/v1 versionnée.', fact: '1000 personnes à la fois sans aucune erreur lors du test de charge.' },
      { id: 'db', label: 'Base de données', sub: 'PostgreSQL', what: 'Conserve commandes, paiements, stock et journal d’audit. Verrouille le stock à la vente pour ne jamais survendre.', tech: 'PostgreSQL 17, migrations versionnées et sauvegardes vérifiées par SHA-256.', fact: '300 achats simultanés pour un stock de 200 : exactement 200 acceptés.' },
      { id: 'worker', label: 'File de rapports', sub: 'processus séparé', what: 'Génère les grands PDF et tableurs sans ralentir le site. Une demande répétée réutilise la même tâche.', tech: 'File PostgreSQL avec reprises et nettoyage automatique après 24 heures.', fact: 'Pendant la génération du tableur annuel, le site répond en 6 ms.' },
      { id: 'storage', label: 'Fichiers', sub: 'Cloudflare R2', what: 'Photos des produits et justificatifs de paiement ; les justificatifs sont privés.', tech: 'Stockage compatible S3, gratuit jusqu’à 10 Go.', fact: 'Chaque fichier est vérifié selon son contenu réel avant d’être enregistré.' },
    ],
    flow: [
      'Le client ouvre la carte : le site arrive depuis Cloudflare.',
      'Il confirme sa commande, qui part vers l’API.',
      'L’API verrouille le stock dans PostgreSQL et calcule le total.',
      'L’API répond avec le numéro de commande.',
      'Le client suit sa commande en direct et le caissier la voit dans « En ce moment ».',
    ],
    stackTitle: 'Technologie',
    stack: [
      ['React + TypeScript', 'Interface rapide, typée, en trois langues.'],
      ['Node.js + Express', 'API versionnée avec validation stricte de chaque champ.'],
      ['PostgreSQL 17', 'Transactions et verrous qui empêchent la survente.'],
      ['File de tâches', 'Les longs rapports dans un processus séparé.'],
      ['Cloudflare', 'Site et fichiers proches de chaque client.'],
      ['Application installable', 'S’installe depuis le navigateur, sans magasin d’applications.'],
      ['Sécurité', 'Mots de passe protégés, limites par client et audit.'],
      ['Tests', '56 tests automatiques et un test de charge reproductible.'],
    ],
    umlTitle: 'Diagrammes d’analyse et de conception', umlHint: 'Touchez un diagramme pour l’agrandir.',
    uml: {
      '01-proceso': 'Processus de commande', '02-cu-cliente': 'Cas d’utilisation client', '03-cu-personal': 'Cas d’utilisation du personnel',
      '04-act-pedido': 'Activité : passer commande', '05-act-qr': 'Activité : paiement vérifié par la boutique', '06-secuencia': 'Séquence de commande',
      '07-estados-pedido': 'États de la commande', '08-estados-pago': 'États du paiement', '09-clases': 'Diagramme de classes',
      '10-er': 'Modèle de données', '11-componentes': 'Composants', '12-despliegue': 'Déploiement', '13-ci': 'Intégration continue', '14-movil': 'Application mobile',
    },
  },
  present: {
    title: 'Présentation d’ORIGEN', subtitle: 'Pour présenter le projet en réunion ou sur grand écran.',
    prev: 'Précédent', next: 'Suivant', fullscreen: 'Plein écran', exit: 'Quitter le plein écran', keys: 'Utilisez ← → pour avancer et F pour le plein écran.', swipe: 'Glissez sur les côtés pour changer de diapositive.',
    shots: { portada: 'Accueil', carta: 'Carte', producto: 'Produit', carrito: 'Panier', pago: 'Paiement', pedido: 'Suivi', panel: 'Panneau du gérant', pedidos: 'Commandes du jour' },
    slides: [
      { visual: 'cup', title: 'ORIGEN Chocolats & Cafés', text: 'Commandez en ligne, payez par carte ou Interac et récupérez sans faire la queue.' },
      { visual: 'steps', title: 'Comment un client commande', text: 'Quatre étapes, depuis un téléphone, sans compte.', items: ['Choisir sur la carte', 'Confirmer : le serveur calcule le total', 'Payer par carte, Interac ou en espèces', 'Suivre la commande en direct'] },
      { visual: 'panel', title: 'Le panneau du gérant', text: 'Tout le commerce sur un seul écran.', items: ['Ventes de la période et leur rythme', 'Carte de chaleur de la demande', 'Stock avec recettes et alertes', 'Rapports PDF et Excel en arrière-plan', 'Taxes TPS/TVH, clavardage et boîte à idées'] },
      { visual: 'arch', title: 'Comment c’est construit', text: 'Site sur Cloudflare, API en Node.js, base PostgreSQL et une file pour les longues tâches.' },
      { visual: 'numbers', title: 'Testé avec des données', text: 'Résultats des tests du 15 au 30 novembre 2026.', figures: [['1000', 'personnes à la fois, sans erreur'], ['200 sur 200', 'ventes exactes avec stock limité'], ['< 1 s', 'pour se rétablir si la base tombe'], ['66', 'tests automatiques']] },
      { visual: 'security', title: 'Sûr dès la conception', text: 'Les règles importantes vivent sur le serveur, pas dans le navigateur.', items: ['Prix et totaux toujours calculés sur le serveur', 'Mots de passe protégés et sessions révocables', 'Limites par client contre les abus', 'Audit de chaque modification du personnel'] },
      { visual: 'phone', title: 'Dans la poche', text: 'S’installe depuis le navigateur, sans magasin d’applications.', items: ['Espagnol, anglais et français', 'Prix en dollars canadiens', 'Le panneau fonctionne aussi sur téléphone'] },
      { visual: 'gallery', title: 'Sur un téléphone', text: 'Captures réelles du site sur un téléphone. Les photos des produits sont illustratives.', items: ['Carte avec filtres et recherche', 'Paiement par carte ou Interac', 'Suivi de la commande en direct', 'Panneau et commandes du jour'] },
      { visual: 'cost', title: 'Coût de la mise en ligne', text: 'Cloudflare Pages + Render + R2, plus le domaine.', figures: [['USD 13,30', 'par mois pour l’hébergement'], ['2,9 % + 0,30 $ CA', 'par vente par carte (Stripe)']] },
      { visual: 'next', title: 'Prochaines étapes', text: 'Ce qui reste avant l’ouverture au public.', items: ['Acheter le domaine', 'Forfait payant et stockage des photos', 'Vraies photos et compte Stripe de l’entreprise', 'Numéro de TPS/TVH et vérification du comptable', 'Ouvrir au public'] },
    ],
  },
};

const ALL: Record<Lang, Content> = { es, en, fr };
export const showcase = (lang: string): Content => ALL[(lang?.slice(0, 2) as Lang)] ?? es;
