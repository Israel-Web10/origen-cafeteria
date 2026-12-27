# Despliegue en Internet: dónde, cuánto cuesta y cómo

> Precios verificados el **2026-11-15** (fuentes al final). Están en la moneda que publica cada proveedor y
> **sin impuestos ni comisiones bancarias**. Equivalencia en bolivianos con el TCO del BCB de ese día:
> **Bs 11,67 por USD**. Los de Render (servidor, base y almacenamiento) y la comisión de Stripe se volvieron a revisar el
> **2026-12-24** y son los mismos; los límites gratuitos de Neon, el **2026-12-26**. **No se contrató ningún servicio de
> pago.** Antes de pagar, vuelve a revisar los precios: cambian. El plan de costos para quienes deciden y pagan resume esta sección.

## 1. Qué hay que publicar

| Pieza | Qué es | Requisito |
|---|---|---|
| Web (tienda y panel) | Archivos estáticos (`frontend/dist`) | Cualquier hosting estático con HTTPS y regla SPA |
| API | Node.js 22+ (`backend`) | Proceso **siempre encendido**, HTTPS, variables de entorno. Incluye la cola de reportes (un proceso hijo que arranca solo) |
| Base de datos | PostgreSQL 14+ | Backups, no expuesta a Internet |
| Archivos subidos | Logo, fotos, QR, comprobantes | **Almacenamiento persistente** (disco de un VPS o bucket S3/R2) |

## 2. Opciones y costos

| Opción | Componentes | Al mes | Al año (con dominio .com) | Para quién |
|---|---|---|---|---|
| **A. Arranque** | Cloudflare Pages (gratis) + Render web 0,5 CPU (USD 7) + Neon Free + Cloudflare R2 (gratis hasta 10 GB) | **USD 7** (≈ Bs 82) | ≈ USD 94 (≈ Bs 1.100) | Piloto |
| **B. Recomendada** | Cloudflare Pages + Render web 0,5 CPU (USD 7) + Render Postgres 256 MB (USD 6 + USD 0,30/GB) + R2 | **≈ USD 13,30** (≈ Bs 155) | ≈ USD 170 (≈ Bs 1.985) | Operación real sin nadie que administre servidores |
| **C. VPS propio** | DigitalOcean, 1 CPU y 2 GB, con PostgreSQL, Nginx y disco propio | **USD 12** (≈ Bs 140) | ≈ USD 155 (≈ Bs 1.800) | Solo si quieren control total y alguien sabe Linux |

- **A** es la más barata, pero Neon Free tiene topes por proyecto: 1 GB de datos, 5 GB de tráfico y 100 horas de
  cómputo al mes (hasta 400 horas encendida en el tamaño más chico), y 6 horas de historial para restaurar. No cobra
  ni borra datos: con el espacio lleno **no deja guardar nada nuevo**, y sin horas o sin tráfico **se detiene hasta el mes
  siguiente**. Se duerme a los 5 minutos sin uso, si nada la consulta: el *health check* de Render debe apuntar a
  `/api/v1/version` (no toca la base) y hace falta `JOBS_WORKER=on-demand` (el trabajador de los reportes, siempre
  encendido, la consulta cada 2 segundos). Hay que programar un `pg_dump` propio.
- **B** incluye, en el plan Hobby de Render, restauración a un punto en el tiempo de **3 días** y 5 GB de
  tráfico al mes (después, USD 0,15 por GB). La API no se apaga sin tráfico. Con la web en Cloudflare, cada
  respuesta de la API pesa 0,5–1,8 KB. Render usa esta misma combinación en su guía de costos para pequeños
  negocios. El plan Hobby está pensado para una persona: si varias deben entrar a Render, Pro cuesta USD 25
  al mes más.
- **C** cuesta casi lo mismo que B y además **tú haces** las actualizaciones, el firewall, los respaldos y la
  vigilancia. Hetzner, que era más barato, **no acepta hoy pedidos nuevos** de sus planes de entrada.

