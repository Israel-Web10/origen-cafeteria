# Pruebas ejecutadas y resultados reales

Fecha: 2026-10-20. Entorno: Windows 11, Node 24.21, PostgreSQL 17.11 (clúster local de desarrollo en el
puerto 5433), navegador del entorno de desarrollo. Todos los resultados de esta página se obtuvieron
ejecutando los comandos indicados; lo que no se pudo ejecutar figura al final.

## Resumen

| Área | Comando / método | Resultado |
|---|---|---|
| Backend: unitarias + integración HTTP | `cd backend && npm test` | **87/87 OK** (2026-12-27): incluye estilos de la web por fechas, impuestos de Canadá, aviso firmado de Stripe, chat y buzón, verificación en dos pasos, cola de reportes, trabajador que se enciende al pedir un reporte, mudanza de la base, modo demostración de solo lectura, bloqueo de cuenta simultáneo y la pausa de pedidos / cierre por horario |
| Backend: lint | `npm run lint` | **0 problemas** |
| Frontend: traducciones | `npm run check:i18n` | **OK** — 1128 claves usadas, 1315 por idioma, es/en/fr idénticos (2026-12-27) |
| Frontend: TypeScript | `npm run typecheck` | **0 errores** |
| Frontend: lint | `npm run lint` | **0 problemas** |
| Frontend: build | `npm run build` | **OK** (ver tamaños) |
| Flujo de compra real en navegador | carrito → cotización → checkout → pedido | **OK** |
| Panel en navegador | login gerente, dashboard, cobro en efectivo, reportes | **OK** |
| Responsive (375 px) | 13 rutas públicas y del panel | **Sin desbordamiento horizontal** |
| Carga y concurrencia | autocannon (ver abajo) | **Consistente, sin stock negativo** |
| **1000 usuarios a la vez** navegando, pidiendo y con el panel en uso | `npm run test:load` (2026-11-15) | **0 errores, 0 bloqueos**; integridad de la base OK (ver abajo) |
| Clientes en el Wi-Fi del local (misma IP) | `npm run test:load`, fase "wifi" | **0 bloqueos** con 40 clientes (antes del arreglo: 22 de 28 pedidos bloqueados con 25) |
| Red: clientes lentos y caída de la BD | Script de red (ver abajo) | Clientes normales sin afectar; 503 temporal y recuperación sola en < 1 s |
| 1000 conexiones simultáneas | autocannon `-c 1000` (2026-10-23) | **0 errores**; 6.636 req/s con 4 procesos (ver [ESCALABILIDAD.md](ESCALABILIDAD.md)) |
| Secretos en el repositorio | `node scripts/check-secrets.mjs --all` | **Sin secretos** |
| Respaldo y restauración | `backup.ps1` → `restore.ps1` | **Datos idénticos** |
| Mudanza de la base a Neon (2026-12-26) | Ensayo con `preview-start.js`: de un PostgreSQL local a Neon, 33 tablas y 5.706 filas, comparadas aparte con otro script | **Datos y estructura idénticos** (27 secuencias, 80 índices, 141 restricciones, 8 disparadores). Copia cortada a la mitad, base anterior apagada y clave equivocada: la base nueva queda vacía y la web no arranca con datos a medias |
| Descanso de la base sin visitas (2026-12-26) | Web en marcha y sin tráfico, mirando `pg_stat_activity` | A los 35 s no queda **ninguna conexión abierta ni consulta**: la base gratuita puede dormirse |
| Permisos tras restaurar (2026-11-30) | `backup.ps1` → `restore.ps1` con roles `origen_owner/app/backup` | `origen_app` lee y escribe, `origen_backup` lee; la suma SHA-256 de Windows se verifica con `sha256sum -c` |
| Vista previa de producción (2026-11-30) | `npm run preview` con `NODE_ENV=production`, base vacía | Migra, siembra 463 pedidos simulados y sirve web + API en un puerto; CSP, HSTS y `Permissions-Policy` presentes; `/assets` inexistente → 404 |
| Carga tras la versión 2.7 (2026-11-30) | `npm run test:load -- --users 300` (1 proceso, PC con Windows) | **Todas las comprobaciones OK**: 2901 pedidos completos, sin stock negativo, totales cuadrados, 0 errores internos. Saturación de la portada: 4545 req/s con 500 conexiones (p95 137 ms); con 2000 conexiones, p95 1,1 s y 0 errores. Con 1000 conexiones Windows rechazó 147 de 56.517 (0,26 %) al abrirlas de golpe |
| **Celular** (390 × 844, táctil) (2026-11-30) | `npm run check:mobile` con la vista previa local | 32 páginas públicas y del panel **sin desbordes, imágenes rotas ni errores**; las 10 diapositivas de la presentación sin texto tapado en celular y en computadora. Corregido al revisar: detalle del pedido e Imágenes desbordaban, error de la arquitectura 3D en el primer cuadro, presentación diminuta en el celular, botones de menos de 24 px |
| Sección «El ritual de cada taza» (2026-12-05) | `SEL=… node scripts/mobile-check.mjs … scroll` a 390×844 y 1280×800 | La sección queda fija, el latte art avanza con el desplazamiento y el texto aparece al final, en ambos tamaños; portada sin desbordes ni errores (18 vistas) |
| **Nuestra historia** y animaciones en celular (2026-12-05) | `node scripts/mobile-check.mjs … scroll` a 390×844 y 1280×800 + `npm run check:mobile` | Página de 5 capítulos sin desbordes ni errores en ambos tamaños; índice lateral y barra de capítulos que siguen la lectura; 33 páginas sin desbordes ni errores. Corregido: lienzo 3D 1,75× más ancho en pantallas de alta densidad (taza corrida en celulares), títulos invisibles sobre fondo oscuro, detectores de desplazamiento creados antes de cargar el texto |
| Modo demostración en navegador | Login → "Entrar a la demostración" | Panel con datos; cambios → 403; comprobantes → 403; reporte Excel anual por la cola (365 filas) generado y descargado |
| Roles de mínimo privilegio | `database/roles.sql` + migraciones | **Permisos correctos** |
| Dependencias | `npm audit` | Ver [SEGURIDAD.md](SEGURIDAD.md) |

