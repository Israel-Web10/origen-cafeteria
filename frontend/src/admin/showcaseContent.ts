// Textos de las páginas "Arquitectura" y "Presentación" del panel, en los tres idiomas.
// Son textos largos y explicativos: viven aquí y no en los JSON de i18n para que esos archivos sigan siendo
// la lista de textos cortos de la interfaz.
// Regla: lo que está publicado se cuenta como es, y lo que falta va en un campo `plan` o en la columna del plan.
import type { BearState } from '../lib/bearMachine';
import type { ThemeId } from '../themes/registry';
import type { ObjectId } from '../themes/elegante/objetos/objetos';
import type { NodeId } from './archModel';

// ---------- Cifras medidas: cada una se escribe una sola vez y vale para las dos páginas y los tres idiomas ----------
// Medidas el 27 de diciembre de 2026 (la carga y el Excel, el 24); el método y el detalle están en docs/PRUEBAS.md.
// Al repetir una prueba, se cambia aquí.
/** Pruebas de la API que pasan: cd backend && npm test */
const TESTS = 87;
/** Consultas a la API en la primera visita al inicio, y al volver a él antes de 20 segundos */
const CALLS = { first: 7, back: 1 };
/** KB comprimidos que descarga la primera visita al inicio, y cuántos son de código */
const WEIGHT = { total: 670, code: 450 };
/** Prueba de carga: npm run test:load -- --users 1000 */
const LOAD = { people: 1000, buyers: 300, stock: 200 };
/** Lo que más tardó la carta (ms) mientras se generaba el Excel anual, y cuántos miles de pedidos tenía ese Excel */
const BUSY = { ms: 7, thousands: 43 };
/** Páginas públicas y del panel revisadas en computadora y en celular */
const PAGES = 45;
const TABLES = 33;

export type Lang = 'es' | 'en' | 'fr';
export interface NodeInfo { id: NodeId; label: string; sub: string; what: string; tech: string; fact: string; plan?: string }
export type Visual = 'cup' | 'steps' | 'style' | 'objects' | 'panel' | 'arch' | 'numbers' | 'security' | 'phone' | 'gallery' | 'cost' | 'next';
/** Capturas reales de la web en un celular de 390 px (frontend/public/presentacion/), con su nombre por idioma. */
export type ShotId = 'portada' | 'carta' | 'producto' | 'carrito' | 'pago' | 'pedido' | 'panel' | 'pedidos';
/** Páginas que cambian con el estilo de la web; en las demás solo cambian los colores. */
export type StylePage = 'inicio' | 'carta' | 'promos' | 'local';
export interface Slide { title: string; text: string; visual: Visual; items?: string[]; figures?: [string, string][] }
interface StyleInfo { title: string; text: string; pages: Record<StylePage, [name: string, text: string]> }
interface Stage { title: string; text: string; items: [string, string][] }

interface Content {
  arch: {
    title: string; subtitle: string; live: string; dbOk: string; dbDown: string; uptime: string; queue: string;
    flowCta: string; flowStop: string; dragHint: string; pick: string; whatLabel: string; techLabel: string; factLabel: string; planLabel: string;
    zone: string; nodes: NodeInfo[]; flow: string[];
    deploy: { title: string; now: Stage; plan: Stage };
    stackTitle: string; stack: [string, string][];
    design: {
      title: string; text: string; choose: string; rest: string; restCta: string;
      objectsTitle: string; objectsText: string; objects: Record<ObjectId, [name: string, text: string]>; objectsNote: string;
      bearTitle: string; bearText: string; bear: Record<BearState, [name: string, when: string]>; calm: string;
    } & Record<ThemeId, StyleInfo>;
    umlTitle: string; umlHint: string; uml: Record<string, string>;
  };
  present: {
    title: string; subtitle: string; prev: string; next: string; fullscreen: string; exit: string; keys: string; swipe: string;
    shots: Record<ShotId, string>; slides: Slide[];
  };
}