**Para empezar, la opción B puede ir toda en Render.** Como en la vista previa de hoy, la API sirve también la web
(`SERVE_FRONTEND`) y las fotos se guardan en la base (`STORAGE_DRIVER=db`). Cuesta lo mismo y son menos cuentas que
administrar. Cloudflare Pages y R2 se agregan si crece: el plan Hobby incluye 5 GB de tráfico al mes, unas 8.000 primeras
visitas al inicio (590 KB cada una, medido el 2026-12-24).

**Recomendación:** **B**. Si un día no alcanza, el siguiente escalón de la API en Render cuesta USD 25 al mes
(1 CPU, 2 GB).

### Dominio

| Opción | Precio |
|---|---|
| `.com` en Cloudflare Registrar | ≈ USD 10,46/año, mismo precio al renovar (dato de un rastreador independiente) |
| `.com` en Porkbun | USD 11,08/año, registro y renovación (verificado el 2026-10-20) |
| `.com.bo` en NIC Bolivia | Bs 280/año (verificado el 2026-10-20) |
| `.bo` en NIC Bolivia | Bs 980/año (verificado el 2026-10-20) |

Para la marca local conviene `.com.bo`; registrar también el `.com` protege el nombre. Requisitos de NIC
Bolivia: consultar a soporte@nic.bo. **Activa la renovación automática**: si el dominio vence, la web deja
de funcionar.

### Lo que no recomendamos

| Servicio | Por qué no |
|---|---|
| Vercel Hobby | Prohíbe el uso comercial. Vercel Pro cuesta USD 20 por usuario al mes |
| Netlify para la API | No es un VPS: obligaría a reescribir la API como funciones con límite de tiempo, sin disco y con conexiones a la base que se agotan con picos. Para la web sí serviría, pero su plan gratis **pausa el sitio** si se acaban los créditos |
| Render Free (API o base) | La API se apaga sin tráfico y la base gratuita se borra a los 30 días |
| Azure | No hace falta: el proyecto usa PostgreSQL estándar. Solo si ya tienen créditos o contrato con Microsoft |

## 3. Variables de entorno de producción

Plantilla: `deploy/.env.production.example`. Se cargan en el panel del proveedor, **nunca en el repositorio**.

| Variable | Valor |
|---|---|
| `NODE_ENV` | `production` (activa HSTS y bloquea configuraciones inseguras) |
| `CLIENT_URL` | `https://www.tu-dominio.com` (la API rechaza `localhost` en producción) |
| `JWT_SECRET` | 48 bytes aleatorios, nuevos (nunca los de desarrollo) |
| `DATABASE_URL` o `DB_*` | Usuario `origen_app`, no el dueño |
| `DB_SSL` | `require` o `verify-full` en bases administradas |
| `TRUST_PROXY` | `1` detrás de Nginx o Render; `2` si además pasa por el proxy de Cloudflare. Así los límites cuentan por la IP real |
| `STORAGE_DRIVER` | `local` en VPS; `s3` en Render (+ `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL`). En Render la API **no arranca** con `local` (el disco se borra); `db` guarda las fotos en la base y sirve para empezar |
| `S3_PRIVATE_BUCKET` | Bucket **sin acceso público** para comprobantes de pago y reportes. Si falta, se usa `S3_BUCKET` y la API avisa en el log: no lo dejes así |
| `CARD_PROVIDER` | `none` (el modo `test` está bloqueado en producción) |
| `WEB_CONCURRENCY` / `DB_POOL_MAX` | 1 y 10 en Render Starter; en planes con pocas conexiones, `DB_POOL_MAX=5` |
| `JOBS_WORKER` / `JOBS_DB_POOL_MAX` | La cola de reportes corre sola junto a la API (`JOBS_DB_POOL_MAX`, por defecto 3 conexiones). `JOBS_WORKER=on-demand` la enciende solo cuando alguien pide un reporte, para bases que se duermen sin uso (Neon gratis). `JOBS_WORKER=off` solo si la ejecutas aparte con `npm run worker` |
| `DEMO_MODE` | `false` (o sin definir). `true` es **solo** para la vista previa pública (sección 9) |
| `SERVE_FRONTEND` | `../frontend/dist` si la API sirve también la web (todo en Render). Sin definir si la web va en Cloudflare Pages o Nginx |
| `ALLOW_EPHEMERAL_STORAGE` | Sin definir en el negocio real: acepta perder los archivos subidos |