## Revisión del 2026-12-27 (tres estilos, su catálogo y los objetos en 3D)

Con la web compilada como en Render (un solo servicio) y datos de prueba, en Chrome a 1440×900 y a 390×844 táctil.

| Qué | Resultado |
|---|---|
| 45 páginas en el estilo elegante (21 públicas, 2 de cuenta y 22 del panel) en los dos tamaños; en el celular, también en inglés y francés | Sin errores en la consola, sin desbordes, sin fotos rotas y sin claves sin traducir |
| Las 21 páginas públicas en el estilo original, en los dos tamaños; en el celular, también en inglés y francés | Ídem |
| Las 21 páginas públicas en el estilo de los 80, en los dos tamaños | Ídem |
| Las cuatro paletas en el estilo elegante, 12 páginas de cada una | Ídem, y el texto se lee bien sobre fondos lisos (contraste de 4,5 o más, y de 3 en los títulos grandes) |
| Compra completa con toques y clics reales: elegante en celular y computadora (español, inglés y francés), original en celular (inglés) y computadora (español), años 80 en celular y computadora (español e inglés) | El pedido se crea en todos los casos, con el mismo total |
| Panel → Estilos, de principio a fin: crear una época desde una idea, una que empieza hoy, ponerla en pausa con «Usar ahora», una mensual y eliminar | 15 comprobaciones, todas bien. La web cambia al guardar |
| El osito del inicio de sesión en los tres estilos, escribiendo de verdad: correo, contraseña, datos incorrectos y correctos | Hace sus cuatro gestos en los tres. El grabado del elegante, además, en las cuatro paletas, en el celular y sin WebGL (queda la imagen fija) |
| Fluidez del oso grabado, con la tarjeta gráfica integrada | 117 cuadros por segundo en reposo y 4 % del procesador; con el procesador frenado cuatro veces, 111 |
| Los ocho objetos en 3D con ratón, dedo y teclado | Arrastrar la mesa la gira y no abre el enlace; un clic o un toque sí. Con el dedo hacia arriba o abajo la página baja normal. El teclado los recorre y *Intro* abre |
| La mesa con una foto propia, todas propias, una categoría nueva sin foto, dos categorías y una sola | Bien en todos. La foto propia reemplaza al objeto, y al quitarla el objeto vuelve |
| Los objetos en las cuatro paletas, en los tres idiomas y en 11 anchos de pantalla (360 a 1920) | La loza y el papel toman el color de la marca. Sin textos encima de los objetos |
| Fluidez al girar la mesa | 8,4 ms por cuadro en computadora y 11 ms en celular con el procesador frenado cuatro veces. La primera vuelta tiene un tirón de hasta 0,1 s en computadora y 0,4 s en el celular frenado. En reposo o fuera de la vista no dibuja nada |
| Equipos lentos o sin tarjeta gráfica | Con el procesador frenado ocho veces baja la nitidez; sin tarjeta gráfica vuelve a la foto fija |
| Memoria tras 14 vueltas por las páginas con objetos | De 14,5 a 18,6 MB, cada vez más despacio. Uno o dos dibujos WebGL abiertos a la vez, y se sueltan al salir |
| Páginas que no debían cambiar, comparadas con la versión publicada (59 capturas) | Todo el estilo de los 80, *Nuestra historia* y *Visítanos*: iguales punto por punto. Con el estilo elegante puesto, en esas dos solo cambian la barra, el pie y el botón de ayuda |
| Movimiento reducido, en los tres estilos | Todo quieto; no se descargan three.js, GSAP ni Lenis (*Nuestra historia* trae los dos últimos, pero no los usa) |
| Teclado | Cada parada tiene marca visible y queda a la vista, también dentro de la portada que se queda fija |
| Peso de la primera visita al inicio elegante, sin bajar en la página (gzip) | 670 KB en 26 archivos, de ellos 450 KB de código (132 son three.js, para la tableta); el estilo de los 80 pide 825 KB en 41. 7 peticiones a la API; al volver enseguida, 3 comprobaciones de 1 KB |
| Peso de los objetos en 3D | 942 KB los siete del inicio. Llegan solo si se baja hasta ellos, de uno en uno, y no se piden con movimiento reducido, modo ligero o ahorro de datos |
| Servir la página con el estilo escrito | 1.126 por segundo con 40 personas a la vez (antes, 1.284) |

