# Arquitectura de ORIGEN

Versión 3.0.0 con tres estilos de la web, revisada el 27 de diciembre de 2026. Lo mismo, con un modelo en 3D, los
diagramas y el osito para probar, está en **Panel → Arquitectura**. Los diagramas se editan en
[diagramas/](diagramas/README.md).

## Visión general

```
Navegador (celular o computadora)
   ├── web pública: React SPA en español, inglés y francés, instalable como app
   └── panel del gerente: se descarga aparte, solo cuando alguien entra
   │  HTTPS (JSON, Bearer JWT)
   ▼
Un servicio en Render (Node.js 22)
   ├── web compilada con Vite, servida por la propia API (SERVE_FRONTEND)
   ├── API Express: helmet · CORS · límites por cliente · micro-caché de 10 s · validación (zod) · logs
   │     └── servicios: pedidos, pagos, impuestos, inventario, chat y buzón, analítica, reportes, auditoría
   └── cola de reportes en otro proceso (PDF y Excel)
   ▼
PostgreSQL 18 en Neon: 33 tablas, transacciones, migraciones versionadas; también guarda las fotos y los comprobantes
```

Un backend modular y una base administrada alcanzan para una cafetería. **No hay Redis ni microservicios**: la prueba de
carga con 1000 personas a la vez no los pidió (ver [PRUEBAS.md](PRUEBAS.md)). La cola de reportes usa la misma base de
datos, sin contratar nada. En la vista previa su proceso se enciende solo cuando alguien pide un reporte
(`JOBS_WORKER=on-demand`): así la base gratuita descansa cuando nadie usa la web.

## Qué está publicado y qué es un plan

| | Hoy: vista previa | Plan para abrir al público, sin contratar |
|---|---|---|
| Web, API y cola | Un servicio gratuito de Render en Virginia. Sin visitas se duerme y la primera carga tarda cerca de un minuto | Render de pago, siempre encendido |
| Base de datos | PostgreSQL 18 gratuita en Neon, también en Virginia. No vence; tiene hasta 400 horas de uso al mes | Render de pago, con restauración de los últimos 3 días |
| Fotos y comprobantes | Dentro de la base (`STORAGE_DRIVER=db`) | Igual para empezar. Cloudflare R2 (`STORAGE_DRIVER=s3`) si son muchas |
| Tarjeta | Simulador (`CARD_PROVIDER=test`), no cobra | Stripe con la cuenta de la empresa |
| Datos | De ejemplo (`DEMO_MODE=true`) | Los del negocio, en una base limpia |
| Dirección | Subdominio de Render | Dominio propio |
| Cómo se publica | A mano desde Render, con las pruebas de GitHub en verde | Igual |
| Costo al mes | USD 0 | USD 13,30 más el dominio |

Si el tráfico crece mucho, la web puede salir de Cloudflare Pages en lugar de la API. Es una opción: hoy no se usa.
Precios, pasos y alternativas en [DESPLIEGUE.md](DESPLIEGUE.md). La copia que hay en Vercel es anterior a
los estilos de la web y usa otra base dentro del mismo proyecto de Neon.

## Decisión 1 — Migrar de MySQL a PostgreSQL

| Criterio | Análisis |
|---|---|
| Requisito del propietario | Dispone de PostgreSQL y quiere administrarlo. |
| Datos existentes | Al migrar solo había datos de desarrollo (`seed.sql`), así que no se perdió nada. |
| Ventajas técnicas | `CHECK` constraints reales, `NUMERIC` exacto, `jsonb`, `timestamptz` + `AT TIME ZONE` para reportes con la zona del negocio, secuencias para números de pedido sin carreras, `RETURNING`, índices parciales. |
| Oferta en la nube | Amplia (ver [DESPLIEGUE.md](DESPLIEGUE.md)). |
| Costo de la migración | Reescribir la capa de modelos (SQL parametrizado `?` → `$1`), junto con las correcciones de seguridad que ya tocaban esos archivos. |

`database/schema.sql` y `seed.sql` de MySQL quedan en `database/legacy-mysql/` como referencia histórica. El esquema
vigente está en `backend/migrations/`.

## Decisión 2 — Dinero e impuestos

- Todos los importes se guardan como **enteros en centavos** (`*_cents`). Nunca `float` en cálculos.
- Moneda base **CAD**. Los pedidos guardan `currency_code` y, si el cliente veía otra moneda, el tipo de cambio
  aplicado (`display_currency`, `display_rate`). La conversión solo informa: **se cobra en dólares canadienses**.