`CLIENT_URL` sin barra final (`https://www.tu-dominio.com`); si la web se abre con y sin `www`, pon los dos separados
por coma. La API comprueba al arrancar que sea `https://`, que no sea `localhost` ni el dominio de ejemplo, que
`TRUST_PROXY` sea 1 o más y que una base en otra máquina use SSL: si algo falta, **no arranca** y dice por qué.

Web: si la API está en otro dominio, compila con `VITE_API_URL=https://api.tu-dominio.com/api/v1` (y, si las fotos
están en R2, `VITE_MEDIA_URL=https://media.tu-dominio.com`). Ninguna URL local queda en el código.

## 4. Opción B paso a paso (Cloudflare Pages + Render)

### 4.1 Base de datos (Render Postgres)

1. Crea un PostgreSQL 16 o 17 en la **misma región** que la API.
2. Copia la `DATABASE_URL` **interna** y usa `DB_SSL=require`.
3. Mínimo privilegio: si el proveedor lo permite, aplica `database/roles.sql` (dueño / app / backup). Si solo
   entrega un usuario, úsalo y deja anotada esa limitación en el acta de entrega.

### 4.2 API (Render Web Service)

| Campo | Valor |
|---|---|
| Root directory | `backend` |
| Build command | `npm ci --omit=dev` |
| Pre-deploy command | `node scripts/migrate.js && node scripts/seed-reference.js` (con el usuario dueño: `DB_USER`/`DATABASE_URL` de `origen_owner` si aplicaste los roles) |
| Start command | `npm start` (arranca `src/cluster.js`) |
| Health check | `/api/v1/health` |
| Instancia | Starter o superior (de pago, siempre encendida) |

Variables del punto 3, con `STORAGE_DRIVER=s3`. Después del primer despliegue crea el administrador desde la
consola de Render (*Shell*); la contraseña se pide por teclado:

```bash
npm run create-admin -- --email gerente@tu-dominio.com --name "Nombre del gerente"
```

**Nunca ejecutes `seed-dev.js` en producción**: crea usuarios y pedidos de demostración.

### 4.3 Imágenes (Cloudflare R2)

Bucket `origen-media` con un dominio público (p. ej. `media.tu-dominio.com`) que exponga solo la carpeta
`public/`; credenciales en `S3_*`. *El controlador S3 se probó con un cliente simulado: haz una prueba real
de subida y lectura antes de abrir al público.*

### 4.4 Web (Cloudflare Pages)

Raíz `frontend`, build `npm run build`, salida `dist`, variables `VITE_API_URL`, `VITE_MEDIA_URL` y `VITE_SITE_URL`
(la dirección pública de la web, p. ej. `https://www.tu-dominio.com`: con ella se genera el mapa del sitio para Google). La CSP de
`frontend/public/_headers` se completa sola con esos dominios al compilar (no hay que editarla).

### 4.5 Dominio

Apunta `www` a Pages y `api` a Render. Ambos emiten el certificado HTTPS solos.

## 5. Opción C: VPS propio

