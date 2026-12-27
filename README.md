# ORIGEN — Plataforma de pedidos para cafetería

Web de pedidos con experiencia inmersiva, panel de gestión, inventario con recetas,
analítica, impuestos de Canadá, factura en PDF, pagos con tarjeta (Stripe), Interac y efectivo, chat de ayuda y buzón.
Precios en dólares canadienses. Español, inglés y francés. Guía para vender en Canadá: [docs/CANADA.md](docs/CANADA.md).

> **Estado:** listo para un piloto controlado. Antes de operar con clientes reales revisa
> la [lista de producción](docs/INFORME-FINAL.md#lista-de-comprobación-para-producción):
> hay puntos que dependen del negocio (textos legales revisados, número de GST/HST, cuenta de Stripe, dominio, hosting).

## Qué incluye

| Área | Resumen |
|---|---|
| Cliente | Tres diseños completos que el gerente elige o programa por fechas: **elegante**, cuya portada es la envoltura de una tableta de chocolate en 3D y donde cada categoría tiene un objeto en 3D que se gira con la mano; **original**, con la tableta que se abre y se parte al bajar, y **anime de los 80**, con ilustraciones propias por capas. En los tres, un osito acompaña el inicio de sesión (todo queda quieto con movimiento reducido); carta con búsqueda/filtros/orden, detalle con variantes, carrito lateral, checkout con totales calculados por el servidor, seguimiento seguro, historial, perfil con descarga/eliminación de datos |
| Pagos | Tarjeta con Stripe confirmada por aviso firmado; Interac e-Transfer con referencia y verificación del personal; datáfono y efectivo (redondeo a 5 centavos). Simulador de tarjeta solo en pruebas y vista previa |
| Panel | Dashboard profesional (franja de ventas con meta y comparación, actividad en vivo, mapa de calor día×hora, mezcla de pagos, indicadores con mini-gráficos; periodos diario→anual, comparación hasta la fecha, media móvil, anomalías, ABC, proyección marcada como estimación), pedidos, pagos, productos/variantes/recetas, categorías, promociones, inventario (insumos, movimientos inmutables, alertas, proveedores), reportes PDF/Excel, clientes, imágenes, contenido editable con borrador y publicación, monedas y tipos de cambio manuales, configuración, usuarios/roles, auditoría; **Presentación** del proyecto (diapositivas a pantalla completa) y **Arquitectura** con modelo 3D interactivo y diagramas UML |
| Rendimiento | Cola de trabajos para reportes pesados (proceso aparte), peticiones duplicadas compartidas, micro-caché, multiproceso; probado con 1000 usuarios a la vez |
| Seguridad | Roles CLIENTE / GERENTE / ADMINISTRADOR verificados en backend, JWT revocable, bloqueo por intentos, rate limiting, validación estricta (zod), subida de archivos validada por firma binaria, comprobantes privados, Helmet/CSP, idempotencia, SQL parametrizado |
| Datos | PostgreSQL 17, migraciones versionadas, importes en centavos enteros, zona horaria del negocio, backups/restauración probados |

## Tecnologías

| Capa | Stack |
|---|---|
| Frontend | React 18, TypeScript, Vite 6, React Router 7, Tailwind CSS 3, framer-motion, GSAP ScrollTrigger, Lenis, three.js (3D), MapLibre, i18next |
| Backend | Node.js 22+, Express 4, zod, pg, PDFKit, ExcelJS, helmet, express-rate-limit |
| Base de datos | PostgreSQL 17 (compatible 14+) |
| Pruebas | node:test + supertest (backend), comprobación de i18n, lint, build |

## Inicio rápido (desarrollo)

Requisitos: Node 22+, PostgreSQL 14+ instalado y encendido. Desde la carpeta del proyecto:

```bash
npm run setup     # instala todo, crea backend/.env, la base, las tablas y (si quieres) datos de demostración
npm run dev       # arranca API y web juntas → http://localhost:5173
npm run doctor    # si algo falla: revisa y explica qué falta, sin cambiar nada
```

`setup` es un asistente: si el usuario de la base no existe o la contraseña no coincide, ofrece usar el
usuario `postgres` de tu instalación y te pide su contraseña (no se muestra en pantalla). En VS Code también
están como tareas: *Terminal → Ejecutar tarea… → ORIGEN: …*

Cuentas de prueba (solo desarrollo, definidas en `backend/scripts/seed-dev.js`): administrador,
gerente y cliente con correos `@origen.dev`. En producción se crea el primer administrador con
`npm run create-admin` (sin contraseñas predeterminadas).

Guía paso a paso para personas no técnicas: **[docs/GUIA-VSCODE.md](docs/GUIA-VSCODE.md)**.

## Comandos útiles

| Dónde | Comando | Qué hace |
|---|---|---|
| backend | `npm test` | 87 pruebas (unitarias + integración HTTP contra una base `_test`) |
| backend | `npm run preview` | Arranque de la vista previa pública (solo con `DEMO_MODE=true`; ver [DESPLIEGUE.md](docs/DESPLIEGUE.md) §9) |
| backend | `npm run test:load` | Prueba de carga: 300–1000 usuarios a la vez, con base y API propias |
| backend | `npm run lint` | ESLint |
| backend | `npm run migrate:status` | Estado de migraciones |
| backend | `npm run create-admin -- --email ...` | Primer administrador de producción |
| backend | `scripts/backup.ps1` / `backup.sh` | Respaldo con verificación y rotación |
| backend | `node scripts/copy-database.js` | Mudar los datos a otra base vacía y comprobar la copia ([DESPLIEGUE.md](docs/DESPLIEGUE.md) §9) |
| frontend | `npm run build` | Verifica traducciones + TypeScript + build |
| frontend | `npm run lint` / `check:i18n` | ESLint / integridad de es-en-fr |
| frontend | `blender -b -P scripts/blender/taza.py -- public/media/elegante/objetos` | Rehacer un objeto en 3D del estilo elegante (hay un guion por objeto; hace falta Blender 5.2) |

## Documentación

| Documento | Contenido |
|---|---|
| [docs/AUDITORIA.md](docs/AUDITORIA.md) | Fase 1: diagnóstico del proyecto original |
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) | Fase 2: decisiones técnicas y su justificación |
| [docs/GUIA-VSCODE.md](docs/GUIA-VSCODE.md) | Ejecutar web y base de datos desde Visual Studio Code, comando por comando |
| [docs/BASE-DE-DATOS.md](docs/BASE-DE-DATOS.md) | Esquema, roles, migraciones, backups, restauración, actualización |
| [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md) | Dónde publicar y cuánto cuesta, paso a paso, entrega de la base, rollback y **vista previa pública gratuita** (`render.yaml`) |
| [docs/SEGURIDAD.md](docs/SEGURIDAD.md) | Riesgos, medidas aplicadas y riesgos residuales |
| [docs/PRUEBAS.md](docs/PRUEBAS.md) | Pruebas ejecutadas y resultados reales (incluida carga) |
| [docs/API.md](docs/API.md) | Referencia de endpoints |
| [docs/LEGAL.md](docs/LEGAL.md) | Privacidad, cookies, consumo y facturación: qué revisar con profesionales |
| [docs/RECURSOS-Y-LICENCIAS.md](docs/RECURSOS-Y-LICENCIAS.md) | Imágenes, videos y dependencias: origen y licencias |
| [docs/MANUAL-GERENTE.md](docs/MANUAL-GERENTE.md) | Uso diario del panel |
| [docs/ESCALABILIDAD.md](docs/ESCALABILIDAD.md) | Caché, multiproceso, límites por IP y prueba con 1000 usuarios |
| [docs/IA-Y-COSTOS.md](docs/IA-Y-COSTOS.md) | Claves seguras, cómo evitar facturas por APIs y si conviene IA en el panel |
| [CHANGELOG.md](CHANGELOG.md) | Versiones y cambios (versionado semántico, API `/api/v1`) |
| [docs/diagramas/](docs/diagramas/) | Diagramas UML (casos de uso, actividades, secuencia, estados, clases, ER, componentes, despliegue) |
| [docs/INFORME-FINAL.md](docs/INFORME-FINAL.md) | Informe por fases y lista de producción |
| [docs/investigacion/](docs/investigacion/) | Investigación de apoyo: pagos, tipo de cambio y marco legal en Bolivia |