No se repitió la prueba de carga del 24 de diciembre: los pedidos y los pagos no cambiaron. No se midió en el servidor
gratuito de Render ni con celulares reales; el camino de carga de Safari 16 y 17 y de Chrome para iPhone solo se simuló.

## Revisión del 2026-12-24 (v3.0, estilo de los 80 y panel al día)

Con la web compilada como en Render (un solo servicio) y datos de prueba, en Chrome a 1440×900 y a 390×844 táctil.

| Qué | Resultado |
|---|---|
| 41 páginas (20 públicas, 2 de cuenta y 19 del panel) en los dos tamaños | Sin errores en la consola, sin desbordes y sin fotos rotas |
| Páginas que no debían cambiar, comparadas punto por punto con la versión publicada | *Nuestra historia*, *Visítanos*, inicio, inicio de sesión, carrito, pago, seguimiento, cuentas, ayuda y legales: iguales. Las 16 pantallas de trabajo del panel, también, salvo dos interruptores corregidos en el celular |
| Uso real con ratón, toques y teclado escrito | Categorías, búsqueda, orden, filtros, vista rápida con opciones, sumar y quitar en el carrito, fotos en grande y una compra completa con descuento: bien en los dos tamaños |
| Toques en «Agregar» en el celular | Antes se perdían 26 de 66 (y 7 de 40 clics con ratón). Corregido: 0 |
| Movimiento reducido y modo ligero | Nada se mueve solo; las capas van con la página; GSAP y Lenis no se descargan. En la presentación queda un fundido corto al cambiar de diapositiva |
| Teclado | Cada parada tiene marca visible y queda a la vista |
| Inglés y francés | Sin claves sin traducir ni desbordes |
| Peso de la primera visita al inicio (gzip) | 593 KB en 41 archivos, de ellos 308 KB de código. 7 peticiones a la API; al volver, 1 |
| Reporte Excel de un año (43.327 filas) mientras se usa la carta | 2,2 s en su propio proceso; la carta siguió respondiendo en 7 ms como máximo |

