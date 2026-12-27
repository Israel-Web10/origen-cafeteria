# Escalabilidad y protección ante picos

Objetivo: que la web no se sature ni se vuelva lenta con **1000 personas a la vez**, y que un abuso
(bots, fuerza bruta, scraping) no tumbe el servicio.

## Capas

```
Visitante ─▶ Nginx ─────────────▶ Node (N procesos) ─────────────▶ PostgreSQL
             · límite por IP       · micro-caché de lecturas          · pool de conexiones
             · límite de conex.    · límites por IP por acción        · bloqueos por fila en pedidos
             · estáticos con caché · /api/v1 versionada
```

| Capa | Qué hace | Dónde |
|---|---|---|
| Nginx `limit_req` / `limit_conn` | Tope **global** por IP: API general 20 req/s (ráfaga 40); login/registro 10/min; crear pedidos y comprobantes 30/min; 150 conexiones simultáneas por IP. Exceso → 429 | `deploy/nginx/origen.conf` |
| Nginx estáticos | El frontend (`/assets`, `/media`) se sirve sin pasar por Node, con caché larga | Ídem |
| Keep-alive Nginx → Node | Reutiliza conexiones TCP hacia la API | `upstream origen_api` |
| Micro-caché | Las lecturas públicas idénticas (carta, configuración, páginas, promociones) se sirven desde memoria 10 s. **Sin estampida**: si 1000 peticiones iguales llegan juntas, solo una consulta la BD | `backend/src/middleware/microCache.js` |
| Invalidación | Cualquier cambio del personal vacía la caché al instante; una lectura iniciada antes del cambio no guarda datos viejos | `backend/src/app.js` |
| Multiproceso | `WEB_CONCURRENCY=N` lanza N procesos de Node (uno por núcleo); si uno cae, se reemplaza | `backend/src/cluster.js` |
| Límites por acción | Login, pedidos, seguimiento, subidas y reportes con límites propios: por IP, por cliente (pedidos) y por intentos fallidos (ver abajo) | `backend/src/middleware/rateLimits.js` |
| Pool de BD | `DB_POOL_MAX` conexiones por proceso; tiempo máximo por consulta (`DB_STATEMENT_TIMEOUT_MS`) | `backend/src/config/db.js` |
| **Cola de trabajos** | Los reportes PDF/Excel se generan en un **proceso aparte** (cola en PostgreSQL con `FOR UPDATE SKIP LOCKED` y aviso inmediato con `LISTEN/NOTIFY`). Un Excel anual bloqueaba la API 1,1–1,6 s y un PDF grande usaba 7–11 s de CPU: ahora la API responde en milisegundos mientras tanto. Dos pedidos iguales en curso comparten el mismo trabajo; si el proceso cae, el trabajo vuelve a la cola. Con `JOBS_WORKER=on-demand` el proceso se enciende al pedir un reporte y se apaga al terminar, para bases que se duermen sin uso | `backend/src/jobs/`, `services/jobService.js` |
| Peticiones duplicadas | El navegador comparte las lecturas idénticas en curso y recuerda 20 s las públicas: la primera visita al inicio hace 7 llamadas, y volver a él antes de 20 s, 1 (medido el 2026-12-24) | `frontend/src/services/api.ts` |
| Memoria del panel | Los cálculos lentos del dashboard (proyección, inventario, días) se recuerdan 5 min y el resumen 30 s | `services/analyticsService.js` |

## Configuración recomendada

| Servidor | `WEB_CONCURRENCY` | `DB_POOL_MAX` | Conexiones totales | `max_connections` de PostgreSQL |
|---|---|---|---|---|
| VPS 1 vCPU | 1 | 10 | 10 | 100 (por defecto) |
| VPS 2 vCPU | 2 | 10 | 20 | 100 |
| VPS 4 vCPU | 4 | 10 | 40 | 100 |

Regla: `WEB_CONCURRENCY × DB_POOL_MAX` **+ `JOBS_DB_POOL_MAX` (3) + 1** (aviso de la cola) debe quedar **bien por
debajo** de `max_connections`, dejando margen para backups y administración. En una base gestionada con pocas conexiones (planes pequeños suelen
permitir 20–25), baja `DB_POOL_MAX` a 5.

## Límites por IP: una IP no es una persona

Todos los celulares conectados al **Wi-Fi del local** salen a internet por la misma IP pública, y en Bolivia
muchas redes móviles también la comparten (CGNAT). La prueba de carga lo midió (fase "wifi", 2026-11-15):
con 25 clientes pidiendo desde las mesas, los límites anteriores, solo por IP, bloqueaban **262 de 562
peticiones y 22 de 28 pedidos**. Desde la versión 2.5:

| Acción | Límite | Por qué |
|---|---|---|
| API en general | 1200/min por IP (`RATE_LIMIT_GENERAL_PER_MIN`) | Alcanza para ~70 personas navegando en el mismo Wi-Fi; igual que el tope de Nginx (20/s) |
| Crear pedido | 10 cada 10 min **por cliente** (IP + teléfono) y 60 por IP (`RATE_LIMIT_ORDERS_PER_IP`) | Un local lleno puede pedir a la vez; un mismo cliente no puede inundar de pedidos |
| Seguimiento del pedido | 2000 cada 10 min por IP; **intentos fallidos**: 30 | La página consulta cada 20 s (~30 veces en 10 min por cliente): alcanza para ~60 clientes esperando a la vez. Adivinar los 4 dígitos sigue limitado |
| Iniciar sesión, cambiar contraseña | 100 cada 15 min por IP; **intentos fallidos**: 20 | Más la cuenta bloqueada tras 5 fallos |
| Registro | 30 cada 15 min por IP | Frena la creación masiva de cuentas |
| Cotizar el carrito | 300 cada 10 min por IP | Cada cambio de cantidad recalcula el total en el servidor |
| Subidas y reportes | Sin cambios (30/10 min y 10/min) | Solo el personal y el comprobante QR |