const es: Content = {
  arch: {
    title: 'Arquitectura del sistema',
    subtitle: 'Cómo está construido ORIGEN, dónde está publicado y por dónde viaja cada pedido. Arrastra el modelo para girarlo y toca una pieza para ver qué hace.',
    live: 'En vivo', dbOk: 'Base de datos conectada', dbDown: 'Base de datos sin respuesta', uptime: 'API encendida hace {{min}} min', queue: 'Reportes en un proceso aparte',
    flowCta: 'Ver el recorrido de un pedido', flowStop: 'Detener el recorrido', dragHint: 'Arrastra para girar · rueda para acercar', pick: 'Piezas',
    whatLabel: 'Qué hace', techLabel: 'Con qué está hecho', factLabel: 'Dato medido', planLabel: 'Plan, todavía sin hacer',
    zone: 'Un solo servicio en Render',
    nodes: [
      { id: 'client', label: 'Clientes', sub: 'celular y computadora', what: 'La web que usan clientes y personal, instalable como app en el celular y en tres idiomas.', tech: 'React 18, TypeScript y Vite. Aplicación web instalable (PWA).', fact: `La primera visita al inicio hace ${CALLS.first} consultas a la API; al volver enseguida, ${CALLS.back}.` },
      { id: 'web', label: 'Web', sub: 'en Render, junto a la API', what: 'Entrega las páginas, los dibujos y las fotos de la carta, con el estilo que toca ese día.', tech: 'Archivos compilados con Vite. Los sirve la propia API, sin contratar otro servicio.', fact: `La primera visita al inicio descarga unos ${WEIGHT.total} KB; ${WEIGHT.code} son código.`, plan: 'Con muchas más visitas, servirla desde Cloudflare Pages, más cerca de cada cliente.' },
      { id: 'api', label: 'API', sub: 'Node.js en Render', what: 'Recibe los pedidos, calcula los totales y aplica las reglas: precios, stock, impuestos, pagos y límites por cliente.', tech: 'Node.js 22 y Express, micro-caché de 10 s y versión /api/v1. Hoy trabaja con un solo proceso.', fact: `${LOAD.people} personas a la vez sin un solo error, en una computadora de desarrollo. El plan gratuito no se ha probado con esa carga.`, plan: 'Para abrir al público, un servidor de pago que no se duerma cuando no hay visitas.' },
      { id: 'db', label: 'Base de datos', sub: 'PostgreSQL en Neon', what: 'Guarda pedidos, pagos, inventario y auditoría. Bloquea el stock al vender para no vender de más.', tech: `PostgreSQL 18 con ${TABLES} tablas, migraciones versionadas y scripts de respaldo que se comprueban con SHA-256.`, fact: `${LOAD.buyers} compras simultáneas con stock para ${LOAD.stock}: exactamente ${LOAD.stock} aceptadas.`, plan: 'Para abrir al público, un plan de pago. El gratuito no vence, pero se detiene si se acaban sus horas de uso del mes.' },
      { id: 'worker', label: 'Cola de reportes', sub: 'proceso aparte', what: 'Genera los PDF y Excel grandes sin frenar la web. Si alguien pide dos veces el mismo, se reutiliza.', tech: 'Cola en PostgreSQL con reintentos y limpieza a las 24 horas. El proceso se enciende al pedir un reporte y se apaga al terminar.', fact: `Mientras se genera un Excel anual con ${BUSY.thousands} mil pedidos, la carta responde en menos de ${BUSY.ms} ms.` },
      { id: 'storage', label: 'Archivos', sub: 'hoy, dentro de la base', what: 'Las fotos que sube el personal y los comprobantes de pago; los comprobantes son privados.', tech: 'Se guardan en PostgreSQL, porque el disco del plan gratuito se borra en cada publicación.', fact: 'Cada archivo se valida por su contenido real antes de guardarse.', plan: 'Con muchas fotos, pasarlas a Cloudflare R2. La conexión ya está programada, pero solo se probó con un simulador.' },
    ],
    flow: [
      'El cliente abre la carta: la web llega desde Render.',
      'Confirma su pedido y este viaja a la API, en el mismo servicio.',
      'La API bloquea el stock en PostgreSQL y calcula el total.',
      'La API responde con el número de pedido.',
      'El cliente sigue su pedido en vivo y el cajero lo ve en «Ahora mismo».',
    ],
    deploy: {
      title: 'Dónde está publicada',
      now: {
        title: 'Hoy: vista previa', text: 'Sirve para mostrarla. Los datos son de ejemplo y los pagos, simulados.',
        items: [
          ['Servidor', 'Un servicio gratuito de Render en Virginia, con la web, la API y la cola de reportes.'],
          ['Base de datos', 'PostgreSQL 18 gratuita en Neon, también en Virginia. No tiene fecha de vencimiento.'],
          ['Fotos y comprobantes', 'Dentro de la base de datos.'],
          ['Cómo se publica', 'A mano desde Render, cuando las pruebas de GitHub salen en verde.'],
          ['Límites', 'Sin visitas se duerme, y la primera carga puede tardar cerca de un minuto. La base tiene hasta 400 horas de uso al mes: si se acaban, la web se detiene hasta el mes siguiente, sin perder datos.'],
          ['Costo', 'USD 0 al mes.'],
        ],
      },
      plan: {
        title: 'Plan: abrir al público', text: 'Todavía no está contratado ni hecho.',
        items: [
          ['Servidor', 'Render de pago, siempre encendido: USD 7 al mes.'],
          ['Base de datos', 'Render de pago, con restauración de los últimos 3 días: USD 6 al mes más USD 0,30 por GB.'],
          ['Dominio', 'Propio y con HTTPS.'],
          ['Pagos', 'Cuenta de Stripe de la empresa: 2,9 % + CA$0,30 por venta con tarjeta.'],
          ['Si crece', 'La web en Cloudflare Pages y las fotos en Cloudflare R2.'],
          ['Costo', 'USD 13,30 al mes más el dominio, con los precios del 24 de diciembre de 2026.'],
        ],
      },
    },
    stackTitle: 'Con qué está hecho',
    stack: [
      ['React + TypeScript', 'Interfaz rápida, tipada y en tres idiomas.'],
      ['Node.js + Express', 'API versionada con validación estricta de cada dato.'],
      ['PostgreSQL', 'Transacciones y bloqueos que evitan vender de más.'],
      ['Render y Neon', 'Render publica la web y la API. Neon guarda la base de datos.'],
      ['Three.js', 'La tableta que se abre y se parte al bajar, y los objetos en 3D que se giran con la mano.'],
      ['Blender', 'Con él se modelaron los ocho objetos en 3D del estilo elegante.'],
      ['Dibujos propios', 'Las ilustraciones SVG del estilo de los 80, hechas para ORIGEN.'],
      ['GSAP ScrollTrigger', 'Mueve cada capa de los dibujos a su velocidad al bajar.'],
      ['Lenis', 'Desplazamiento suave con el ratón. En el celular se deja el natural.'],
      ['Movimiento reducido', 'Si la persona lo pide, todo queda quieto y GSAP y Lenis no se descargan.'],
      ['App instalable', 'Se instala desde el navegador, sin tienda de apps.'],
      ['Cola de trabajos', 'Reportes largos en un proceso aparte.'],
      ['Seguridad', 'Contraseñas protegidas, verificación en dos pasos, límites por cliente y auditoría.'],
      ['Pruebas', `${TESTS} pruebas automáticas y una prueba de carga repetible.`],
    ],
    design: {
      title: 'Diseño de la web',
      text: 'La web tiene tres estilos completos, con los mismos productos, precios y pedidos. El gerente elige cuál se usa y puede programar las fechas en que cambia sola.', choose: 'Abrir el catálogo de estilos',
      elegante: {
        title: 'Elegante, el estilo de siempre',
        text: 'La portada es la envoltura de una tableta de chocolate. Lo demás es letra fina, fotos grandes y espacio.',
        pages: {
          inicio: ['Inicio', 'La tableta en 3D se abre y se parte al bajar. Más abajo, cada categoría tiene su objeto en una mesa que gira.'],
          carta: ['Carta y productos', 'Fotos grandes. Al cambiar de categoría, la mesa gira hasta su objeto.'],
          promos: ['Promociones', 'Una caja de bombones que se abre. Cada descuento es una etiqueta con papel e hilo dorado.'],
          local: ['Nuestro local', 'Las fotos y el horario. Si está abierto, la taza se da la vuelta y se llena.'],
        },
      },
      original: {
        title: 'Original, para el invierno y los sabores nuevos',
        text: 'El primer diseño de la web: chocolate por todas partes, letras grandes, videos y fotos a toda pantalla.',
        pages: {
          inicio: ['Inicio', 'La tableta en 3D gira sobre el nombre de su sabor. Al bajar se abre, se parte y cambia de lado.'],
          carta: ['Carta y productos', 'Un video de café en la cabecera y los productos en tarjetas.'],
          promos: ['Promociones', 'Las ofertas vigentes sobre un video de la barra.'],
          local: ['Nuestro local', 'El video y las fotos del espacio.'],
        },
      },
      ochenta: {
        title: 'Anime de los 80, para campañas',
        text: 'Dibujos hechos para ORIGEN: contorno de tinta, sombras planas y líneas de velocidad. El inicio usa la paleta completa; las otras páginas, papel crema y un solo color.',
        pages: {
          inicio: ['Inicio', 'Paleta completa. Las capas de la ciudad se mueven a distinta velocidad al bajar.'],
          carta: ['Carta y productos', 'Naranja. Cada categoría es una repisa con su dibujo, y las fotos conservan sus colores.'],
          promos: ['Promociones', 'Rosa. Cada descuento es un boleto con su fecha y los días que quedan.'],
          local: ['Nuestro local', 'Turquesa. Las fotos del espacio van en viñetas.'],
        },
      },
      rest: 'Nuestra historia y Visítanos son iguales en los tres estilos. El color del papel, del carrito, del pago, de las cuentas y de este panel sale de la paleta que se elige en Configuración.', restCta: 'Elegir la paleta',
      objectsTitle: 'Los objetos en 3D', objectsText: 'Ocho piezas hechas para ORIGEN. Gira la mesa con el ratón o con el dedo, o toca un nombre.',
      objects: {
        taza: ['Taza de café', 'Está en Cafés y en Nuestro local. El café se mece al girar la mesa.'],
        tableta: ['Tabletas', 'Las cinco tabletas se abren como un acordeón y se vuelven a juntar.'],
        chocolatera: ['Chocolatera', 'Está en Chocolate y cacao. El molinillo gira y bate el chocolate.'],
        vaso: ['Vaso frío', 'Está en Bebidas frías. Los hielos chocan y el café se inclina.'],
        croissant: ['Croissant', 'Está en Repostería. Cae en el plato y le llueve azúcar.'],
        huevo: ['Huevo', 'Está en Desayunos. La tapa se levanta y se queda sobre la tabla.'],
        bombonera: ['Caja de bombones', 'Está en Promociones. Se abre cuando llegas a la página.'],
        mazorca: ['Mazorca de cacao', 'Está en el inicio y se abre al bajar. También sale en una categoría nueva mientras no tenga foto.'],
      },
      objectsNote: 'La loza y el papel llevan el color de la paleta elegida. Si subes una foto a una categoría, sale tu foto en lugar del objeto.',
      bearTitle: 'El osito del inicio de sesión', bearText: 'Está en los tres estilos, con la figura de cada uno: grabado en oro sobre la funda, de chocolate moldeado o dibujado como en un anime. Reacciona a lo que pasa en el formulario. Elige un estilo y un estado para verlo.',
      bear: {
        mirar: ['Mira', 'Sigue con los ojos lo que se escribe en el correo.'],
        taparse: ['Se tapa los ojos', 'Mientras se escribe la contraseña o el código de dos pasos.'],
        celebrar: ['Celebra', 'Cuando los datos son correctos, antes de entrar.'],
        triste: ['Se pone triste', 'Si la contraseña no es correcta o algo falla. Al volver a escribir, se recupera.'],
      },
      calm: 'Con movimiento reducido o en modo ligero, el osito cambia de pose sin moverse, los objetos en 3D son fotos y las demás animaciones se apagan.',
    },
    umlTitle: 'Diagramas de análisis y diseño', umlHint: 'Toca un diagrama para verlo en grande.',
    uml: {
      '01-proceso': 'Proceso de desarrollo', '02-cu-cliente': 'Casos de uso del cliente', '03-cu-personal': 'Casos de uso del personal',
      '04-act-pedido': 'Actividad: hacer un pedido', '05-act-qr': 'Actividad: pago verificado por el local', '06-secuencia': 'Secuencia del pedido',
      '07-estados-pedido': 'Estados del pedido', '08-estados-pago': 'Estados del pago', '09-clases': 'Diagrama de clases',
      '10-er': 'Modelo de datos', '11-componentes': 'Componentes', '12-despliegue': 'Despliegue', '13-ci': 'Integración continua', '14-movil': 'App en el celular',
      '15-osito': 'Estados del osito', '16-estilos': 'Qué estilo usa la web hoy',
    },
  },
  present: {
    title: 'Presentación de ORIGEN', subtitle: 'Para mostrar el proyecto en una reunión o en pantalla grande.',
    prev: 'Anterior', next: 'Siguiente', fullscreen: 'Pantalla completa', exit: 'Salir de pantalla completa', keys: 'Usa ← → para avanzar y F para pantalla completa.', swipe: 'Desliza a los lados para cambiar de diapositiva.',
    shots: { portada: 'Portada', carta: 'Carta', producto: 'Producto', carrito: 'Carrito', pago: 'Pago', pedido: 'Seguimiento', panel: 'Panel del gerente', pedidos: 'Pedidos del día' },
    slides: [
      { visual: 'cup', title: 'ORIGEN Chocolates y Cafés', text: 'Pide en línea, paga con tarjeta o Interac y recoge sin hacer fila.' },
      { visual: 'steps', title: 'Cómo pide un cliente', text: 'Cuatro pasos, desde el celular y sin crear una cuenta.', items: ['Elige en la carta', 'Confirma: el total lo calcula el servidor', 'Paga con tarjeta, Interac o efectivo', 'Sigue su pedido en vivo'] },
      { visual: 'style', title: 'Tres estilos, una sola web', text: 'El gerente elige el diseño desde el panel o lo programa por fechas.', items: ['Elegante, para todo el año', 'Original, para el invierno y los sabores nuevos', 'Anime de los 80, para campañas', 'Cambia sola el día elegido y después vuelve al de siempre'] },
      { visual: 'objects', title: 'Objetos que se giran con la mano', text: 'El estilo elegante tiene ocho objetos en 3D hechos para ORIGEN. Arrastra la mesa para girarla.', items: ['Cada categoría de la carta tiene el suyo', 'En Nuestro local, la taza se llena cuando está abierto', 'Toman el color de la paleta de la marca'] },
      { visual: 'panel', title: 'El panel del gerente', text: 'Todo lo del local en una pantalla.', items: ['Ventas del periodo y su ritmo', 'Mapa de calor de la demanda', 'Inventario con recetas y alertas', 'Reportes PDF y Excel en segundo plano', 'Impuestos GST/HST, chat y buzón de clientes'] },
      { visual: 'arch', title: 'Cómo está construido', text: 'Un servicio en Render con la web y la API, una base de datos PostgreSQL en Neon y una cola para los trabajos largos.' },
      { visual: 'numbers', title: 'Probado con datos', text: 'Medido en diciembre de 2026 en una computadora de desarrollo, con datos de prueba.', figures: [[String(LOAD.people), 'personas a la vez, sin errores'], [`${LOAD.stock} de ${LOAD.stock}`, 'ventas exactas con stock limitado'], [String(PAGES), 'páginas revisadas en computadora y celular'], [String(TESTS), 'pruebas automáticas']] },
      { visual: 'security', title: 'Seguro desde el diseño', text: 'Las reglas importantes viven en el servidor, no en el navegador.', items: ['Precios y totales siempre calculados en el servidor', 'Contraseñas protegidas, verificación en dos pasos y sesiones que se pueden cerrar', 'Límites por cliente contra abusos', 'Auditoría de cada cambio del personal'] },
      { visual: 'phone', title: 'En el bolsillo', text: 'Se instala desde el navegador, sin tienda de apps.', items: ['Español, inglés y francés', 'Precios en dólares canadienses', 'El panel también funciona en el celular'] },
      { visual: 'gallery', title: 'Así se ve en el celular', text: 'Capturas reales de la web en un teléfono. Las fotos de los productos son ilustrativas.', items: ['Carta con filtros y búsqueda', 'Pago con tarjeta o Interac', 'Seguimiento del pedido en vivo', 'Panel y pedidos del día'] },
      { visual: 'cost', title: 'Cuánto cuesta', text: 'La vista previa de hoy no cuesta nada. Para abrir al público hace falta un plan de pago.', figures: [['USD 13,30', 'al mes en Render, más el dominio'], ['2,9 % + CA$0,30', 'por venta con tarjeta (Stripe)'], ['USD 0', 'hoy, con los planes gratuitos']] },
      { visual: 'next', title: 'Siguientes pasos', text: 'Lo que falta para abrir al público.', items: ['Contratar el servidor y la base de datos de pago: los gratuitos se duermen y tienen límites', 'Comprar el dominio', 'Fotos reales del local y de los productos', 'Cuenta de Stripe de la empresa: hoy los pagos son simulados', 'Número de GST/HST y revisión del contador', 'Abrir al público'] },
    ],
  },
};