Carga con `npm run test:load -- --users 1000 --duration 60 --wifi 40` (1 proceso, la misma PC, base de 47.530 pedidos):

| Fase | Resultado |
|---|---|
| 1000 personas a la vez | 21.585 peticiones, **0 errores y 0 bloqueos**; p95 de 10 a 15 ms al navegar y 113 ms al pedir |
| 300 compras simultáneas con existencias para 200 | **200 aceptadas, 100 rechazadas, existencias en 0** |
| 50 cajas pidiendo sin pausa, 15 s | 2.149 pedidos, 140 por segundo, 0 errores |
| 40 clientes en una sola IP | 0 bloqueos |

No se midió en el servidor gratuito de Render ni con celulares reales.

## Pruebas automatizadas del backend (`backend/tests/`)

Se ejecutan contra una base cuyo nombre **debe** terminar en `_test` (el script se niega en otro caso);
el esquema se borra y se recrea con las migraciones reales en cada ejecución.

| Prueba | Qué demuestra |
|---|---|
| health check | API y BD responden; CSP presente; sin `x-powered-by` |
| registro | Contraseña validada, correo normalizado, sin hash en la respuesta, **campo `role` rechazado** (sin asignación masiva) |
| bloqueo por intentos | 5 fallos → la cuenta se bloquea aunque luego se use la contraseña correcta |
| revocación de sesiones | Cambiar contraseña invalida el token anterior |
| restablecimiento por admin | Solo el admin puede; revoca sesiones; la temporal funciona |
| autorización por rol | Cliente/anónimo sin acceso a analítica ni catálogo de gestión; el gerente no gestiona roles ni auditoría |
| catálogo | Variantes, receta e inventario; la vista pública **no expone el costo** |
| total en servidor | Cantidad negativa → 400; campos `price`/`total_cents` del cliente → 400; total correcto calculado en servidor; consumo de receta exacto |
| cotización | Coincide con el pedido real y no escribe nada |
| variantes | Obligatoria cuando existen; precio con diferencia aplicado |
| método inactivo | QR inactivo rechazado |
| **concurrencia** | 12 compras simultáneas con stock 5 → **exactamente 5 aceptadas**, stock 0, números únicos |
| idempotencia | Dos peticiones simultáneas con la misma clave → **un solo pedido** |
| seguimiento | Sin datos → 404; dígitos incorrectos → 404; dígitos correctos → vista sin teléfono; token → vista completa; **lectura por id sin permiso → 403** |
| pago QR | Activar QR exige imagen; **HTML disfrazado de PNG rechazado**; sin token → 403; comprobante **no accesible públicamente**; cliente no puede verificar; verificación confirma el pedido y queda en auditoría; doble verificación → 409; reembolso |
| efectivo | Exige importe ≥ total y calcula el cambio |
| tarjeta (simulador) | Aprobación simulada, marcada `test` |
| transiciones | Saltos inválidos → 409; cancelación **repone el inventario exacto**; cancelado no se reactiva |
| inventario | Merma sin motivo → 400; nunca negativo → 409; ajuste por conteo físico |
| configuración | Claves desconocidas y URLs `javascript:` rechazadas |
| monedas | Tasa manual con fuente; el pedido guarda moneda base y tasa aplicada; no se puede cambiar la base con datos |
| páginas | El borrador no se publica solo; publicar lo hace visible |
| analítica y reportes | KPIs reales; proyección **no disponible** sin historial suficiente; PDF válido (`%PDF`) y 7 tipos de Excel válidos (`PK`); cliente → 403 |
| privacidad | Exportación de datos propia; eliminación anonimiza pedidos y revoca la sesión |
| unitarias | Dinero sin errores de coma flotante; conversión exacta con redondeo; límites de periodos (semana ISO, trimestre, semestre, bisiesto); detección de imágenes por firma; agrupación de líneas; media móvil y anomalías |
| **inyección SQL** | Cargas maliciosas en búsqueda, categoría, login, seguimiento, slug, orden y filtros del personal → se tratan como texto (0 resultados, 400 o 401), la tabla `orders` sigue existiendo y no se crean usuarios |
| estilos de la web (`themes.test.js`) | Épocas de una vez, cada mes y cada año, también las que cruzan el fin de mes o de año y las que caen en un día que no existe (31 de abril, 29 de febrero); si coinciden dos, gana la que empezó más tarde; fechas y formatos inválidos rechazados; próximo cambio y calendario. En la API: solo el personal programa, y los clientes ven únicamente el estilo de hoy |
| versionado | `/api/v1` y `/api` devuelven lo mismo; cabecera `API-Version`; `/version`; 404 dentro de v1 |
| micro-caché (`cache.test.js`) | HIT en lecturas repetidas; nunca cachea peticiones autenticadas ni errores; `clear()` y TTL 0; tamaño acotado; **50 peticiones simultáneas → 1 sola consulta**; una lectura iniciada antes de una edición no guarda datos viejos |
| recomendaciones | Reglas del panel: detecta stock bajo, caída de ventas, hora pico, día flojo, concentración y productos sin ventas; **no concluye nada con menos de 10 pedidos** |
| almacenamiento S3 | Con cliente simulado: rutas `public/`/`private/`, URL pública, lectura, borrado, rechazo de path traversal y de URLs ajenas |