```bash
# Servidor Ubuntu 24.04 recién creado
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx postgresql certbot ufw git
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable   # 5432 NO se abre

# Código (carpeta vacía: git no clona en una carpeta con archivos)
sudo useradd -r -d /opt/origen -s /usr/sbin/nologin origen
sudo mkdir /opt/origen && sudo chown origen: /opt/origen
sudo -u origen git clone <repositorio> /opt/origen

# Roles de la base: las contraseñas se cambian en una COPIA fuera del repositorio, que luego se borra
cp /opt/origen/database/roles.sql ~/roles.sql && nano ~/roles.sql
sudo -u postgres psql -v ON_ERROR_STOP=1 < ~/roles.sql && shred -u ~/roles.sql

cd /opt/origen/backend && sudo -u origen npm ci --omit=dev
sudo -u origen cp ../deploy/.env.production.example .env      # completar
sudo -u origen env DB_USER=origen_owner DB_PASSWORD=... npm run setup
sudo -u origen npm run create-admin -- --email gerente@tu-dominio.com --name "Gerente"

cd /opt/origen/frontend && sudo -u origen npm ci && sudo -u origen env VITE_SITE_URL=https://www.tu-dominio.com npm run build
sudo mkdir -p /var/www/origen && sudo rsync -a dist/ /var/www/origen/

sudo cp /opt/origen/deploy/systemd/origen-api.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now origen-api
# HTTPS en dos pasos: primero el certificado (con el sitio por defecto de Nginx, que ya responde en el
# puerto 80) y después la configuración de ORIGEN, que lo usa. Al revés, `nginx -t` falla porque el
# certificado todavía no existe. El dominio ya debe apuntar a la IP del servidor.
sudo certbot certonly --webroot -w /var/www/html -d tu-dominio.com -d www.tu-dominio.com \
  --deploy-hook "systemctl reload nginx"
sudo cp /opt/origen/deploy/nginx/security-headers.conf /etc/nginx/snippets/origen-security-headers.conf
sudo cp /opt/origen/deploy/nginx/origen.conf /etc/nginx/sites-available/origen
sudo sed -i 's/tu-dominio\.com/MI-DOMINIO.com/g' /etc/nginx/sites-available/origen   # tu dominio real
sudo ln -s /etc/nginx/sites-available/origen /etc/nginx/sites-enabled/ && sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot renew --dry-run                                                      # la renovación funciona

# Respaldo diario (PGHOST=127.0.0.1: contraseña por TCP; sin él falla la autenticación "peer")
sudo -u origen mkdir -p /opt/origen/backups
sudo crontab -u origen -e
# 30 3 * * * PGHOST=127.0.0.1 PGUSER=origen_backup PGPASSWORD=... PGDATABASE=origen_cafeteria BACKUP_DIR=/opt/origen/backups /opt/origen/backend/scripts/backup.sh >> /opt/origen/backups/backup.log 2>&1
```

Después de cada actualización del código: respaldo, `git pull`, `npm ci --omit=dev`, migraciones con el usuario
dueño (`sudo -u origen env DB_USER=origen_owner DB_PASSWORD=... npm run migrate`), nuevo build de la web y
`sudo systemctl restart origen-api`. La API **no** migra sola al arrancar (su usuario no puede crear tablas).

En `backend/.env`, un proceso por núcleo: `WEB_CONCURRENCY=1` en un servidor de 1 CPU. Nginx limita por IP (ver
[ESCALABILIDAD.md](ESCALABILIDAD.md)). Alternativa con contenedores: `deploy/docker-compose.yml`
(*`docker build` no se pudo probar en este entorno*).

## 6. Verificación tras publicar

- [ ] `https://api.../api/v1/health` → `{"status":"ok","db":"ok"}`
- [ ] La web carga por HTTPS y redirige HTTP → HTTPS; recargar `/carta` o `/admin` no da 404
- [ ] Pedido de prueba completo (crear, cobrar en efectivo, verificar en el panel, cancelar otro)
- [ ] Subir logo y QR; comprobar que siguen ahí **después de un redeploy**
- [ ] Descargar un reporte PDF y uno Excel
- [ ] Instalar la app en un celular (exige HTTPS)
- [ ] Restaurar el primer respaldo en una base de prueba
- [ ] `curl -I https://www.tu-dominio.com` muestra HSTS y CSP