Si aun así aparecen 429 legítimos en la hora pico, se sube `RATE_LIMIT_GENERAL_PER_MIN` o
`RATE_LIMIT_ORDERS_PER_IP`. Los topes de **intentos fallidos** no deben relajarse.

En Nginx (`deploy/nginx/origen.conf`) el máximo de conexiones simultáneas por IP pasó de 40 a 150 por
la misma razón: con HTTP/2 cada celular usa una conexión.

## Medición con `npm run test:load` (2026-12-24, v3.0)

| Escenario | Resultado |
|---|---|
| 1000 personas a la vez navegando y pidiendo, con el cajero y el gerente en el panel (1 proceso) | 21.585 peticiones, 0 errores, 0 bloqueos; p95 de 10 a 15 ms al navegar y 113 ms al pedir |
| 40 clientes en el Wi-Fi del local (una sola IP) | 0 bloqueos |
| 300 compras simultáneas con existencias para 200 | Exactamente 200 aceptadas, existencias en 0 |
| 50 cajas creando pedidos sin pausa, 15 s | 2.149 pedidos, 140 por segundo, 0 errores |

## Medición anterior (2026-11-15, v2.5)

| Escenario | Resultado |
|---|---|
| 1000 personas a la vez navegando y pidiendo, con el cajero y el gerente en el panel (1 proceso) | 0 errores, 0 bloqueos; lo que ve el cliente, p95 ≤ 62 ms |
| 40 clientes en el Wi-Fi del local (una sola IP) | 0 bloqueos |
| 300 compras simultáneas del mismo producto | Exactamente las que cubre el stock, nunca negativo |
| Saturación con 1 proceso / con 4 procesos | 1.700–3.200 / 4.200–4.800 peticiones por segundo |
| PostgreSQL caído 12 s | 503 inmediato y recuperación sola en < 1 s |

El detalle, los problemas encontrados y sus límites están en [PRUEBAS.md](PRUEBAS.md).

## Medición real (2026-10-23)

1000 conexiones simultáneas durante 30 s. Cada conexión repite sin pausa la mezcla de una visita:

- configuración;
- categorías;
- carta;
- destacados;
- promociones;
- populares;
- política de cookies.

Las condiciones de la medición:

- La misma máquina (Windows 11, 12 núcleos lógicos) genera la carga y ejecuta la API y la BD.
- No hay Nginx ni HTTPS.
- Los límites por IP están desactivados, porque toda la carga sale de una sola IP.

| Configuración | Peticiones/s | p50 | p99 | Errores |
|---|---|---|---|---|
| Sin caché, 1 proceso | 987 | 941 ms | 1.563 ms | 0 |
| Caché ingenua, 1 proceso (primera versión) | 1.620 | 134 ms | 5.063 ms | **440 errores 500** (estampida al arrancar) |
| Caché sin estampida, 1 proceso | 3.054 | 318 ms | 1.294 ms | 0 |
| Caché sin estampida, 4 procesos | **6.636** | **6 ms** | 466 ms | 0 |

Cómo leerlo:

- Una persona real hace una petición cada pocos segundos, no cientos.
- 1000 usuarios **simultáneos** navegando generan del orden de 200–400 peticiones por segundo.
- La configuración de 4 procesos atiende unas 15 veces eso, con la mitad de las respuestas en 6 ms.
- Con 1000 conexiones sin pausa, la latencia de 1 proceso refleja la cola: 1000 ÷ 3054 ≈ 0,33 s.

Estos números **no son una garantía para producción**. Hay que repetirlos en el servidor elegido, con
Nginx y HTTPS, desde otra máquina.

La creación de pedidos se midió aparte en el peor caso, con todos comprando el mismo producto:
~129 pedidos/s, sin stock negativo (ver [PRUEBAS.md](PRUEBAS.md)).

## Cómo repetir la prueba

```powershell
cd backend
npm run test:load                        # 300 usuarios, todas las fases (unos 5 minutos)
npm run test:load -- --users 1000        # 1000 usuarios a la vez
npm run test:load -- --workers 4         # la API con 4 procesos
npm run test:load -- --help              # todas las opciones
```

El script crea su propia base (`origen_load`, con ~46.000 pedidos de historial), arranca su propia API en el
puerto 4100 y la apaga al terminar. No toca tu base de trabajo y no acepta servidores externos. Cada usuario
simulado llega con su propia IP, así que los límites reales están activos; solo la fase "saturacion" los sube,
porque desde una sola PC no hay otra forma de encontrar el techo.

Para medir el servidor real, ejecútalo en una copia de prueba con el mismo plan, nunca en producción con
clientes.

## Si algún día no alcanza

1. Más procesos o un VPS con más núcleos (lo más barato).
2. Un CDN delante del dominio, por ejemplo el plan gratuito de Cloudflare. Sirve el frontend y absorbe ataques.
3. Varias instancias de la API detrás de un balanceador. En ese caso, para que los límites por IP y la
   caché se compartan entre servidores, añadir Redis. Hoy no hace falta: Nginx ya pone el tope global en
   un solo servidor.