## Prueba de carga y de red (2026-11-15, v2.5)

Comando: `cd backend && npm run test:load -- --users 1000 --duration 60 --wifi 40`.

- **Equipo:** una sola PC (Windows 11 Home, 12 núcleos lógicos) genera la carga y ejecuta la API y PostgreSQL 17.
- **API:** 1 proceso, 10 conexiones a la base.
- **Base:** 46.452 pedidos, es decir, 14 meses de un local con unos 110 pedidos al día.
- **Límites por IP:** los reales. Cada usuario simulado llega con su propia IP, salvo en la fase "wifi".

| Fase | Qué simula | Resultado |
|---|---|---|
| Venta simultánea | 300 personas compran 2 unidades del mismo producto (400 en stock) en el mismo segundo | **200 aceptadas, 100 rechazadas por falta de stock, stock final 0**: nada vendido de más |
| Pedidos seguidos | 50 cajas creando pedidos sin pausa durante 15 s | 120–200 pedidos/s según la corrida, 0 errores |
| Visita | **1000 personas a la vez** recorren portada, carta, producto, carrito, pedido y seguimiento, con pausas de lectura. A la vez, un cajero cobra y un gerente mira el panel | 21.679 peticiones, **0 errores y 0 bloqueos**. Lo que ve el cliente: p95 ≤ 62 ms. Panel: p95 ≤ 333 ms |
| Wi-Fi del local | 40 clientes con la **misma IP** piden desde las mesas y esperan su pedido | **0 bloqueos**, los 40 pedidos aceptados |
| Integridad | Revisión de la base después de la carga | Sin stock negativo ni números repetidos. Los 2.590 pedidos están completos, sus totales cuadran y descontaron inventario. 0 errores internos |
| Saturación, 1 proceso | 250 a 2000 conexiones pidiendo sin pausa | 1.700–3.200 req/s según la corrida. 0 errores hasta 500 conexiones. Con 1000 abriéndose en el mismo instante, Windows Home rechaza entre el 0,2 y el 1 % (su cola de conexiones tiene tope) |
| Saturación, 4 procesos | Lo mismo | 4.200–4.800 req/s, **0 errores incluso con 2000 conexiones** |

Pruebas de red, con un script aparte sobre la misma base:

| Prueba | Resultado |
|---|---|
| 1000 clientes lentos que nunca terminan su petición (ataque *slowloris*) | El servidor los cerró todos a los ~35 s. Mientras tanto, los clientes normales respondieron en 5–12 ms (p50/p99), sin errores |
| PostgreSQL apagado 12 s en plena carga | La API siguió viva y respondió al instante (≤ 6 ms) con 503 y "intenta en unos segundos". Al volver la base se recuperó sola en menos de 1 s, sin reiniciar |
| Peso en la red (gzip) | Cada respuesta de la API pesa entre 0,5 y 1,8 KB. El código de la web pública pesa unos 235 KB comprimidos la primera vez (el panel se descarga aparte, solo para el personal) |