const en: Content = {
  arch: {
    title: 'System architecture',
    subtitle: 'How ORIGEN is built, where it is published and where each order travels. Drag the model to rotate it and tap a piece to see what it does.',
    live: 'Live', dbOk: 'Database connected', dbDown: 'Database not responding', uptime: 'API up for {{min}} min', queue: 'Reports in a separate process',
    flowCta: 'Show an order’s journey', flowStop: 'Stop the journey', dragHint: 'Drag to rotate · scroll to zoom', pick: 'Pieces',
    whatLabel: 'What it does', techLabel: 'Built with', factLabel: 'Measured', planLabel: 'Planned, not done yet',
    zone: 'One service on Render',
    nodes: [
      { id: 'client', label: 'Customers', sub: 'phone and computer', what: 'The site customers and staff use, installable as an app and in three languages.', tech: 'React 18, TypeScript and Vite. Installable web app (PWA).', fact: `The first visit to the home page makes ${CALLS.first} API calls; coming back right away makes ${CALLS.back}.` },
      { id: 'web', label: 'Website', sub: 'on Render, with the API', what: 'Delivers the pages, the drawings and the menu photos, in the style of the day.', tech: 'Files built with Vite. The API itself serves them, with no other service to pay for.', fact: `The first visit to the home page downloads about ${WEIGHT.total} KB; ${WEIGHT.code} of them are code.`, plan: 'With many more visits, serve it from Cloudflare Pages, closer to each customer.' },
      { id: 'api', label: 'API', sub: 'Node.js on Render', what: 'Receives orders, calculates totals and enforces the rules: prices, stock, taxes, payments and per-customer limits.', tech: 'Node.js 22 and Express, 10 s micro-cache, versioned /api/v1. It runs as a single process today.', fact: `${LOAD.people} people at once without a single error, on a development computer. The free plan has not been tested under that load.`, plan: 'To open to the public, a paid server that does not go to sleep when there are no visits.' },
      { id: 'db', label: 'Database', sub: 'PostgreSQL on Neon', what: 'Stores orders, payments, inventory and the audit log. Locks stock when selling so nothing is oversold.', tech: `PostgreSQL 18 with ${TABLES} tables, versioned migrations and SHA-256-checked backup scripts.`, fact: `${LOAD.buyers} simultaneous purchases with stock for ${LOAD.stock}: exactly ${LOAD.stock} accepted.`, plan: 'To open to the public, a paid plan. The free one does not expire, but it stops if its monthly hours run out.' },
      { id: 'worker', label: 'Report queue', sub: 'separate process', what: 'Builds large PDFs and spreadsheets without slowing the site. A repeated request reuses the same job.', tech: 'PostgreSQL queue with retries and cleanup after 24 hours. The process starts when a report is requested and stops when it is done.', fact: `While a yearly spreadsheet with ${BUSY.thousands} thousand orders is built, the menu answers in under ${BUSY.ms} ms.` },
      { id: 'storage', label: 'Files', sub: 'in the database for now', what: 'Photos uploaded by staff and payment receipts; receipts are private.', tech: 'They are kept in PostgreSQL, because the free plan’s disk is wiped on every publication.', fact: 'Every file is checked by its real content before it is stored.', plan: 'With many photos, move them to Cloudflare R2. The connection is already written, but it has only been tested with a simulator.' },
    ],
    flow: [
      'The customer opens the menu: the site arrives from Render.',
      'They confirm the order and it travels to the API, in the same service.',
      'The API locks the stock in PostgreSQL and calculates the total.',
      'The API answers with the order number.',
      'The customer follows the order live and the cashier sees it under “Right now”.',
    ],
    deploy: {
      title: 'Where it is published',
      now: {
        title: 'Today: preview', text: 'It is there to be shown. The data is sample data and payments are simulated.',
        items: [
          ['Server', 'One free Render service in Virginia, with the site, the API and the report queue.'],
          ['Database', 'Free PostgreSQL 18 on Neon, also in Virginia. It has no expiry date.'],
          ['Photos and receipts', 'Inside the database.'],
          ['How it is published', 'By hand from Render, once the GitHub tests are green.'],
          ['Limits', 'It goes to sleep without visits, and the first load can take about a minute. The database has up to 400 hours of use per month: if they run out, the site stops until the next month, without losing data.'],
          ['Cost', 'USD 0 per month.'],
        ],
      },
      plan: {
        title: 'Plan: open to the public', text: 'Not contracted or done yet.',
        items: [
          ['Server', 'Paid Render, always on: USD 7 per month.'],
          ['Database', 'Paid Render, with restore for the last 3 days: USD 6 per month plus USD 0.30 per GB.'],
          ['Domain', 'Its own, with HTTPS.'],
          ['Payments', 'The company’s Stripe account: 2.9% + CA$0.30 per card sale.'],
          ['If it grows', 'The site on Cloudflare Pages and the photos on Cloudflare R2.'],
          ['Cost', 'USD 13.30 per month plus the domain, at 24 December 2026 prices.'],
        ],
      },
    },
    stackTitle: 'Built with',
    stack: [
      ['React + TypeScript', 'Fast, typed interface in three languages.'],
      ['Node.js + Express', 'Versioned API with strict validation of every field.'],
      ['PostgreSQL', 'Transactions and locks that prevent overselling.'],
      ['Render and Neon', 'Render publishes the site and the API. Neon keeps the database.'],
      ['Three.js', 'The bar that opens and snaps on scroll, and the 3D objects visitors can turn by hand.'],
      ['Blender', 'Used to model the eight 3D objects of the elegant style.'],
      ['Original drawings', 'The SVG illustrations of the 80s style, made for ORIGEN.'],
      ['GSAP ScrollTrigger', 'Moves each layer of the drawings at its own speed on scroll.'],
      ['Lenis', 'Smooth scrolling with a mouse. Phones keep their natural scroll.'],
      ['Reduced motion', 'If the visitor asks for it, everything stays still and GSAP and Lenis are not downloaded.'],
      ['Installable app', 'Installs from the browser, no app store.'],
      ['Job queue', 'Long reports in a separate process.'],
      ['Security', 'Protected passwords, two-step verification, per-customer limits and an audit log.'],
      ['Tests', `${TESTS} automated tests and a repeatable load test.`],
    ],
    design: {
      title: 'Website design',
      text: 'The site has three complete styles, with the same products, prices and orders. The manager picks which one is used and can schedule the dates when it changes by itself.', choose: 'Open the style catalogue',
      elegante: {
        title: 'Elegant, the everyday style',
        text: 'The cover is the wrapper of a chocolate bar. The rest is fine lettering, large photos and space.',
        pages: {
          inicio: ['Home', 'The 3D bar opens and snaps on scroll. Further down, each category has its object on a turning table.'],
          carta: ['Menu and products', 'Large photos. When the category changes, the table turns to its object.'],
          promos: ['Promotions', 'A box of chocolates that opens. Each discount is a label with paper and gold thread.'],
          local: ['Our place', 'Photos and opening hours. When the café is open, the cup turns over and fills.'],
        },
      },
      original: {
        title: 'Original, for winter and new flavours',
        text: 'The first design of the site: chocolate everywhere, large lettering, and full-screen videos and photos.',
        pages: {
          inicio: ['Home', 'The 3D bar turns over the name of its flavour. On scroll it opens, breaks and changes sides.'],
          carta: ['Menu and products', 'A coffee video at the top and the products in cards.'],
          promos: ['Promotions', 'Current offers over a video of the bar.'],
          local: ['Our place', 'The video and photos of the space.'],
        },
      },
      ochenta: {
        title: '80s anime, for campaigns',
        text: 'Drawings made for ORIGEN: ink outlines, flat shadows and speed lines. The home page uses the full palette; the other pages use cream paper and a single colour.',
        pages: {
          inicio: ['Home', 'Full palette. The city layers move at different speeds on scroll.'],
          carta: ['Menu and products', 'Orange. Each category is a shelf with its own drawing, and photos keep their colours.'],
          promos: ['Promotions', 'Pink. Each discount is a ticket with its date and the days left.'],
          local: ['Our place', 'Turquoise. The photos of the space sit in comic panels.'],
        },
      },
      rest: 'Our story and Visit us are the same in all three styles. The colour of the paper, the cart, the checkout, accounts and this panel comes from the palette chosen in Settings.', restCta: 'Choose the palette',
      objectsTitle: 'The 3D objects', objectsText: 'Eight pieces made for ORIGEN. Turn the table with the mouse or a finger, or tap a name.',
      objects: {
        taza: ['Coffee cup', 'In Coffee and in Our place. The coffee sways as the table turns.'],
        tableta: ['Chocolate bars', 'The five bars open like an accordion and settle again.'],
        chocolatera: ['Chocolate jug', 'In Chocolate and cacao. The whisk spins and froths the chocolate.'],
        vaso: ['Iced glass', 'In Cold drinks. The ice cubes knock together and the coffee tilts.'],
        croissant: ['Croissant', 'In Pastries. It lands on the plate and sugar falls over it.'],
        huevo: ['Boiled egg', 'In Breakfast. The top lifts off and rests on the board.'],
        bombonera: ['Box of chocolates', 'In Promotions. It opens when you reach the page.'],
        mazorca: ['Cocoa pod', 'On the home page, where it opens on scroll. It also stands in for a new category until it has a photo.'],
      },
      objectsNote: 'The china and the paper take the colour of the chosen palette. If you upload a photo for a category, your photo is shown instead of the object.',
      bearTitle: 'The sign-in bear', bearText: 'It is in all three styles, each with its own figure: engraved in gold on the wrapper, moulded in chocolate or drawn like an anime. It reacts to what happens in the form. Pick a style and a state to see it.',
      bear: {
        mirar: ['Watches', 'Its eyes follow what is typed in the email field.'],
        taparse: ['Covers its eyes', 'While the password or the two-step code is typed.'],
        celebrar: ['Celebrates', 'When the details are correct, just before going in.'],
        triste: ['Gets sad', 'If the password is wrong or something fails. It recovers when you type again.'],
      },
      calm: 'With reduced motion or light mode, the bear changes pose without moving, the 3D objects are photos and the other animations are off.',
    },
    umlTitle: 'Analysis and design diagrams', umlHint: 'Tap a diagram to open it full size. The diagrams are in Spanish.',
    uml: {
      '01-proceso': 'Development process', '02-cu-cliente': 'Customer use cases', '03-cu-personal': 'Staff use cases',
      '04-act-pedido': 'Activity: placing an order', '05-act-qr': 'Activity: payment verified by the shop', '06-secuencia': 'Order sequence',
      '07-estados-pedido': 'Order states', '08-estados-pago': 'Payment states', '09-clases': 'Class diagram',
      '10-er': 'Data model', '11-componentes': 'Components', '12-despliegue': 'Deployment', '13-ci': 'Continuous integration', '14-movil': 'Mobile app',
      '15-osito': 'Bear states', '16-estilos': 'Which style the site uses today',
    },
  },
  present: {
    title: 'ORIGEN presentation', subtitle: 'To present the project in a meeting or on a big screen.',
    prev: 'Previous', next: 'Next', fullscreen: 'Full screen', exit: 'Exit full screen', keys: 'Use ← → to move and F for full screen.', swipe: 'Swipe sideways to change slides.',
    shots: { portada: 'Home', carta: 'Menu', producto: 'Product', carrito: 'Cart', pago: 'Payment', pedido: 'Order tracking', panel: 'Manager panel', pedidos: 'Today’s orders' },
    slides: [
      { visual: 'cup', title: 'ORIGEN Chocolates & Coffee', text: 'Order online, pay by card or Interac and pick up without queuing.' },
      { visual: 'steps', title: 'How a customer orders', text: 'Four steps, from a phone, no account needed.', items: ['Choose from the menu', 'Confirm: the server calculates the total', 'Pay by card, Interac or cash', 'Follow the order live'] },
      { visual: 'style', title: 'Three styles, one website', text: 'The manager picks the design in the panel, or schedules it by date.', items: ['Elegant, for the whole year', 'Original, for winter and new flavours', '80s anime, for campaigns', 'It changes by itself on the chosen day and goes back afterwards'] },
      { visual: 'objects', title: 'Objects you can turn by hand', text: 'The elegant style has eight 3D objects made for ORIGEN. Drag the table to turn it.', items: ['Every menu category has its own', 'In Our place, the cup fills when the café is open', 'They take the colour of the brand palette'] },
      { visual: 'panel', title: 'The manager’s panel', text: 'Everything about the shop on one screen.', items: ['Sales for the period and their pace', 'Demand heat map', 'Inventory with recipes and alerts', 'PDF and Excel reports in the background', 'GST/HST taxes, customer chat and mailbox'] },
      { visual: 'arch', title: 'How it is built', text: 'One Render service with the site and the API, a PostgreSQL database on Neon and a queue for long jobs.' },
      { visual: 'numbers', title: 'Tested with data', text: 'Measured in December 2026 on a development computer, with test data.', figures: [[String(LOAD.people), 'people at once, no errors'], [`${LOAD.stock} of ${LOAD.stock}`, 'exact sales with limited stock'], [String(PAGES), 'pages checked on computer and phone'], [String(TESTS), 'automated tests']] },
      { visual: 'security', title: 'Secure by design', text: 'The important rules live on the server, not in the browser.', items: ['Prices and totals always calculated on the server', 'Protected passwords, two-step verification and revocable sessions', 'Per-customer limits against abuse', 'Audit log of every staff change'] },
      { visual: 'phone', title: 'In your pocket', text: 'Installs from the browser, no app store.', items: ['Spanish, English and French', 'Prices in Canadian dollars', 'The panel works on phones too'] },
      { visual: 'gallery', title: 'How it looks on a phone', text: 'Real screenshots of the site on a phone. Product photos are illustrative.', items: ['Menu with filters and search', 'Pay by card or Interac', 'Live order tracking', 'Panel and today’s orders'] },
      { visual: 'cost', title: 'What it costs', text: 'Today’s preview costs nothing. Opening to the public needs a paid plan.', figures: [['USD 13.30', 'per month on Render, plus the domain'], ['2.9% + CA$0.30', 'per card sale (Stripe)'], ['USD 0', 'today, on the free plans']] },
      { visual: 'next', title: 'Next steps', text: 'What is left before opening to the public.', items: ['Pay for the server and the database: the free ones go to sleep and have limits', 'Buy the domain', 'Real photos of the shop and the products', 'The company’s Stripe account: payments are simulated today', 'GST/HST number and accountant review', 'Open to the public'] },
    ],
  },
};