- Los tipos de cambio son **manuales** y los administra el gerente, con fecha y fuente. No se consulta ninguna API externa.
- El impuesto (GST/HST/QST/PST) lo calcula el servidor según la provincia donde se entrega, y cada pedido guarda la tasa
  con la que se cobró. Está aislado en `taxService.js`: otro país agrega ahí sus tasas ([CANADA.md](CANADA.md)).
- En efectivo el total se redondea a 5 centavos.

## Decisión 3 — Autenticación y roles

- JWT Bearer (sin cookies → sin superficie CSRF). Expiración configurable (12 h por defecto).
- `users.token_version`: cambiar contraseña, desactivar o forzar cierre de sesión invalida tokens.
- **Verificación en dos pasos** con app de códigos y códigos de respaldo; el secreto se guarda cifrado.
- Bloqueo temporal tras 5 intentos fallidos y límite de intentos por IP.
- Roles: `client` (CLIENTE), `manager` (GERENTE: operación diaria, catálogo, inventario,
  reportes, contenido), `admin` (ADMINISTRADOR: todo lo anterior + usuarios, monedas, métodos de pago, auditoría).
- La demostración pública abre una sesión de gerente de **solo lectura**, y solo en una base marcada como vista previa.

## Decisión 4 — Pedidos y concurrencia

- Número de pedido desde una **secuencia** de PostgreSQL (`ORD-2026-000123`), sin carreras.
- Token público aleatorio por pedido (`public_token`, 128 bits) para seguimiento de invitados.
  El seguimiento por número exige el token o los últimos 4 dígitos del teléfono y oculta datos personales.
- Idempotencia: cabecera `Idempotency-Key` en `POST /orders`; un reintento devuelve el mismo pedido.
- Transacción con bloqueo de filas (`FOR UPDATE`) **en orden de id** (evita interbloqueos) sobre
  productos e ingredientes; `CHECK (stock >= 0)` como red de seguridad final.

## Decisión 5 — Pagos

- Estado del pedido (`pendiente → confirmado → en_preparacion → listo → en_camino → entregado` / `cancelado`)
  separado del estado del pago (`pendiente`, `en_verificacion`, `pagado`, `rechazado`, `reembolsado`).
- **Tarjeta:** Stripe Checkout (`CARD_PROVIDER=stripe`). Los números se escriben en la página de Stripe y nunca pasan por
  este servidor; el pago se confirma con un aviso firmado de Stripe. En la vista previa hay un simulador (`test`) marcado
  como tal, que en producción está bloqueado.
- **Interac e-Transfer:** el cliente envía la referencia o el comprobante y el personal lo compara con el banco. La
  verificación registra quién y cuándo. Si se rechaza, puede enviar otro.
- **En el local:** efectivo (el sistema calcula el cambio) o datáfono.
- El pago con QR queda solo para pedidos antiguos.

## Decisión 6 — Archivos

- Validación por **firma binaria** (magic bytes), no por el `Content-Type` del cliente. Solo JPEG, PNG, WEBP.
  SVG no se acepta (puede contener scripts). Los SVG de la web son del propio código.
- Nombre de archivo aleatorio + extensión derivada del tipo real.
- Público (`/uploads/public/...`) vs privado (comprobantes de pago, solo vía endpoint autorizado).
- `STORAGE_DRIVER`: `local` (disco propio), `db` (dentro de la base, lo que usa hoy la vista previa porque el disco
  gratuito de Render se borra en cada publicación) o `s3` (R2, S3 o compatible; solo se probó con un simulador).

## Decisión 7 — Frontend

- `react-i18next` con archivos JSON por idioma y fallback a español.
- `framer-motion` para transiciones entre rutas y apariciones.
- **three.js** solo donde hay algo en 3D que mostrar: la tableta de chocolate del inicio, la taza de la Presentación y el
  modelo de Arquitectura. Se descarga aparte, cuando hace falta.
- Mapa de *Visítanos* con MapLibre y OpenFreeMap (sin clave), también descargado aparte.
- Gráficos del dashboard en SVG propio (sin librería de gráficos pesada).
- Panel administrativo cargado de forma diferida (code splitting).
- **PWA** instalable: abre la tienda y, si quien entra es del personal, pasa directo al panel. `public/sw.js` guarda solo
  el shell (`index.html`, `/assets`, imágenes de `/media`) y no intercepta `/api` ni `/uploads`. Los avisos del personal
  usan **Web Push** con claves propias, sin servicio externo (`pushService.js`).