**Problemas que la prueba encontró y que se corrigieron en esta versión:**

1. **Clientes del mismo Wi-Fi bloqueados.** Con 25 clientes en una sola IP se bloquearon 262 de 562 peticiones y
   22 de 28 pedidos. Ahora los pedidos se limitan por cliente y los intentos fallidos cuentan aparte (ver
   [ESCALABILIDAD.md](ESCALABILIDAD.md)).
2. **Faltaba un índice.** Buscar los movimientos de un pedido al cancelarlo leía la tabla completa: 139.000
   filas y 13 ms, y subía con el historial. Se añadió la migración `002`.
3. **Respuesta ante la caída de la base.** Era "500 error interno"; ahora es 503 con `Retry-After`.
4. **Cola de conexiones pendientes.** Se amplió de 511 a 4096. En Linux evita rechazos ante ráfagas; en
   Windows Home el sistema impone su propio tope.

**Pendiente de vigilar, sin cambios en esta versión:** las listas de pedidos y pagos del panel cuentan el total
de filas en cada actualización (13–28 ms con 50.000 pedidos). Crece con el historial; conviene revisarlo si se
superan unos 500.000 pedidos.

**Límites de la interpretación:**

- Todo corrió en la misma PC, sin red real ni HTTPS.
- Las cifras de capacidad variaron hasta un 40 % entre corridas, según lo que hacía la PC en ese momento.
- Un servidor con media CPU (como los planes de inicio) rendirá menos que esta PC.

Hay que repetir la prueba en el servidor elegido, en una copia de prueba y nunca con clientes reales.

## Prueba de carga anterior (autocannon 7)

Servidor: una instancia de la API en modo `test` (sin límites por IP, porque desde una sola IP el limitador
detendría la prueba) sobre la base de desarrollo con 447 pedidos. Misma máquina para cliente, API y BD.

| Escenario | Conexiones | Duración | Resultado |
|---|---|---|---|
| `GET /api/products` (catálogo completo con popularidad y receta) | 50 | 20 s | ~973 req/s, latencia media 51 ms, p99 72 ms, 0 errores |
| `POST /api/orders/quote` | 50 | 20 s | ~991 req/s, media 50 ms, p99 65 ms, 0 errores |
| `GET /api/settings` | 50 | 10 s | ~1.624 req/s, media 30 ms, p99 39 ms |
| `POST /api/orders` sobre **un único producto** (peor caso de bloqueo) | 30 | 20 s | ~129 pedidos/s, media 231 ms, p99 379 ms |

Consistencia tras la carga de escritura: 2.597 pedidos = 2.597 unidades vendidas = 2.597 movimientos;
stock final 2.403 (= 5.000 − 2.597); **0 números de pedido duplicados**.

Agotamiento concurrente: stock 40, 300 pedidos simultáneos de 3 unidades → **13 aceptados (39 unidades),
287 rechazados, stock final 1**. Nunca negativo.

**Límites de la interpretación:** una sola máquina, sin red real ni HTTPS, base pequeña. No se promete una
cantidad de usuarios: los números indican holgura amplia para una cafetería (decenas de pedidos por hora),
pero deben repetirse en el servidor de producción elegido. Comando para repetir:
```bash
npx autocannon -c 50 -d 20 https://api.tu-dominio.com/api/products
```
(en producción los límites por IP devolverán 429: ejecutar desde varias IP o con límites ajustados temporalmente
en un entorno de pruebas, nunca en producción con clientes).

### 1000 conexiones simultáneas (2026-10-23)

Mezcla de una visita real (configuración, categorías, carta, destacados, promociones, populares, cookies) contra `/api/v1`,
30 s, misma máquina, sin Nginx ni límites por IP:

