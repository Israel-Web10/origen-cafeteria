# Ejecutar ORIGEN en tu PC con Visual Studio Code (Windows)

Tres comandos, en este orden. Todo se escribe en la terminal de VS Code, **desde la carpeta
`origen-cafeteria`** (no dentro de `backend` ni de `frontend`).

## 0. Requisitos (una sola vez)

| Programa | Cómo comprobarlo | Dónde conseguirlo |
|---|---|---|
| Node.js 20 o superior | `node -v` | https://nodejs.org (versión LTS) |
| PostgreSQL 14 o superior, **encendido** | Servicios de Windows → `postgresql-x64-17` → "En ejecución" | https://www.postgresql.org/download/windows/ |
| La contraseña del usuario `postgres` | La elegiste al instalar PostgreSQL | — |
| Visual Studio Code | — | https://code.visualstudio.com |

## 1. Abrir el proyecto

VS Code → **Archivo → Abrir carpeta…** → elige `origen-cafeteria`.
Abre una terminal: **Terminal → Nueva terminal** (Ctrl + ñ).

Si es una PC nueva:

```powershell
git clone https://github.com/Israel-Web10/origen-cafeteria.git
cd origen-cafeteria
git checkout modernizacion-origen
code .
```

## 2. Instalar (una sola vez, o cuando algo falle)

```powershell
npm run setup
```

El asistente hace todo:

1. Instala las dependencias del backend y del frontend.
2. Crea `backend\.env` y genera el secreto `JWT_SECRET`.
3. Prueba la conexión a PostgreSQL. Si el usuario no existe o la contraseña no coincide, te pregunta si
   quieres usar el usuario `postgres` y te pide su contraseña (no se ve al escribir; es normal).
4. Crea la base `origen_cafeteria`, sus tablas y los textos legales.
5. Pregunta si quieres **datos de demostración**: 19 productos con fotos, dos meses de pedidos simulados y
   cuentas de prueba `@origen.dev`. Responde **S** para practicar o presentar.

## 3. Arrancar (cada día)

```powershell
npm run dev
```

Arranca la API y la web juntas. Cuando veas **"✔ Listo"**, abre:

- Web: http://localhost:5173
- Panel del gerente: http://localhost:5173/login (las cuentas de prueba están en
  `backend\scripts\seed-dev.js`, línea 8)

**Ctrl + C** detiene las dos.

También puedes usar el menú, sin escribir: **Terminal → Ejecutar tarea… → "ORIGEN: iniciar web y API"**
(o **Ctrl + Shift + B**).

## 4. Si algo falla

```powershell
npm run doctor
```

Revisa todo **sin cambiar nada** y te dice qué falta.

| Mensaje | Qué hacer |
|---|---|
| `JWT_SECRET vacío o corto` | `npm run setup` (lo genera) |
| `PostgreSQL rechazó el usuario…` | `npm run setup` y acepta usar el usuario `postgres` |
| `PostgreSQL no responde en localhost:5432` | Enciende el servicio: Servicios de Windows → `postgresql-x64-17` → Iniciar |
| `Faltan las tablas` | `npm run setup` |
| `EADDRINUSE :4000` o `:5173` | Ya hay otra copia abierta: ciérrala (Ctrl + C en su terminal) o reinicia VS Code |
| `npm` no se reconoce | Reinstala Node.js y **reinicia VS Code** |
| La web abre pero sin productos | La API no arrancó: mira las líneas `[api]` en la terminal |

## 4.1 Otras dudas frecuentes

| Lo que ves | Qué significa |
|---|---|
| La web casi no tiene animaciones y la consola dice *"Reduced Motion enabled"* | Windows tiene las animaciones apagadas y la web lo respeta. Para verlas: **Configuración → Accesibilidad → Efectos visuales → Efectos de animación: Activado**, y recarga la página |
| El panel no muestra ventas en el mes actual | Los datos de demostración terminan el día en que los creaste. `npm run demo:refresh` los pone al día (solo desarrollo) |
| "Instalar app" no funciona en el celular | La instalación exige `https://`. Abriendo la PC por su IP (`http://192.168…`) el navegador no lo permite: pruébalo en la web publicada |
| VS Code: *No se puede cargar el esquema desde schemastore.org* | El editor no pudo descargar la ayuda de autocompletado (sin internet en ese momento). No afecta al proyecto |
| *"Banner not shown: beforeinstallpromptevent.preventDefault()"* en la consola | Es informativo: la web oculta el aviso propio del navegador para usar su botón "Instalar app" |

## 5. Comprobar la calidad del proyecto

```powershell
npm test   # pruebas del backend + compilación del frontend
```

Las pruebas del backend usan una base aparte cuyo nombre termina en `_test` y que se borra en cada
ejecución. Créala una vez:

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -c "CREATE DATABASE origen_test"
```

¿Aguanta muchos usuarios a la vez? Cierra `npm run dev` y ejecuta (tarda unos 5 minutos):

```powershell
cd backend
npm run test:load                    # 300 usuarios; con --users 1000 prueba 1000
```

Crea su propia base (`origen_load`) y su propia API, así que no toca tus datos. Al final muestra una tabla por
fase y ✔ o ✖ en cada comprobación. Detalles en [ESCALABILIDAD.md](ESCALABILIDAD.md).

## 6. Producción (no en tu PC)

En un servidor real **no** se usa el usuario `postgres` ni los datos de demostración. Se crean usuarios
con permisos mínimos (`database/roles.sql`) y el primer administrador con `npm run create-admin`. Ver
[DESPLIEGUE.md](DESPLIEGUE.md) y [DESPLIEGUE-VERCEL.md](DESPLIEGUE-VERCEL.md).