## Decisión 8 — Diseño, estilos y animaciones

**La web tiene varios estilos completos y el gerente elige cuál se usa**, siempre o en unas fechas. Un estilo es el diseño
de seis páginas: inicio, carta, producto, promociones, *Nuestro local* e inicio de sesión. Los datos y el comportamiento son
los mismos en todos (`hooks/useMenu`, `useProduct`, `useLogin`…); cada estilo solo decide cómo se ven.

| Estilo | Para qué | Cómo es | Dónde está |
|---|---|---|---|
| **Elegante** | Todo el año | La portada es la envoltura de una tableta: papel de color, hilo dorado y el chocolate en 3D, que se abre y se parte al bajar. Cada categoría tiene su objeto en 3D. Lo demás es letra fina, fotos grandes y espacio | `frontend/src/themes/elegante/` |
| **Original** | Invierno, sabores nuevos y fechas del chocolate | El primer diseño de la web: la tableta en 3D sobre el nombre de su sabor, letras grandes, videos y fotos a toda pantalla | `frontend/src/themes/original/` |
| **Anime de los 80** | Campañas y fechas especiales | Dibujos propios por capas, letra de cartel y viñetas | `frontend/src/themes/ochenta/` |

- **Qué estilo toca hoy** lo calcula `themeService.js` con dos ajustes: `site_theme` (el de siempre) y `site_theme_schedule`
  (épocas: una vez, cada mes o cada año, en días del negocio). No hay tarea programada: sale de la fecha cada vez que
  alguien abre la web. Si dos épocas coinciden, manda la que empezó más tarde. Ver el [diagrama 16](diagramas/16-estilos.mmd).
- **Sin ver un momento el otro diseño:** el servidor escribe el estilo en la página (`<html data-theme>`) y el navegador
  descarga solo ese. Lo hace con los ajustes que ya tiene en memoria, para que los robots no despierten la base.
- **Ver antes de activar:** `/?estilo=<id>` enseña un estilo solo a quien tiene sesión del panel.
- **Las épocas guardadas solo las ve el personal.** La configuración pública dice únicamente el estilo de hoy.
- **Añadir otro estilo** es una carpeta con las seis páginas, su entrada en `themes/registry.ts`, su id en
  `themeService.js`, sus textos y sus capturas. No hay que tocar pedidos, pagos ni la base.
- **Lo que no cambia:** *Nuestra historia* y *Visítanos* son iguales en los tres. El carrito, el pago, el seguimiento, las
  cuentas, la ayuda y las páginas legales son las mismas páginas, con los colores y la letra del estilo en uso.

| Colores | Elegante | Original | Anime de los 80 |
|---|---|---|---|
| Páginas principales | El papel de la paleta elegida en el panel: verde botella `#143526`, burdeos `#4A1520`, café tostado `#3B2417` o azul petróleo `#0F2F36`, con hilo dorado | La portada, del color de cada sabor; el acceso, chocolate; las demás, la paleta elegida en el panel | Fijos. Inicio: `#FF5E8A` `#2D1B69` `#FFB347` `#3EC1D3` `#FFF4E0`. Carta, naranja; promociones, rosa; local, turquesa |
| Carrito, pago, cuentas, ayuda y legales | El mismo papel | Paleta elegida en el panel | Paleta elegida en el panel |
| *Nuestra historia*, *Visítanos* y panel | Paleta elegida en el panel | Paleta elegida en el panel | Paleta elegida en el panel |

**Elegante**

- **Tableta en 3D** con three.js: cinco sabores, que son los productos reales de la categoría de tabletas, con su precio y
  sus existencias. La foto fija se ve desde el primer instante y el 3D la releva sin salto. Sin 3D, se queda la foto.