## 7. Entrega: cuentas, base de datos y respaldos

- [ ] **Las cuentas son del negocio**, no del desarrollador: hosting, base, dominio y R2, con correo y medio
      de pago del negocio y MFA activado. Confirma con el banco que la tarjeta permite pagos en el exterior.
- [ ] Base de producción **limpia**: solo migraciones, `seed-reference.js` y el administrador creado con
      `create-admin`. Sin datos de demostración.
- [ ] Usuario de la app **sin permisos de dueño**; SSL activo y base **sin acceso público abierto**.
- [ ] Contraseñas y `JWT_SECRET` nuevos, entregados en un gestor de contraseñas (nunca por chat o correo).
- [ ] Zona horaria del negocio en *Configuración* (`America/La_Paz`).
- [ ] Backups automáticos del proveedor activos, más una **copia propia fuera del proveedor**
      (`backend/scripts/backup.sh`, con SHA-256).
- [ ] **Restauración probada** antes de abrir al público (`scripts/restore.*`): un backup que nunca se
      restauró no está comprobado.
- [ ] Monitor externo de `/api/v1/health` con aviso al responsable, y **alertas de facturación** en cada proveedor.

## 8. Logs y rollback

- La API escribe un JSON por línea (`journalctl -u origen-api -f` o el panel del proveedor). No registra
  contraseñas, tokens, comprobantes ni la query string.
- **Rollback:** vuelve al commit anterior y redespliega (en Render y Pages, *Redeploy* de la versión anterior).
  Las migraciones solo agregan cambios; si una nueva causó el problema, restaura el respaldo tomado **antes**
  de desplegar (ver [BASE-DE-DATOS.md](BASE-DE-DATOS.md)). Antes de cada actualización: respaldo.

## 9. Vista previa pública gratuita (subdominio `onrender.com`)

Para **mostrar** la web antes de contratar nada: una copia con datos de ejemplo, en una dirección como
`https://origen-cafeteria-preview.onrender.com`. No es la instalación del negocio.

**Qué incluye `render.yaml`** (raíz del repositorio):

- Un servicio web gratuito que compila la web y la sirve **desde la propia API** (`SERVE_FRONTEND`). La base es un
  PostgreSQL gratuito de Neon, que no vence: su dirección se pega en Render, en `NEON_DATABASE_URL`.
- Al arrancar (`backend/scripts/preview-start.js`): migraciones, datos de referencia, catálogo y ~60 días de
  pedidos **simulados**, fechas puestas al día, y el administrador si diste `ADMIN_EMAIL`.
- `DEMO_MODE=true`: el login muestra **"Entrar como gerente (demostración)"**, una sesión de 2 horas de **solo
  lectura** (el servidor rechaza cualquier cambio; sí deja generar reportes). La web pública muestra un aviso de
  que los datos son de ejemplo.
- Ninguna contraseña en el repositorio: `JWT_SECRET` y `ADMIN_PASSWORD` los genera Render (se ven en
  *Environment* del servicio). Las cuentas de prueba de `seed-dev.js` **no** se crean (`--preview`).

**Cómo publicarla** (plan gratuito):