| Configuración | Peticiones/s | p50 | p99 | Errores |
|---|---|---|---|---|
| Sin caché, 1 proceso | 987 | 941 ms | 1.563 ms | 0 |
| Primera versión de la caché, 1 proceso | 1.620 | 134 ms | 5.063 ms | **440 × 500** |
| Caché sin estampida, 1 proceso | 3.054 | 318 ms | 1.294 ms | 0 |
| Caché sin estampida, 4 procesos | 6.636 | 6 ms | 466 ms | 0 |

La primera versión de la caché falló: al arrancar, 1000 peticiones iguales consultaban la BD a la vez y
agotaban la espera del pool ("timeout exceeded when trying to connect"). Se corrigió agrupando las peticiones
concurrentes (una sola consulta por URL) y sirviendo la copia anterior mientras se refresca; la segunda
medición no tuvo errores.

## Pruebas manuales en navegador

- Portada: escena con video, capas y etiqueta "imagen ilustrativa"; elección de cookies guardada y registrada.
- «Nuestra carta» → animación de cámara → carta con 10 productos y categorías.
- Carrito: Espresso + 2 Cappuccino Grande → cotización del servidor Bs 56,00.
- Checkout: validaciones visibles; envío zona Sur → +Bs 12,00 calculado por el servidor; pedido creado con enlace seguro y hora en zona del negocio.
- Panel (gerente): sin acceso a Usuarios/Auditoría; cobro en efectivo de Bs 100 → cambio Bs 44 → pedido confirmado con historial.
- Comparación de periodos corregida tras la prueba: el mes en curso se compara con el mismo tramo del mes anterior.
- PDF revisados visualmente (ventas en francés, productos con ABC, movimientos en inglés): se corrigieron caracteres no soportados, una página en blanco y celdas que se superponían.
- Francés en carta y visita, incluidas categorías traducidas desde la base.
- (2026-10-23) Portada desde la calle: «Entrar» muestra el interior y se recuerda en la sesión; «Ubicación» transforma la escena en mapa y abre *Visítanos* (titular "Visítanos" comprobado). Carta con fotos y *Visítanos* con mapa ilustrado revisados en capturas de 1440 px; a 375 px sin desbordamiento.

## Revisión en celular (`npm run check:mobile`)

Abre Chrome sin ventana en tamaño de teléfono (390 × 844, táctil, idioma es-BO) y recorre la web pública y el panel
(con la demostración del gerente). Para cada página informa si algo se sale de la pantalla, imágenes rotas, errores
de JavaScript, botones de menos de 28 px y texto de menos de 11 px, y guarda una captura en `mobile-check/`.

```powershell
# 1) vista previa local con base de prueba (docs/DESPLIEGUE.md §9)   2) en otra terminal:
npm run check:mobile
node scripts/mobile-check.mjs http://localhost:4100 mobile-check present          # cada diapositiva
node scripts/mobile-check.mjs http://localhost:4100 mobile-check present 1280 800 # igual, en computadora
```

Las capturas de la presentación (`frontend/public/presentacion/movil-*.webp`) salen del modo `shots` y se pasan a
WebP de 585 px de ancho (≈ 30 KB cada una). Solo acepta `localhost` y una instalación con `DEMO_MODE=true`, porque
crea un pedido de prueba.

## No ejecutado (y cómo hacerlo)

| Prueba | Motivo | Cómo ejecutarla |
|---|---|---|
| `docker build` / compose | El servicio de Docker no estaba iniciado | `docker compose -f deploy/docker-compose.yml up --build` |
| Almacenamiento S3/R2 real | Sin bucket ni credenciales (no se activan servicios) | Crear bucket de prueba, configurar `S3_*`, subir logo y comprobante, reiniciar y verificar |
| Accesibilidad con lector de pantalla | No disponible en el entorno | NVDA (Windows) o VoiceOver: navegar carta, checkout y panel con teclado |
| Navegadores Safari/Firefox reales y móviles físicos | No disponibles | Probar portada, checkout y panel en iPhone/Android |
| Lighthouse / Core Web Vitals | Panel del navegador oculto durante la sesión | `npx lighthouse https://www.tu-dominio.com --view` |
| Pruebas de frontend automatizadas (Playwright) | No incluidas en esta fase | Recomendado como siguiente paso |