- **Ocho objetos en 3D** (`themes/elegante/objetos/`): taza, tabletas, chocolatera, vaso frío, croissant, huevo, caja de
  bombones y mazorca. Los de las categorías van en una mesa que gira al pasar por la lista o con la mano; promociones,
  *Nuestro local* y el inicio llevan otro suelto. En *Nuestro local* la taza se llena si está abierto y espera boca abajo si
  está cerrado.
  - *Cómo se hacen:* con Blender 5.2, desde un guion por objeto (`frontend/scripts/blender/`). Para cambiar uno se edita su
    guion y se vuelve a pasar; no hay archivos hechos a mano. El color de la loza y del papel lo pone la paleta.
  - *Cómo se mueven:* con muelles y gravedad, no con animaciones grabadas. El café se mece cuando la mesa arranca, los
    hielos chocan, los granos caen y rebotan. En reposo o fuera de la vista no se dibuja nada.
  - *Cómo llegan:* primero la foto fija, hecha desde la misma escena; el 3D, cuando la sección está cerca, y los demás
    objetos de uno en uno, mientras la persona no está bajando. Pesan entre 67 y 188 KB cada uno.
  - *Un solo dibujante WebGL* para todas las mesas (`lampara.ts`), que se suelta al salir. Si el equipo va justo, baja la
    nitidez; si ni así llega, se queda la foto.
  - *Qué objeto toca* lo decide `objetos.ts`: una foto del gerente manda sobre el objeto, y una categoría nueva sin foto
    lleva la mazorca.
- **Letra:** Fraunces para títulos y precios, Inter para lo demás.

**Original**

- **La tableta cuenta la historia:** la misma pieza en 3D se abre, se parte y cambia de lado mientras se baja
  (`ChocolateHero.tsx`). Los sabores también son los productos reales; pasan solos hasta que la persona elige uno.
- **Videos** en las cabeceras de carta, promociones y local, y un latte que se dibuja cuadro a cuadro al bajar.

**Anime de los 80**

- **Dibujos propios** en SVG con cel shading: contorno de tinta y sombras planas de dos tonos. Son 43 archivos en
  `public/media/anime/`, 23 de ellos para las páginas interiores (`tomo/`). Sin personajes ni marcas de otras obras.
- **Un solo color por página interior.** El título lleva el único glitch; el grano y las scanlines son más tenues que en
  el inicio y no reciben clics. Las fotos de los productos conservan sus colores.
- **Capas al bajar:** GSAP ScrollTrigger mueve cada capa de la portada a su velocidad (`animeScroll.ts`) y Lenis
  suaviza la rueda del ratón. En el celular se deja el desplazamiento natural. Los dos se descargan aparte.

**En los tres**

- **Osito del inicio de sesión:** una máquina de cuatro estados (`bearMachine.ts`): mira, se tapa los ojos, celebra y se
  pone triste. Solo reacciona al formulario; no ve ni guarda lo que se escribe. Ver el [diagrama 15](diagramas/15-osito.mmd).
  Los estados son los mismos (`useLoginBear.ts`) y cada estilo pone su figura:
  - *Elegante*: un oso grabado en oro sobre el papel de la envoltura (`EngravedBear.tsx`). Son 6.400 trazos en 3D que
    siguen el pelo; la luz acompaña al ratón. Lo dibuja WebGL 2 sin three.js (7 KB de código y 158 KB de dibujo). Sin
    WebGL queda una imagen fija.
  - *Original*: una figura de chocolate moldeado con lazo dorado, en SVG (`ChocolateBear.tsx`).
  - *Anime de los 80*: el osito barista, en SVG (`LoginBear.tsx`).

- **Movimiento reducido o modo ligero:** todo queda quieto y los objetos en 3D son fotos. No se descargan three.js, GSAP ni Lenis; solo *Nuestra
  historia* trae los dos últimos, y no los usa. Se activa con el ajuste del sistema, con la casilla *Modo ligero* del pie o
  solo, si hay ahorro de datos, conexión 2G o muy poca memoria.
- Lo que no está en pantalla descansa: las animaciones de cada portada se pausan al salir de la vista.

## Decisión 9 — Reportes

Generados **en el backend** (PDFKit y ExcelJS), con filtros y límite de filas configurable. Los grandes pasan por una
cola en PostgreSQL y los hace otro proceso, para que la web no espere. El navegador nunca descarga todas las ventas para
construir un informe.

## Decisión 10 — Zona horaria

`settings.timezone` (por defecto `America/Toronto`). Toda agregación por día/semana/mes usa
`created_at AT TIME ZONE tz`. Periodos: diario, semanal (lunes–domingo), mensual, trimestral,
semestral, anual y personalizado; límites `[inicio, fin)` en hora local del negocio.
