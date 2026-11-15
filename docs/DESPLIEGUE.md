# Despliegue en Internet: dónde, cuánto cuesta y cómo

> Precios verificados el **2026-11-15** (fuentes al final). Están en la moneda que publica cada proveedor y
> **sin impuestos ni comisiones bancarias**. Equivalencia en bolivianos con el TCO del BCB de ese día:
> **Bs 11,67 por USD**. **No se contrató ni activó ningún servicio.** Antes de pagar, vuelve a revisar los
> precios: cambian. El plan de costos para quienes deciden y pagan resume esta sección.

## 1. Qué hay que publicar

| Pieza | Qué es | Requisito |
|---|---|---|
| Web (tienda y panel) | Archivos estáticos (`frontend/dist`) | Cualquier hosting estático con HTTPS y regla SPA |
| API | Node.js 20+ (`backend`) | Proceso **siempre encendido**, HTTPS, variables de entorno |
| Base de datos | PostgreSQL 14+ | Backups, no expuesta a Internet |
| Archivos subidos | Logo, fotos, QR, comprobantes | **Almacenamiento persistente** (disco de un VPS o bucket S3/R2) |

## 2. Opciones y costos

| Opción | Componentes | Al mes | Al año (con dominio .com) | Para quién |
|---|---|---|---|---|
| **A. Arranque** | Cloudflare Pages (gratis) + Render web 0,5 CPU (USD 7) + Neon Free + Cloudflare R2 (gratis hasta 10 GB) | **USD 7** (≈ Bs 82) | ≈ USD 94 (≈ Bs 1.100) | Piloto |
| **B. Recomendada** | Cloudflare Pages + Render web 0,5 CPU (USD 7) + Render Postgres 256 MB (USD 6 + USD 0,30/GB) + R2 | **≈ USD 13,30** (≈ Bs 155) | ≈ USD 170 (≈ Bs 1.985) | Operación real sin nadie que administre servidores |
| **C. VPS propio** | DigitalOcean, 1 CPU y 2 GB, con PostgreSQL, Nginx y disco propio | **USD 12** (≈ Bs 140) | ≈ USD 155 (≈ Bs 1.800) | Solo si quieren control total y alguien sabe Linux |

- **A** es la más barata, pero Neon Free tiene topes: 1 GB de datos, 100 horas de cómputo al mes y 6 horas
  de historial para restaurar; al pasarse **bloquea escrituras** en vez de cobrar. El *health check* de
  Render debe apuntar a `/api/v1/version` (no toca la base), o la base nunca se duerme y las horas se acaban
  a mitad de mes. Hay que programar un `pg_dump` propio.
- **B** incluye, en el plan Hobby de Render, restauración a un punto en el tiempo de **3 días** y 5 GB de
  tráfico al mes (después, USD 0,15 por GB). La API no se apaga sin tráfico. Con la web en Cloudflare, cada
  respuesta de la API pesa 0,5–1,8 KB. Render usa esta misma combinación en su guía de costos para pequeños
  negocios. El plan Hobby está pensado para una persona: si varias deben entrar a Render, Pro cuesta USD 25
  al mes más.
- **C** cuesta casi lo mismo que B y además **tú haces** las actualizaciones, el firewall, los respaldos y la
  vigilancia. Hetzner, que era más barato, **no acepta hoy pedidos nuevos** de sus planes de entrada.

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
| `STORAGE_DRIVER` | `local` en VPS; `s3` en Render (+ `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL`) |
| `CARD_PROVIDER` | `none` (el modo `test` está bloqueado en producción) |
| `WEB_CONCURRENCY` / `DB_POOL_MAX` | 1 y 10 en Render Starter; en planes con pocas conexiones, `DB_POOL_MAX=5` |

Web: si la API está en otro dominio, compila con `VITE_API_URL=https://api.tu-dominio.com/api/v1`. Ninguna
URL local queda en el código.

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
| Pre-deploy command | `node scripts/migrate.js && node scripts/seed-reference.js` |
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