1. Sube el repositorio a GitHub.
2. En [console.neon.tech](https://console.neon.tech) crea un proyecto gratuito (no pide tarjeta) en **AWS US East 1
   (N. Virginia)**, la región del servicio de Render, y copia la dirección de conexión (*Connect*). Es una clave: va solo
   en Render, nunca en el repositorio. La base que trae el proyecto ordena mal los acentos («Éclair» sale después de la z);
   para evitarlo, crea otra desde su *SQL Editor* y usa la dirección de esa:
   `CREATE DATABASE origen TEMPLATE template0 LOCALE_PROVIDER icu ICU_LOCALE 'es' LOCALE 'C.UTF-8';`
3. En [dashboard.render.com](https://dashboard.render.com): *New → Blueprint* → elige el repositorio. Render lee
   `render.yaml` y pide `NEON_DATABASE_URL` y `ADMIN_EMAIL` (este puede quedar vacío).
4. Espera el primer build (unos minutos). La dirección aparece arriba del servicio.

Las **actualizaciones automáticas** (cada `git push` a la rama publica sola) solo funcionan si la cuenta de Render
tiene conectado GitHub (*Account Settings → Git providers*). Si el Blueprint se creó con la dirección pública del
repositorio sin esa conexión, Render no se entera de los cambios: publica con *Manual Deploy → Deploy latest commit*.

**Límites de los planes gratuitos** (revísalos antes, cambian): en Render, el servicio **se duerme** tras unos minutos
sin visitas y la primera carga siguiente tarda cerca de un minuto. Las fotos subidas se guardan en la base
(`STORAGE_DRIVER=db`), que en Neon tiene los topes de la opción A (sección 2). La base gratuita **de Render** ya no se usa:
vence a los 30 días y se borra 14 días después ([límites](https://render.com/docs/free)). Para el negocio real: opción B o
C con `DEMO_MODE=false`.

**Mover los datos a otra base.** `scripts/copy-database.js` copia todo a una base PostgreSQL **vacía** y compara las dos
(estructura, filas y contenido) antes de guardar: o queda idéntica, o no queda nada. Si la nueva ya tiene tablas, no la
toca. En la vista previa lo hace el propio arranque cuando están puestas a la vez `DATABASE_URL` (la base anterior) y
`NEON_DATABASE_URL` (la nueva); así se pasó de Render a Neon. Para otros casos:

```powershell
cd backend
$env:COPY_FROM_DATABASE_URL="<dirección de la base actual>"; $env:DATABASE_URL="<dirección de la nueva>"
node scripts/copy-database.js
```

Durante la copia nadie debe hacer cambios: lo que se guarde en la base anterior después de empezar no pasa a la nueva.

**Probarla en tu PC antes** (misma configuración, con una base vacía `origen_preview` ya creada):

```powershell
npm run build --prefix frontend
cd backend
$env:NODE_ENV="production"; $env:DEMO_MODE="true"; $env:SERVE_FRONTEND="../frontend/dist"; $env:TRUST_PROXY="1"
$env:CLIENT_URL="https://vista-previa.example"; $env:DB_NAME="origen_preview"; $env:PORT="4100"
npm run preview      # luego abre http://localhost:4100
```

## 10. Aparecer en Google

Nadie puede garantizar el primer lugar. Lo que sí depende de ustedes:

1. **Dominio propio** y la web compilada con `VITE_SITE_URL`: así se generan `robots.txt` (deja fuera el panel, el
   carrito, los pedidos y las cuentas) y `sitemap.xml` con las páginas públicas.
2. **Perfil de Empresa de Google** (gratis, [business.google.com](https://business.google.com)): es lo que pone a
   la cafetería en Google Maps y en búsquedas como "cafetería cerca". Google verifica que el local existe. Usar
   siempre el mismo nombre completo ("ORIGEN Chocolates y Cafés"), dirección y teléfono que en la web.
3. **Google Search Console** ([search.google.com/search-console](https://search.google.com/search-console)):
   verificar el dominio y enviar `https://www.tu-dominio.com/sitemap.xml`. Ahí se ve qué búsquedas traen visitas.
4. **Reseñas y fotos reales** del local en el Perfil de Empresa.

Buscando el nombre completo y la ciudad, la web suele aparecer en días o semanas. Para búsquedas genéricas
("cafetería en La Paz") cuentan la distancia, las reseñas y la popularidad.

La **vista previa** (`DEMO_MODE=true`) responde a Google que **no** la indexe (`robots.txt` con `Disallow: /` y
la cabecera `X-Robots-Tag: noindex`): sus datos son de ejemplo y no deben confundirse con la cafetería real.

## 11. Publicar en Vercel

La web va como archivos estáticos y la API como una función (`api/index.js`), con la base en Neon. Sirve para la
vista previa en el plan gratuito. **Para vender hace falta Vercel Pro** (≈ USD 20 al mes): el plan Hobby no permite uso
comercial. La opción B de esta guía sigue siendo la más económica para el negocio real.

| Variable en Vercel | Vista previa | Negocio real |
|---|---|---|
| `DATABASE_URL` | la pone la integración de Neon | igual |
| `JWT_SECRET`, `CRON_SECRET`, `DATA_ENCRYPTION_KEY` | aleatorias | aleatorias y distintas |
| `DEMO_MODE` | `true` | no ponerla |
| `CARD_PROVIDER` | `test` | `stripe` + `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` |
| `CLIENT_URL` | no hace falta | el dominio, con `https://` |

Publicar: `npx vercel deploy --prod`. `scripts/vercel-build.mjs` compila la web, crea o actualiza las tablas y, solo en
la vista previa, carga datos de ejemplo. Las fotos subidas se guardan en la base (`STORAGE_DRIVER=db`). Cada día una
tarea borra lo vencido (`/api/v1/cron/daily`, protegida con `CRON_SECRET`).

## 12. ¿Y GoDaddy?

| A favor | En contra |
|---|---|
| Dominio, correo y soporte telefónico en un solo lugar | Su base de datos incluida es MySQL; esta web usa PostgreSQL |
| Ya ofrece Node.js 22 en sus planes de hosting | Habría que contratar la base aparte o un VPS y administrarlo |
| Fácil para una web informativa o WordPress | El precio de renovación suele ser mayor que el del primer año |

**Conclusión:** sirve para comprar el dominio y el correo. Para esta web conviene Render + Cloudflare o Vercel Pro.
Fuentes: [Node.js en GoDaddy](https://www.godaddy.com/en-ca/hosting/nodejs),
[preguntas frecuentes](https://www.godaddy.com/en-ca/help/godaddy-nodejs-hosting-faq-42915),
[condiciones de Vercel](https://vercel.com/legal/terms), [precios de Vercel](https://vercel.com/pricing) (2026-12-22).

## Fuentes (consultadas el 2026-11-15)

- Render: [precios](https://render.com/pricing.md), [costos para pequeños negocios](https://render.com/articles/how-much-does-cloud-application-hosting-cost-for-small-businesses),
  [respaldos y PITR](https://render.com/docs/postgresql-backups), [análisis de mediados de 2026](https://jwatte.com/blog/render-com-platform-review/)
- Cloudflare Pages: [límites oficiales](https://developers.cloudflare.com/pages/platform/limits),
  [comparativa abril 2026](https://hostfleet.pages.dev/cf-pages-vs-vercel-vs-netlify-2026/)
- Cloudflare R2: [precios oficiales](https://developers.cloudflare.com/r2/pricing/)
- Neon (2026-12-26): [precios](https://neon.com/pricing), [planes y límites](https://neon.com/docs/introduction/plans)
- VPS: [DigitalOcean, precios](https://www.digitalocean.com/pricing/droplets);
  [Hetzner, planes](https://www.hetzner.com/cloud/regular-performance/) ("currently unavailable" el 15-11-2026)
- Dominios: [Cloudflare .com](https://domainoffer.net/tld/com/cloudflare), [Porkbun](https://porkbun.com/products/domains), [NIC Bolivia](https://nic.bo/)
- Netlify: [precios abril 2026](https://www.netlify.com/changelog/2026-04-14-pricing-updates-april-2026/),
  [límites de funciones](https://answers.netlify.com/t/support-guide-why-is-my-function-timing-out/71689/1)
- Tipo de cambio: [BCB, tabla de cotizaciones del 15-11-2026](https://www.bcb.gob.bo/librerias/indicadores/otras/ultimo.php)