const fr: Content = {
  arch: {
    title: 'Architecture du système',
    subtitle: 'Comment ORIGEN est construit, où il est publié et le trajet de chaque commande. Faites glisser le modèle pour le tourner et touchez une pièce pour voir son rôle.',
    live: 'En direct', dbOk: 'Base de données connectée', dbDown: 'Base de données sans réponse', uptime: 'API active depuis {{min}} min', queue: 'Rapports dans un processus séparé',
    flowCta: 'Voir le trajet d’une commande', flowStop: 'Arrêter le trajet', dragHint: 'Glisser pour tourner · molette pour zoomer', pick: 'Pièces',
    whatLabel: 'Rôle', techLabel: 'Technologie', factLabel: 'Mesuré', planLabel: 'Prévu, pas encore fait',
    zone: 'Un seul service sur Render',
    nodes: [
      { id: 'client', label: 'Clients', sub: 'téléphone et ordinateur', what: 'Le site des clients et du personnel, installable comme une application et en trois langues.', tech: 'React 18, TypeScript et Vite. Application web installable (PWA).', fact: `La première visite de l’accueil fait ${CALLS.first} appels à l’API ; un retour immédiat en fait ${CALLS.back}.` },
      { id: 'web', label: 'Site', sub: 'sur Render, avec l’API', what: 'Livre les pages, les dessins et les photos de la carte, dans le style du jour.', tech: 'Fichiers compilés avec Vite. L’API les sert elle-même, sans autre service à payer.', fact: `La première visite de l’accueil télécharge environ ${WEIGHT.total} Ko, dont ${WEIGHT.code} de code.`, plan: 'Avec beaucoup plus de visites, le servir depuis Cloudflare Pages, plus près de chaque client.' },
      { id: 'api', label: 'API', sub: 'Node.js sur Render', what: 'Reçoit les commandes, calcule les totaux et applique les règles : prix, stock, taxes, paiements et limites par client.', tech: 'Node.js 22 et Express, micro-cache de 10 s, /api/v1 versionnée. Elle tourne aujourd’hui dans un seul processus.', fact: `${LOAD.people} personnes à la fois sans aucune erreur, sur un ordinateur de développement. L’offre gratuite n’a pas été testée avec cette charge.`, plan: 'Pour ouvrir au public, un serveur payant qui ne s’endort pas quand il n’y a pas de visites.' },
      { id: 'db', label: 'Base de données', sub: 'PostgreSQL sur Neon', what: 'Conserve commandes, paiements, stock et journal d’audit. Verrouille le stock à la vente pour ne jamais survendre.', tech: `PostgreSQL 18 avec ${TABLES} tables, migrations versionnées et scripts de sauvegarde vérifiés par SHA-256.`, fact: `${LOAD.buyers} achats simultanés pour un stock de ${LOAD.stock} : exactement ${LOAD.stock} acceptés.`, plan: 'Pour ouvrir au public, une offre payante. La gratuite n’expire pas, mais elle s’arrête si ses heures du mois sont épuisées.' },
      { id: 'worker', label: 'File de rapports', sub: 'processus séparé', what: 'Génère les grands PDF et tableurs sans ralentir le site. Une demande répétée réutilise la même tâche.', tech: 'File PostgreSQL avec reprises et nettoyage après 24 heures. Le processus démarre quand un rapport est demandé et s’arrête à la fin.', fact: `Pendant la génération d’un tableur annuel de ${BUSY.thousands} mille commandes, la carte répond en moins de ${BUSY.ms} ms.` },
      { id: 'storage', label: 'Fichiers', sub: 'dans la base pour l’instant', what: 'Les photos envoyées par le personnel et les justificatifs de paiement ; les justificatifs sont privés.', tech: 'Ils sont gardés dans PostgreSQL, car le disque de l’offre gratuite est effacé à chaque publication.', fact: 'Chaque fichier est vérifié selon son contenu réel avant d’être enregistré.', plan: 'Avec beaucoup de photos, les déplacer vers Cloudflare R2. La connexion est déjà programmée, mais testée seulement avec un simulateur.' },
    ],
    flow: [
      'Le client ouvre la carte : le site arrive depuis Render.',
      'Il confirme sa commande, qui part vers l’API, dans le même service.',
      'L’API verrouille le stock dans PostgreSQL et calcule le total.',
      'L’API répond avec le numéro de commande.',
      'Le client suit sa commande en direct et le caissier la voit dans « En ce moment ».',
    ],
    deploy: {
      title: 'Où le site est publié',
      now: {
        title: 'Aujourd’hui : aperçu', text: 'Il sert à montrer le projet. Les données sont des exemples et les paiements sont simulés.',
        items: [
          ['Serveur', 'Un service gratuit de Render en Virginie, avec le site, l’API et la file de rapports.'],
          ['Base de données', 'PostgreSQL 18 gratuite sur Neon, aussi en Virginie. Elle n’a pas de date d’expiration.'],
          ['Photos et justificatifs', 'Dans la base de données.'],
          ['Publication', 'À la main depuis Render, quand les tests de GitHub sont au vert.'],
          ['Limites', 'Sans visites, il s’endort, et le premier chargement peut prendre environ une minute. La base dispose de 400 heures d’utilisation par mois au maximum : une fois épuisées, le site s’arrête jusqu’au mois suivant, sans perte de données.'],
          ['Coût', '0 USD par mois.'],
        ],
      },
      plan: {
        title: 'Prévu : ouvrir au public', text: 'Rien n’est encore souscrit ni fait.',
        items: [
          ['Serveur', 'Render payant, toujours allumé : 7 USD par mois.'],
          ['Base de données', 'Render payant, avec restauration des 3 derniers jours : 6 USD par mois plus 0,30 USD par Go.'],
          ['Domaine', 'Le sien, avec HTTPS.'],
          ['Paiements', 'Compte Stripe de l’entreprise : 2,9 % + 0,30 $ CA par vente par carte.'],
          ['Si ça grandit', 'Le site sur Cloudflare Pages et les photos sur Cloudflare R2.'],
          ['Coût', '13,30 USD par mois plus le domaine, aux prix du 24 décembre 2026.'],
        ],
      },
    },
    stackTitle: 'Technologie',
    stack: [
      ['React + TypeScript', 'Interface rapide, typée, en trois langues.'],
      ['Node.js + Express', 'API versionnée avec validation stricte de chaque champ.'],
      ['PostgreSQL', 'Transactions et verrous qui empêchent la survente.'],
      ['Render et Neon', 'Render publie le site et l’API. Neon garde la base de données.'],
      ['Three.js', 'La tablette qui s’ouvre et se casse au défilement, et les objets en 3D que l’on tourne à la main.'],
      ['Blender', 'Il a servi à modeler les huit objets en 3D du style élégant.'],
      ['Dessins originaux', 'Les illustrations SVG du style des années 80, faites pour ORIGEN.'],
      ['GSAP ScrollTrigger', 'Déplace chaque plan des dessins à sa vitesse au défilement.'],
      ['Lenis', 'Défilement fluide à la souris. Le téléphone garde le sien.'],
      ['Mouvement réduit', 'Si la personne le demande, tout reste immobile et GSAP et Lenis ne sont pas téléchargés.'],
      ['Application installable', 'S’installe depuis le navigateur, sans magasin d’applications.'],
      ['File de tâches', 'Les longs rapports dans un processus séparé.'],
      ['Sécurité', 'Mots de passe protégés, vérification en deux étapes, limites par client et audit.'],
      ['Tests', `${TESTS} tests automatiques et un test de charge reproductible.`],
    ],
    design: {
      title: 'Design du site',
      text: 'Le site a trois styles complets, avec les mêmes produits, prix et commandes. Le gérant choisit celui qui est utilisé et peut prévoir les dates où il change tout seul.', choose: 'Ouvrir le catalogue des styles',
      elegante: {
        title: 'Élégant, le style habituel',
        text: 'La couverture est l’emballage d’une tablette de chocolat. Le reste : lettres fines, grandes photos et espace.',
        pages: {
          inicio: ['Accueil', 'La tablette en 3D s’ouvre et se casse au défilement. Plus bas, chaque catégorie a son objet sur une table qui tourne.'],
          carta: ['Carte et produits', 'De grandes photos. Quand la catégorie change, la table tourne jusqu’à son objet.'],
          promos: ['Promotions', 'Une boîte de chocolats qui s’ouvre. Chaque réduction est une étiquette avec papier et fil doré.'],
          local: ['Notre lieu', 'Les photos et les horaires. Si c’est ouvert, la tasse se retourne et se remplit.'],
        },
      },
      original: {
        title: 'Original, pour l’hiver et les nouvelles saveurs',
        text: 'Le premier design du site : du chocolat partout, de grandes lettres, des vidéos et des photos plein écran.',
        pages: {
          inicio: ['Accueil', 'La tablette en 3D tourne sur le nom de sa saveur. Au défilement, elle s’ouvre, se casse et change de côté.'],
          carta: ['Carte et produits', 'Une vidéo de café en haut et les produits en fiches.'],
          promos: ['Promotions', 'Les offres en cours sur une vidéo du bar.'],
          local: ['Notre lieu', 'La vidéo et les photos du lieu.'],
        },
      },
      ochenta: {
        title: 'Anime des années 80, pour les campagnes',
        text: 'Des dessins faits pour ORIGEN : contour à l’encre, ombres plates et lignes de vitesse. L’accueil utilise la palette complète ; les autres pages, du papier crème et une seule couleur.',
        pages: {
          inicio: ['Accueil', 'Palette complète. Les plans de la ville bougent à des vitesses différentes au défilement.'],
          carta: ['Carte et produits', 'Orange. Chaque catégorie est une étagère avec son dessin, et les photos gardent leurs couleurs.'],
          promos: ['Promotions', 'Rose. Chaque réduction est un billet avec sa date et les jours restants.'],
          local: ['Notre lieu', 'Turquoise. Les photos du lieu sont en cases de bande dessinée.'],
        },
      },
      rest: 'Notre histoire et Nous rendre visite sont identiques dans les trois styles. La couleur du papier, du panier, du paiement, des comptes et de ce panneau vient de la palette choisie dans la Configuration.', restCta: 'Choisir la palette',
      objectsTitle: 'Les objets en 3D', objectsText: 'Huit pièces faites pour ORIGEN. Tournez la table avec la souris ou le doigt, ou touchez un nom.',
      objects: {
        taza: ['Tasse de café', 'Dans Cafés et dans Notre lieu. Le café se balance quand la table tourne.'],
        tableta: ['Tablettes', 'Les cinq tablettes s’ouvrent en accordéon et se remettent en place.'],
        chocolatera: ['Chocolatière', 'Dans Chocolat et cacao. Le moussoir tourne et fait mousser le chocolat.'],
        vaso: ['Verre glacé', 'Dans Boissons froides. Les glaçons s’entrechoquent et le café s’incline.'],
        croissant: ['Croissant', 'Dans Pâtisserie. Il tombe dans l’assiette et le sucre le recouvre.'],
        huevo: ['Œuf à la coque', 'Dans Petits déjeuners. Le chapeau se lève et reste sur la planche.'],
        bombonera: ['Boîte de chocolats', 'Dans Promotions. Elle s’ouvre à votre arrivée sur la page.'],
        mazorca: ['Cabosse de cacao', 'À l’accueil, où elle s’ouvre au défilement. Elle représente aussi une nouvelle catégorie tant qu’elle n’a pas de photo.'],
      },
      objectsNote: 'La porcelaine et le papier prennent la couleur de la palette choisie. Si vous ajoutez une photo à une catégorie, votre photo remplace l’objet.',
      bearTitle: 'L’ourson de la connexion', bearText: 'Il est dans les trois styles, chacun avec sa figure : gravé en or sur l’emballage, moulé en chocolat ou dessiné comme un anime. Il réagit à ce qui se passe dans le formulaire. Choisissez un style et un état pour le voir.',
      bear: {
        mirar: ['Il regarde', 'Ses yeux suivent ce qui est écrit dans le courriel.'],
        taparse: ['Il se cache les yeux', 'Pendant la saisie du mot de passe ou du code en deux étapes.'],
        celebrar: ['Il fait la fête', 'Quand les données sont correctes, juste avant d’entrer.'],
        triste: ['Il est triste', 'Si le mot de passe est faux ou si quelque chose échoue. Il se remet dès qu’on écrit de nouveau.'],
      },
      calm: 'Avec le mouvement réduit ou le mode léger, l’ourson change de pose sans bouger, les objets en 3D sont des photos et les autres animations sont désactivées.',
    },
    umlTitle: 'Diagrammes d’analyse et de conception', umlHint: 'Touchez un diagramme pour l’agrandir. Les diagrammes sont en espagnol.',
    uml: {
      '01-proceso': 'Processus de développement', '02-cu-cliente': 'Cas d’utilisation client', '03-cu-personal': 'Cas d’utilisation du personnel',
      '04-act-pedido': 'Activité : passer commande', '05-act-qr': 'Activité : paiement vérifié par la boutique', '06-secuencia': 'Séquence de commande',
      '07-estados-pedido': 'États de la commande', '08-estados-pago': 'États du paiement', '09-clases': 'Diagramme de classes',
      '10-er': 'Modèle de données', '11-componentes': 'Composants', '12-despliegue': 'Déploiement', '13-ci': 'Intégration continue', '14-movil': 'Application mobile',
      '15-osito': 'États de l’ourson', '16-estilos': 'Quel style le site utilise aujourd’hui',
    },
  },
  present: {
    title: 'Présentation d’ORIGEN', subtitle: 'Pour présenter le projet en réunion ou sur grand écran.',
    prev: 'Précédent', next: 'Suivant', fullscreen: 'Plein écran', exit: 'Quitter le plein écran', keys: 'Utilisez ← → pour avancer et F pour le plein écran.', swipe: 'Glissez sur les côtés pour changer de diapositive.',
    shots: { portada: 'Accueil', carta: 'Carte', producto: 'Produit', carrito: 'Panier', pago: 'Paiement', pedido: 'Suivi', panel: 'Panneau du gérant', pedidos: 'Commandes du jour' },
    slides: [
      { visual: 'cup', title: 'ORIGEN Chocolats & Cafés', text: 'Commandez en ligne, payez par carte ou Interac et récupérez sans faire la queue.' },
      { visual: 'steps', title: 'Comment un client commande', text: 'Quatre étapes, depuis un téléphone, sans compte.', items: ['Choisir sur la carte', 'Confirmer : le serveur calcule le total', 'Payer par carte, Interac ou en espèces', 'Suivre la commande en direct'] },
      { visual: 'style', title: 'Trois styles, un seul site', text: 'Le gérant choisit le design dans le panneau, ou le programme par dates.', items: ['Élégant, toute l’année', 'Original, pour l’hiver et les nouvelles saveurs', 'Anime des années 80, pour les campagnes', 'Il change tout seul le jour choisi, puis revient au style habituel'] },
      { visual: 'objects', title: 'Des objets que l’on tourne à la main', text: 'Le style élégant a huit objets en 3D faits pour ORIGEN. Faites glisser la table pour la tourner.', items: ['Chaque catégorie de la carte a le sien', 'Dans Notre lieu, la tasse se remplit quand c’est ouvert', 'Ils prennent la couleur de la palette de la marque'] },
      { visual: 'panel', title: 'Le panneau du gérant', text: 'Tout le commerce sur un seul écran.', items: ['Ventes de la période et leur rythme', 'Carte de chaleur de la demande', 'Stock avec recettes et alertes', 'Rapports PDF et Excel en arrière-plan', 'Taxes TPS/TVH, clavardage et boîte à idées'] },
      { visual: 'arch', title: 'Comment c’est construit', text: 'Un service sur Render avec le site et l’API, une base PostgreSQL sur Neon et une file pour les longues tâches.' },
      { visual: 'numbers', title: 'Testé avec des données', text: 'Mesuré en décembre 2026 sur un ordinateur de développement, avec des données de test.', figures: [[String(LOAD.people), 'personnes à la fois, sans erreur'], [`${LOAD.stock} sur ${LOAD.stock}`, 'ventes exactes avec stock limité'], [String(PAGES), 'pages vérifiées sur ordinateur et téléphone'], [String(TESTS), 'tests automatiques']] },
      { visual: 'security', title: 'Sûr dès la conception', text: 'Les règles importantes vivent sur le serveur, pas dans le navigateur.', items: ['Prix et totaux toujours calculés sur le serveur', 'Mots de passe protégés, vérification en deux étapes et sessions révocables', 'Limites par client contre les abus', 'Audit de chaque modification du personnel'] },
      { visual: 'phone', title: 'Dans la poche', text: 'S’installe depuis le navigateur, sans magasin d’applications.', items: ['Espagnol, anglais et français', 'Prix en dollars canadiens', 'Le panneau fonctionne aussi sur téléphone'] },
      { visual: 'gallery', title: 'Sur un téléphone', text: 'Captures réelles du site sur un téléphone. Les photos des produits sont illustratives.', items: ['Carte avec filtres et recherche', 'Paiement par carte ou Interac', 'Suivi de la commande en direct', 'Panneau et commandes du jour'] },
      { visual: 'cost', title: 'Ce que ça coûte', text: 'L’aperçu d’aujourd’hui ne coûte rien. Pour ouvrir au public, il faut une offre payante.', figures: [['13,30 USD', 'par mois sur Render, plus le domaine'], ['2,9 % + 0,30 $ CA', 'par vente par carte (Stripe)'], ['0 USD', 'aujourd’hui, avec les offres gratuites']] },
      { visual: 'next', title: 'Prochaines étapes', text: 'Ce qui reste avant l’ouverture au public.', items: ['Payer le serveur et la base de données : les gratuits s’endorment et ont des limites', 'Acheter le domaine', 'De vraies photos du café et des produits', 'Compte Stripe de l’entreprise : les paiements sont simulés aujourd’hui', 'Numéro de TPS/TVH et vérification du comptable', 'Ouvrir au public'] },
    ],
  },
};

const ALL: Record<Lang, Content> = { es, en, fr };
export const showcase = (lang: string): Content => ALL[(lang?.slice(0, 2) as Lang)] ?? es;
