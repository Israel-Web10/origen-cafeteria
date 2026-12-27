# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y
[versionado semántico](https://semver.org/lang/es/): **MAYOR** rompe compatibilidad
(p. ej. una API `/api/v2`), **MENOR** añade funciones compatibles, **PARCHE** corrige errores.

La API pública está versionada en la URL (`/api/v1`). `/api` es un alias de la versión
vigente para no romper clientes antiguos. Un cambio incompatible se publicará como `/api/v2`
manteniendo `/api/v1` durante la transición y se anunciará aquí.

## [3.0.0, actualización] — 2026-12-27

El número de versión no cambia.

### Añadido
- **Estilo elegante**, que pasa a ser el de siempre. La portada es la envoltura de una tableta: papel de color, hilo dorado
  y el chocolate en 3D, que se abre y se parte al bajar; se puede cambiar de sabor. Carta, ficha de producto, promociones,
  *Nuestro local* e inicio de sesión tienen diseño propio, con letra fina, fotos grandes y espacio.
- **Ocho objetos en 3D en el estilo elegante**, modelados con Blender para ORIGEN: taza, tabletas, chocolatera, vaso frío,
  croissant, huevo, caja de bombones y mazorca de cacao. Cada categoría tiene el suyo en una mesa que gira al pasar por la
  lista o con la mano. En *Nuestro local* la taza se llena si está abierto. Toman el color de la paleta, y una foto subida
  por el gerente manda sobre el objeto. Los guiones que los hacen están en `frontend/scripts/blender/`.
- *Categorías → Editar*: botón **Quitar foto**. En la API, `image_url: null` quita la foto de una categoría.
- **Estilo original**: vuelve el primer diseño de la web, el de la tableta en 3D que se abre y se parte al bajar, para el
  invierno, los sabores nuevos y las fechas del chocolate. Con esto son tres estilos.
- **El osito del inicio de sesión, en los tres estilos**, con la figura de cada uno: un oso grabado en oro en el elegante, de
  chocolate moldeado en el original y el barista en el de los 80. Hacen lo mismo: miran el correo, se tapan los ojos con la
  contraseña, celebran al entrar y se ponen tristes si algo falla.
- **Panel → Estilos**: catálogo con los diseños de la web, en computadora y en celular. Desde ahí el gerente pone un estilo
  en el momento, lo prueba antes sin que lo vean los clientes o lo **programa por fechas**: una vez, cada mes o cada año.
  Incluye ideas listas (fin de mes, San Valentín, Halloween, Navidad…) y un calendario de lo que toca cada día.
- `GET /settings/theme` para el panel y `theme` en la configuración pública. El servidor escribe el estilo de hoy en la
  página, así que no se ve un momento el otro diseño.
- Diagrama de cómo se elige el estilo del día y once pruebas nuevas del servidor (87 en total).

### Cambiado
- El **anime de los 80** queda completo, como estilo para campañas y fechas especiales. No cambió nada en su diseño.
- Cada paleta tiene su papel en el estilo elegante: verde botella, burdeos, café tostado y azul petróleo. *Configuración →
  Identidad visual* enseña cómo queda.
- El carrito, el pago, el seguimiento, las cuentas, la ayuda y las páginas legales toman los colores y la letra del estilo
  en uso. *Nuestra historia* y *Visítanos* no cambian.
- Arquitectura, Presentación, sus capturas, las cifras y los documentos, al día con los tres estilos. En las dos se pueden
  girar los objetos en 3D.
- Las seis páginas principales comparten sus datos y su comportamiento (`hooks/`); cada estilo vive en su carpeta
  (`themes/`) y el navegador descarga solo el que toca.

### Corregido
- *Usuarios y roles*: los filtros se salían de la pantalla en el celular.

## [3.0.0, actualización] — 2026-12-26

El número de versión no cambia.

### Añadido
- `backend/scripts/copy-database.js`: mueve los datos a otra base PostgreSQL vacía y comprueba la copia antes de guardarla.
- `JOBS_WORKER=on-demand`: el proceso de los reportes se enciende cuando alguien pide uno y se apaga al terminar.

### Cambiado
- **La base de la vista previa pasa a Neon**, gratis y sin fecha de vencimiento; la gratuita de Render vencía el 30 de
  diciembre. En Render se pone su dirección en `NEON_DATABASE_URL` y el primer arranque copia todo lo guardado. Si algo
  falla no queda nada a medias, y Render deja en línea la versión anterior.
- Panel, diagrama de despliegue y documentos al día con la base nueva.

## [3.0.0, actualización] — 2026-12-24

Publicada en Render sobre la 3.0.0. El número de versión no cambia.

### Añadido
- **Estilo de anime de los 80.** Ilustraciones propias en cel shading, líneas de velocidad, grano de cinta y scanlines,
  título con glitch RGB y capas que se mueven con GSAP ScrollTrigger y Lenis.
  - **Inicio**, con la paleta completa: portada por capas, barra de café, viaje del grano, calle y fachada. Las animaciones
    que ya tenía siguen, con el estilo nuevo.
  - **Carta, ficha de producto, Promociones y Nuestro local**, en versión calmada: tinta sobre papel crema y un solo color
    por página (naranja, rosa y turquesa). Las fotos de los productos conservan sus colores y el glitch va solo en el
    título. Cada categoría es una repisa con su dibujo, cada promoción un boleto con su fecha y los días que quedan, y las
    fotos del local van en viñetas.
  - *Nuestra historia*, *Visítanos*, el carrito, el pago, el seguimiento, las cuentas, la ayuda y las páginas legales no
    cambian.
- **Osito barista en el inicio de sesión**, dibujado en SVG, con cuatro estados: sigue con la mirada el correo mientras se
  escribe, se tapa los ojos con la contraseña y con el código de dos pasos, celebra al entrar y se pone triste si algo
  falla. La forma de iniciar sesión y su seguridad son las mismas.
- **Arquitectura**: sección «Dónde está publicada», que separa lo que hay hoy en Render de lo que es un plan; sección de
  diseño con las cuatro portadas y el osito para probar sus estados; y el diagrama de estados del osito.
- **Presentación**: diapositiva del estilo de los 80 (ahora son 11).
- Con movimiento reducido o modo ligero no hay parallax, glitch ni movimientos del osito, y GSAP y Lenis no se descargan.

### Cambiado
- Las páginas con el estilo de los 80 usan siempre sus colores. La paleta que se elige en el panel se ve en las demás y en
  el propio panel, y *Configuración → Identidad visual* ahora lo explica, dice dónde sale cada imagen y muestra las dos cosas.
- Panel, diagramas y documentos al día con la versión 3: Canadá, Interac, Stripe, avisos en el celular y lo publicado en
  Render. Las cifras son las medidas el 24 de diciembre y se escriben en un solo lugar (`admin/showcaseContent.ts`).
- Capturas de la presentación rehechas con el diseño actual.
- Las animaciones de cada portada se pausan mientras no está en pantalla, para que el desplazamiento sea más fluido.
- **Vista previa en Render** (`render.yaml`) con las fotos guardadas en la base y el simulador de tarjeta. En Render se admite `STORAGE_DRIVER=db`.

### Corregido
- **Toques perdidos en «Agregar».** En las tarjetas de producto, muchos toques del celular (26 de 66 en la prueba) y algunos
  clics no llegaban al botón: la inclinación en 3D de la tarjeta lo dejaba a la misma profundidad que el fondo.
- Al abrir una categoría se veía un momento el título de la carta general.
- *Identidad visual*: las muestras de las cuatro paletas y la vista previa enseñaban siempre los colores de la paleta en uso.
- Los interruptores con texto largo se aplastaban en el celular.
- `npm run test:load`: la prueba de carga no conocía los impuestos de la versión 3 y fallaba al crear el historial y al
  comprobar los totales.

### Eliminado
- Videos de fondo de los encabezados de la carta, las promociones y Nuestro local: los reemplazan los dibujos.

## [3.0.0] — 2026-12-23

La tienda pasa a operar en **Canadá**, en dólares canadienses. Guía de impuestos, reglas y filial: `docs/CANADA.md`.

### Añadido
- **Impuestos de venta** (GST/HST/QST/PST) según la provincia de entrega, calculados en el servidor y guardados en cada
  pedido. Página **Impuestos** en el panel y reporte para el contador. No se activan sin número de GST/HST.
- **Factura en PDF** en tres idiomas, con impuesto desglosado, número fiscal y estado del pago.
- **Tarjeta con Stripe Checkout** (`CARD_PROVIDER=stripe`), **Interac e-Transfer** y datáfono. El QR queda solo para
  pedidos antiguos.
- **Chat de ayuda**: responde con los datos reales de la tienda y pasa la conversación a una persona. **Buzón** de
  sugerencias, quejas y felicitaciones. Los dos llegan al panel.
- **Panel nuevo**: menú por grupos con pendientes, campana con sonido y avisos en el celular, buscador (Ctrl+K),
  tablero de pedidos que se arrastran y respuestas rápidas.
- **Mapa propio** con MapLibre y OpenFreeMap (sin clave), en los colores de la marca, y nueve zonas de Toronto.
- **Portada e inicio de sesión con chocolate en 3D**, producto que vuela al carrito y efectos en las tarjetas.
- **Verificación en dos pasos** con app de códigos y códigos de respaldo.
- **Publicación en Vercel** (`vercel.json`, `api/index.js`, `scripts/vercel-build.mjs`) y tarea diaria con clave.

### Cambiado
- Precios, reportes y reembolsos en CAD. `npm run canada` convierte una base existente y se niega si tiene pedidos reales.
- Tipografías servidas desde la propia web, sin pedirlas a Google.
- i18next 26, react-i18next 17, axios 1.23, React Router 7.18.8; `unzipper` fijado a una versión corregida.

### Corregido
- Una tipografía incrustada en el CSS quedaba bloqueada por la política de seguridad en la web publicada.

Lo que sigue ya estaba hecho después de la 2.7.0 y sale por primera vez en esta versión.

### Añadido
- `robots.txt` y `sitemap.xml` generados al compilar con `VITE_SITE_URL`: Google ve las páginas públicas y no el
  panel, el carrito, los pedidos ni las cuentas. Pasos para aparecer en Google en `docs/DESPLIEGUE.md` §10.
- La vista previa pública (`DEMO_MODE`) pide a Google que no la indexe (`robots.txt` con `Disallow: /` y
  `X-Robots-Tag: noindex, nofollow`): sus datos son de ejemplo.
- **Pausar pedidos en línea** desde el panel (botón en el dashboard y en Configuración → Pedidos y entrega), con
  mensaje propio en es/en/fr, y opción de aceptar pedidos **solo dentro del horario de atención**. La web avisa
  arriba de todas las páginas y desactiva el pago; el servidor rechaza los pedidos con 409 `orders_paused` /
  `orders_closed`. La carta sigue visible.

- **Versión para celular de la Presentación:** diapositiva vertical (texto arriba, imagen abajo), se cambia
  deslizando el dedo, barra de progreso y botones grandes. Diapositiva nueva **"Así se ve en el celular"** y un
  teléfono que recorre las pantallas reales (portada, carta, producto, carrito, pago, seguimiento y panel): 8
  capturas en `frontend/public/presentacion/` (273 KB en total). Cifras de la presentación al día (56 pruebas).
- `npm run check:mobile` (`scripts/mobile-check.mjs`): revisión automática de 32 páginas en tamaño celular.

- **Portada de «Nuestra historia» como en la web de referencia:** queda fija y la leche cae en la taza al desplazar
  (secuencia de `media/video/carta.mp4`); el título y la presentación se retiran línea por línea y aparece el índice.
  Las listas de la historia se ven como **pasos unidos por una línea dorada que se dibuja** al bajar. El efecto vive en
  `components/ScrollSequence.tsx` (lo usan la portada y la historia).
- **«El ritual de cada taza»** en la portada: la sección queda fija y el latte art se forma cuadro a cuadro al
  desplazar (secuencia de 64 cuadros en computadora y 48 en celular, 0,8 y 0,5 MB, en un canvas), el título se
  enciende línea por línea y aparecen el texto y los botones. Se descarga solo al acercarse; con modo ligero, ahorro
  de datos o 2G/3G se ve una imagen fija. `scripts/video-frames.mjs` genera los cuadros desde cualquier video.
- **«Nuestra historia» nueva**, contada como un recorrido: pantalla de entrada con el logo, portada con video, índice
  de capítulos que sigue la lectura (barra de progreso en el celular), títulos que suben palabra por palabra, fotos
  que se descubren y se mueven a distinta velocidad, tarjetas que entran desde los costados, una frase que se ilumina
  al desplazar, fondos que alternan y un cierre con video. Desplazamiento suave con inercia (Lenis, MIT) con ratón.
  Se arma desde *Contenido → Nuestra historia*; el texto nuevo (5 capítulos, es/en/fr) reemplaza al anterior solo si
  nunca se editó. El editor de contenido acepta fotos: `![texto](/media/... "pie")`.
- **Animaciones en el celular como en la computadora:** la taza 3D del login aparece también en el teléfono; la
  fachada y la portada se mueven con el giroscopio (Android), con el dedo o con un vaivén suave; las tarjetas 3D se
  inclinan y brillan al desplazar; los videos de fondo se ven en el celular salvo con ahorro de datos o 2G/3G.

### Cambiado
- El «modo ligero» automático solo se activa en teléfonos de 1 GB de memoria o menos (antes, muchos Android de 3 GB
  informaban 2 GB y se apagaban todas las animaciones).
- Celular: la barra de filtros de la carta ocupa 3 filas en vez de 4 y es opaca; los filtros del panel van en dos
  columnas; la portada tiene un degradado detrás del título para leerlo sobre la fachada; enlaces del pie, "Quitar",
  "Vaciar carrito" y otros botones con al menos 24 px de alto.
- La cámara del modelo 3D de Arquitectura se aleja sola en pantallas angostas para que entren todas las piezas.

### Corregido
- Taza 3D y Arquitectura 3D en celulares de alta densidad: el lienzo se dibujaba hasta 1,75 veces más ancho que su
  espacio (la taza aparecía corrida y recortada).
- Arquitectura 3D: error de JavaScript en el primer cuadro (marca de tiempo anterior a la anterior → punto fuera
  de la curva); lo mismo se previno en la taza 3D.
- Panel en el celular: el detalle de un pedido y la página Imágenes se salían de la pantalla.
- El contenido y las barras fijas de la web ya no quedan tapados cuando el encabezado muestra avisos (altura
  medida en `--header-h`).
- Las tablas para lectores de pantalla del dashboard desbordaban la página en el celular (desplazamiento
  horizontal).

## [2.7.0] — 2026-11-30

### Añadido
- **Cola de trabajos para reportes** (migración `004`): los PDF y Excel se generan en un proceso aparte que
  arranca solo con la API (cola en PostgreSQL con `FOR UPDATE SKIP LOCKED` y `LISTEN/NOTIFY`). Un Excel anual
  bloqueaba la API 1,1–1,6 s; ahora responde en milisegundos mientras tanto. Dos pedidos iguales comparten el
  mismo trabajo, los colgados vuelven a la cola y los archivos se borran a las 24 h. Rutas `/reports/jobs`.
- **Vista previa pública gratuita** en un subdominio de Render: `render.yaml`, `npm run preview`
  (`scripts/preview-start.js`), la API sirve también la web (`SERVE_FRONTEND`) y un aviso en la web de que
  los datos son de ejemplo. Ver `docs/DESPLIEGUE.md` §9.
- **Modo demostración** (`DEMO_MODE`): "Entrar como gerente (demostración)" en el login, sesión de 2 h de solo
  lectura comprobada en el servidor. Exige además la marca `demo_instance` en la base.
- **Login nuevo**: dos paneles con taza de café 3D (three.js, solo en pantallas anchas y sin movimiento
  reducido), estado abierto/cerrado del local, mostrar contraseña, aviso de Bloq Mayús y recordar correo.
- **Dashboard profesional**: franja de ventas con meta y comparación, actividad en vivo (pedidos y pagos por
  revisar), indicadores con mini-gráficos, mapa de calor día × hora y mezcla de métodos de pago.
- Nuevas secciones del panel: **Presentación** (9 diapositivas, pantalla completa y teclado) y **Arquitectura**
  (modelo 3D interactivo, recorrido animado de un pedido, estado en vivo y diagramas UML).
- `database/grants-after-restore.sql`: `restore.sh` y `restore.ps1` reponen los permisos de `origen_app` y
  `origen_backup` tras restaurar.
- Índices del panel (migración `005`) y respuestas 503 `service_unavailable` / 409 `concurrent_update`.

### Cambiado
- **Sin llamadas duplicadas**: el navegador comparte las lecturas idénticas en curso y recuerda 20 s las
  públicas (la portada pasó de 12 a 6 llamadas). El panel recuerda 5 min los cálculos lentos.
- La micro-caché solo se vacía con cambios de datos públicos y solo el personal la salta.
- Descarga directa de reportes limitada a 2000 filas (413 `report_too_large`: usar la cola).
- La CSP de `_headers` se completa sola al compilar con `VITE_API_URL` y `VITE_MEDIA_URL`.
- Arranque de producción más estricto: `CLIENT_URL` https sin localhost, `TRUST_PROXY` ≥ 1, SSL obligatorio
  con una base remota, S3 obligatorio en Render y formato de `JWT_EXPIRES_IN` validado.
- Node.js 22 como mínimo (backend, raíz y Docker).
- Respaldos: la suma SHA-256 usa el formato de `sha256sum` (válida entre Linux y Windows) y el cron documentado
  incluye `PGHOST` y log.
- `docs/DESPLIEGUE.md`: pasos del VPS corregidos (clonado, roles sin tocar el repositorio, certificado en dos
  pasos, redirección del dominio sin `www`); variables nuevas en `.env.example` y `.env.production.example`.

### Corregido
- Bloqueo de cuenta atómico y sin revelar si la cuenta está bloqueada; el cliente ya no puede cancelar un
  pedido con pago en verificación o verificado.
- Interbloqueos entre pagos y pedidos (orden de bloqueo único) y conexiones rotas devueltas al pool.
- Filtros de fechas en la zona horaria del negocio (el "hasta" ahora incluye el día completo) y fechas
  inexistentes rechazadas.
- Carreras en el panel (respuestas viejas que pisaban a las nuevas en pedidos, contenido, clientes, ajustes)
  y sondeos solo con la pestaña visible.
- Foco de los modales, errores del checkout ligados a su campo y recarga única si falta un archivo tras un
  despliegue.
- three.js ya no se descarga con el panel (solo al abrir las vistas 3D) y el vapor de la taza ya no deja una
  mancha blanca sobre el café.

### Eliminado
- `frontend/vercel.json` (Vercel Hobby no permite uso comercial; ver `docs/DESPLIEGUE.md`).

### PWA (incluido en esta versión)
- **App instalable (PWA)** para administrar desde el celular: `manifest.webmanifest` ("ORIGEN", abre en
  `/admin` a pantalla completa, colores de la marca, íconos 192/512 normales y *maskable* generados desde el
  logotipo con `node frontend/scripts/generate-icons.mjs`), `theme-color` e ícono para iPhone.
- Botón **Instalar app** en el panel cuando el navegador lo permite (Chrome, Edge, Android); en iPhone/iPad
  muestra los pasos de Safari (Compartir → Agregar a inicio). En español, inglés y francés.
- Service worker mínimo (`frontend/public/sw.js`), solo en producción: guarda el shell estático
  (`index.html`, `/assets`, imágenes de `/media`) con navegación *network-first*. **Nunca** intercepta
  `/api` ni `/uploads`: pedidos, pagos y stock siempre llegan del servidor. Sin conexión abre la última
  versión guardada y la API falla de forma visible (no muestra datos viejos).

### Cambiado
- Cabeceras en `_headers` y Nginx: `sw.js` y el manifest con `Cache-Control: no-cache`
  (cada despliegue llega enseguida a la app instalada) y CSP con `worker-src 'self'; manifest-src 'self'`.
  En Nginx, actualiza también el snippet: `sudo cp deploy/nginx/security-headers.conf /etc/nginx/snippets/origen-security-headers.conf`.

## [2.6.0] — 2026-11-15

### Añadido
- **Dólar canadiense (CAD)** como moneda de referencia, junto a USD y EUR (migración `003`). Llega
  deshabilitado: el gerente lo activa en Panel → Monedas y carga la tasa del día con su fuente (el BCB
  publica la cotización del CAD a diario). Se sigue cobrando en bolivianos.

### Cambiado
- `docs/DESPLIEGUE.md` reescrito con precios verificados el 15-11-2026: opción recomendada Cloudflare Pages +
  Render (≈ USD 13,30 al mes), alternativas, dominio, lo que no conviene, pasos de Render y lista de entrega.
- Documentación depurada: se eliminaron `DESPLIEGUE-VERCEL.md` (Vercel ya no se recomienda; sus pasos útiles
  pasaron a `DESPLIEGUE.md`), `INSTALACION.md` (la reemplaza `GUIA-VSCODE.md`) y las investigaciones de
  hosting y dominio de octubre (precios desactualizados).

## [2.5.0] — 2026-11-15

### Añadido
- `npm run test:load` (backend): prueba de carga y concurrencia repetible, sin dependencias nuevas. Crea su
  propia base (`origen_load`, ~46.000 pedidos de historial) y su propia API. Fases: venta simultánea del
  mismo producto, 1000 usuarios navegando y pidiendo con el panel en uso, clientes en el Wi-Fi del local,
  saturación e integridad de la base. Resultados en `docs/PRUEBAS.md`.

### Corregido
- **Clientes del mismo Wi-Fi bloqueados.** Todos los celulares del local comparten una IP pública y los
  límites eran solo por IP: con 25 clientes pidiendo desde las mesas se bloqueaban casi la mitad de las
  peticiones y 22 de 28 pedidos. Ahora los pedidos se limitan por cliente (IP + teléfono), el seguimiento y
  el inicio de sesión cuentan aparte los intentos fallidos, y el presupuesto por IP alcanza para un local
  lleno (`RATE_LIMIT_GENERAL_PER_MIN` 1200, `RATE_LIMIT_ORDERS_PER_IP` 60). Nginx: 150 conexiones por IP.
- **Cancelar un pedido se volvía más lento con el historial.** Faltaba un índice para buscar los movimientos
  de inventario de un pedido (migración `002`).
- **Base de datos caída:** la API respondía "500 error interno"; ahora responde 503 con `Retry-After` y la web
  muestra "Estamos teniendo un problema momentáneo". La API se recupera sola al volver la base.
- Cola de conexiones pendientes ampliada (`backlog` 4096): con 1000 conexiones llegando en el mismo instante
  algunas eran rechazadas.

### Si actualizas una instalación existente
- `npm run migrate` aplica el índice nuevo.
- Revisa `backend/.env`: si tiene `RATE_LIMIT_GENERAL_PER_MIN=300` (valor de la plantilla anterior), cámbialo
  a 1200 y añade `RATE_LIMIT_ORDERS_PER_IP=60`.

## [2.4.0] — 2026-11-15

### Cambiado
- Marca **ORIGEN Chocolates y Cafés**: eslogan bajo el logo en todas las páginas, título y descripción
  para buscadores y redes, textos de portada e interior ("Chocolate de verdad. Café de origen.") en es/en/fr.
- La app instalada abre la tienda; si quien la abre es del personal, pasa directo al panel.

### Corregido
- Panel: en un periodo en curso la gráfica incluía los días que aún no llegaron (caía a cero) y
  esos días aparecían como "ventas atípicamente bajas".
- Panel vacío en un mes nuevo: ahora muestra un aviso con "Ver el periodo anterior". En desarrollo,
  `npm run demo:refresh` pone al día los pedidos de demostración.
- "Instalar app" abierto por http:// (p. ej. el celular con la IP de la PC) explica que se necesita HTTPS.
- Avisos de la consola: framer-motion ("ref not hydrated", "non-static position") y campos de
  formulario sin `name` (27 campos; además mejora el autocompletado).
- VS Code: `baseUrl` en desuso en TypeScript 6, tipos de Node para `vite.config.ts` y el `$schema`
  de `vercel.json` que el editor marcaba como "no de confianza".

## [2.3.1] — 2026-10-29

### Seguridad
- Detectado por la nueva integración continua: tres avisos de severidad alta publicados después de la
  revisión del 20-10. `body-parser` 1.20.9 y `multer` 2.5.0 (denegación de servicio) y `zod` 4.6.7
  (consumo de memoria con listas enormes; no había corrección en la rama 3). Migración a zod 4 sin cambios
  de comportamiento: 41/41 pruebas y mensajes de validación propios intactos. `npm audit`: 0 vulnerabilidades.

## [2.3.0] — 2026-10-29

### Añadido
- Instalación en un comando desde la raíz: `npm run setup` (asistente que crea `backend/.env`, genera
  `JWT_SECRET`, prueba PostgreSQL, crea la base y carga datos), `npm run dev` (API y web juntas) y
  `npm run doctor` (diagnóstico sin cambios). Tareas de VS Code en `.vscode/tasks.json`.
- Integración continua en GitHub Actions: pruebas con PostgreSQL real, lint, build y escaneo de secretos.
- `npm run smoke -- <url>`: prueba de humo de una web publicada (API, carta, páginas, cabeceras, carga).
- Inicio: relato "Del cafetal a la taza" guiado por el scroll y sección "Tu pedido en tres pasos" con
  iconos animados; visor de fotos a pantalla completa en las galerías; barra de progreso de lectura y de
  posición en los carruseles.

### Corregido
- `npm run setup` fallaba con `JWT_SECRET` vacío o con un usuario de PostgreSQL inexistente: ahora el
  asistente lo detecta y lo resuelve.

## [2.2.0] — 2026-10-24

### Añadido
- 9 productos de demostración más con foto (americano, latte, macchiato, cold brew, smoothie, cheesecake,
  galletas, empanadas, tostada con palta) y una segunda foto en la ficha de 4 productos.
- *Nuestra historia* con fotos del cafetal al tostado; encabezado de *Promociones* con imagen propia.
- Videos de fondo en los encabezados de carta, historia, promociones y la cafetería (Mixkit, licencia
  libre). Solo en pantallas medianas o grandes y sin "ahorro de datos" ni movimiento reducido.
- `frontend/vercel.json` (reescritura de `/api` al backend, rutas de la SPA y cabeceras de seguridad) y
  guía `docs/DESPLIEGUE-VERCEL.md` (integrada en `docs/DESPLIEGUE.md` en la versión 2.6.0): Vercel, Azure y la base de datos al entregar.

## [2.1.0] — 2026-10-23

### Añadido
- Portada "desde la calle": fachada ilustrada original con capas en paralaje (cielo de día/noche
  según la hora de La Paz, Illimani, ciudad). **Entrar** acerca la cámara al interior;
  **Ubicación** inclina la escena y la convierte en un mapa que lleva a *Visítanos*.
  El gerente puede poner una foto real de la fachada (`facade_image_url`) o desactivar la escena.
- Fotografías de la carta (Unsplash, licencia libre) y galería con fotogramas de los videos del propietario.
- Recomendaciones automáticas en el panel: reglas sobre los propios datos (stock, cancelaciones,
  descuentos, hora pico, día flojo, dependencia de un producto, productos sin ventas, costos faltantes).
  Sin IA externa y sin costo.
- API versionada: `/api/v1`, cabecera `API-Version` y `GET /api/v1/version`.
- Escalabilidad: micro-caché de lecturas públicas con invalidación al editar, arranque multiproceso
  (`WEB_CONCURRENCY`), límites globales en Nginx (`limit_req`/`limit_conn`) y conexiones keep-alive.
- Escáner de secretos (`scripts/check-secrets.mjs`) y gancho `pre-commit` que bloquea claves y `.env`.
- Prueba automatizada de inyección SQL.

### Cambiado
- El frontend usa `/api/v1` por defecto.
- `npm start` arranca `src/cluster.js` (con `WEB_CONCURRENCY=1` equivale al arranque anterior).
- Límite general por IP configurable (`RATE_LIMIT_GENERAL_PER_MIN`).

### Corregido
- Nginx: las cabeceras de seguridad (CSP, HSTS…) se perdían en `index.html` y `/assets/` porque un
  `add_header` dentro de un `location` anula los del `server`. Ahora se incluyen desde un fragmento común.

## [2.0.0] — 2026-10

### Añadido
- Modernización integral (fases 1–9): PostgreSQL con migraciones versionadas, catálogo, carrito y
  checkout separados, pagos QR/efectivo/tarjeta de prueba, panel del gerente, inventario con recetas,
  analítica, reportes PDF/Excel, monedas, i18n es/en/fr, cookies y páginas legales, despliegue y pruebas.
  Detalle en `docs/INFORME-FINAL.md`.

### Seguridad
- Dependencias del backend sin vulnerabilidades conocidas; guía de VS Code.

## [1.0.0]

- Primera versión de ORIGEN (MySQL, sitio de una sola página).