Raíz `frontend`, build `npm run build`, salida `dist`, variable `VITE_API_URL`. Edita
`frontend/public/_headers` con tus dominios (CSP; añade el dominio de R2 a `img-src`).

### 4.5 Dominio

Apunta `www` a Pages y `api` a Render. Ambos emiten el certificado HTTPS solos.

## 5. Opción C: VPS propio

```bash
# Servidor Ubuntu 24.04 recién creado
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx postgresql certbot python3-certbot-nginx ufw
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt install -y nodejs
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable   # 5432 NO se abre

# Código
sudo useradd -r -m -d /opt/origen origen
sudo -u origen git clone <repositorio> /opt/origen
sudo -u postgres psql -f /opt/origen/database/roles.sql      # tras cambiar contraseñas

cd /opt/origen/backend && sudo -u origen npm ci --omit=dev
sudo -u origen cp ../deploy/.env.production.example .env      # completar
sudo -u origen env DB_USER=origen_owner DB_PASSWORD=... npm run setup
sudo -u origen npm run create-admin -- --email gerente@tu-dominio.com --name "Gerente"

cd /opt/origen/frontend && sudo -u origen npm ci && sudo -u origen npm run build
sudo mkdir -p /var/www/origen && sudo rsync -a dist/ /var/www/origen/

sudo cp /opt/origen/deploy/systemd/origen-api.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now origen-api
sudo cp /opt/origen/deploy/nginx/security-headers.conf /etc/nginx/snippets/origen-security-headers.conf
sudo cp /opt/origen/deploy/nginx/origen.conf /etc/nginx/sites-available/origen   # editar dominio
sudo ln -s /etc/nginx/sites-available/origen /etc/nginx/sites-enabled/
sudo certbot --nginx -d tu-dominio.com -d www.tu-dominio.com                     # HTTPS gratuito
sudo nginx -t && sudo systemctl reload nginx

# Respaldo diario
sudo -u origen crontab -e
# 30 3 * * * PGUSER=origen_backup PGPASSWORD=... PGDATABASE=origen_cafeteria BACKUP_DIR=/opt/origen/backups /opt/origen/backend/scripts/backup.sh
```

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

## Fuentes (consultadas el 2026-11-15)

- Render: [precios](https://render.com/pricing.md), [costos para pequeños negocios](https://render.com/articles/how-much-does-cloud-application-hosting-cost-for-small-businesses),
  [respaldos y PITR](https://render.com/docs/postgresql-backups), [análisis de mediados de 2026](https://jwatte.com/blog/render-com-platform-review/)
- Cloudflare Pages: [límites oficiales](https://developers.cloudflare.com/pages/platform/limits),
  [comparativa abril 2026](https://hostfleet.pages.dev/cf-pages-vs-vercel-vs-netlify-2026/)
- Cloudflare R2: [precios oficiales](https://developers.cloudflare.com/r2/pricing/)
- Neon: [límites del plan gratuito](https://neon.com/faqs/free-plan-limits-and-quotas)
- VPS: [DigitalOcean, precios](https://www.digitalocean.com/pricing/droplets);
  [Hetzner, planes](https://www.hetzner.com/cloud/regular-performance/) ("currently unavailable" el 15-11-2026)
- Dominios: [Cloudflare .com](https://domainoffer.net/tld/com/cloudflare), [Porkbun](https://porkbun.com/products/domains), [NIC Bolivia](https://nic.bo/)
- Netlify: [precios abril 2026](https://www.netlify.com/changelog/2026-04-14-pricing-updates-april-2026/),
  [límites de funciones](https://answers.netlify.com/t/support-guide-why-is-my-function-timing-out/71689/1)
- Tipo de cambio: [BCB, tabla de cotizaciones del 15-11-2026](https://www.bcb.gob.bo/librerias/indicadores/otras/ultimo.php)
