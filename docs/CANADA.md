# Vender en Canadá: impuestos, pagos, reglas y filial

Consultado el **2026-12-22**. Es una guía para preparar la reunión con el contador y el abogado, no un consejo legal
ni fiscal: ellos confirman cada punto antes de abrir.

Lo que hoy es **ejemplo** en la web y hay que reemplazar: ciudad (Toronto), dirección, teléfono, número de GST/HST
(`000000000 RT0001`), precios, costos de envío, correo de Interac y foto del local.

## 1. Qué pedirle al gerente antes de abrir

**Empresa e impuestos**

- [ ] Nombre legal, dirección real y provincia donde opera. De la provincia dependen los impuestos.
- [ ] Constitución o registro de la empresa en Canadá y su Business Number.
- [ ] Número de GST/HST. Si vende en Quebec, también el de QST; en BC, Saskatchewan y Manitoba, consultar el provincial.
- [ ] Un contador canadiense que confirme qué productos van gravados, cuáles a tasa 0 % y cada cuánto se declara.
- [ ] Quién aparta el impuesto cobrado y en qué cuenta.

**Dinero**

- [ ] Cuenta bancaria canadiense **a nombre de la empresa**, no de una persona.
- [ ] Cuenta de Stripe de la empresa, creada y verificada por su representante legal.
- [ ] Correo de Interac registrado en ese banco, con depósito automático si se puede.
- [ ] Quién puede devolver dinero, hasta cuánto y en cuántos días.

**Alimentos**

- [ ] Permisos sanitarios del local (los da la ciudad o la provincia).
- [ ] Si importa el chocolate o lo envía a otra provincia: licencia SFC de la CFIA y registros de trazabilidad.
- [ ] Ficha de cada producto: ingredientes, alérgenos, peso neto, origen, fecha de caducidad y lote.
- [ ] Etiquetas en inglés y francés, con la leche, la soya, las nueces y el maní bien declarados.

**Documentos y personas**

- [ ] Política de cambios y devoluciones, privacidad y términos revisados por un abogado.
- [ ] Persona responsable de la privacidad y su correo.
- [ ] Permiso escrito para usar la marca, el logo, las fotos y los textos.
- [ ] Seguro de responsabilidad por productos.
- [ ] A nombre de quién van el dominio, el alojamiento y el correo. Deben ser de la empresa.
- [ ] Un acuerdo firmado sobre el desarrollo: alcance, pagos, mantenimiento, quién responde por qué.

## 2. Impuestos: cómo funciona

1. La web calcula el impuesto según la **provincia donde se entrega** (al recoger, la del local).
2. El cliente lo paga junto con su compra. **Ese dinero no es ingreso del negocio**: se aparta.
3. La empresa resta el GST/HST que pagó en sus propias compras (los ITC).
4. Presenta la declaración y entrega la diferencia a la CRA.

El panel lo muestra en **Impuestos**: ventas sin impuesto, impuesto cobrado por provincia, una calculadora de cuánto
apartar y el reporte en Excel o PDF para el contador. La web no presenta la declaración.

| Provincia | Tasa cargada |
|---|---|
| Ontario | HST 13 % |
| Quebec | GST 5 % + QST 9,975 % |
| Alberta, Yukon, Nunavut, Territorios del Noroeste | GST 5 % |
| Columbia Británica, Manitoba | GST 5 % + 7 % provincial |
| Saskatchewan | GST 5 % + 6 % provincial |
| Nueva Escocia | HST 14 % |
| Nuevo Brunswick, Terranova y Labrador, Isla del Príncipe Eduardo | HST 15 % |

- **Cuándo registrarse:** es obligatorio al pasar de CA$30.000 en un trimestre o en cuatro seguidos. Antes es
  voluntario. Una empresa extranjera puede tener que registrarse por otras reglas.
- **Sin número no se cobra:** el panel no deja activar los impuestos si falta el número de GST/HST.
- **Chocolates y dulces** van gravados. El café en grano y el chocolate para hornear suelen ir a tasa 0 %.
- **Ontario:** la comida y bebida preparada de hasta CA$4 paga solo el 5 %. La web ya lo aplica.
- Cada pedido guarda la tasa con la que se cobró. Un cambio de tasa no altera las facturas anteriores.

**La factura.** Desde CA$100 debe llevar el número de GST/HST y el impuesto; desde CA$500, también el nombre del
comprador y la descripción. La factura en PDF incluye todo eso siempre, en español, inglés o francés.

## 3. Pagos

| Método | Cómo se confirma | Costo |
|---|---|---|
| Tarjeta, Apple Pay, Google Pay (Stripe) | Solo, con un aviso firmado de Stripe | 2,9 % + CA$0,30 por venta con tarjeta canadiense |
| Interac e-Transfer | El personal lo compara con el banco y lo confirma en Pagos | El que cobre su banco |
| Interac Débito o tarjeta en el local | El personal confirma lo que aprobó el datáfono | El del datáfono |
| Efectivo | Al recibirlo; el total se redondea a 5 centavos | Ninguno |

**Interac** es el nombre que se escucha en Canadá: es la red de débito y de transferencias entre bancos.

Conectar Stripe: `CARD_PROVIDER=stripe`, `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET` en el servidor, y el aviso
(webhook) apuntando a `https://<dominio>/api/v1/webhooks/stripe` con los eventos `checkout.session.completed`,
`checkout.session.async_payment_succeeded` y `checkout.session.async_payment_failed`. Los números de tarjeta se
escriben en la página de Stripe y nunca pasan por este servidor. Las devoluciones se piden desde Pagos y la web las envía a Stripe.

## 4. Privacidad y mensajes

- **PIPEDA:** pedir consentimiento, guardar solo lo necesario y llevar registro de cualquier filtración.
- **CASL:** no enviar promociones sin permiso previo y guardar la prueba de ese permiso. Los avisos de un pedido son otra cosa.
- **Quebec** tiene reglas propias de idioma y de privacidad. No las verificamos: consultarlas antes de vender allí.

## 5. Si la fábrica abre una filial en otro país

**Sucursal o empresa nueva.** Una *sucursal* es la misma empresa trabajando en otro país. Una *subsidiaria* es una
empresa nueva, propiedad de la primera. La subsidiaria separa las deudas y los riesgos y suele facilitar el banco y
Stripe; la sucursal es más simple, pero la casa matriz responde por todo. Lo deciden el abogado y el contador de los
dos países, también por el impuesto a las ganancias y los precios entre empresas del mismo grupo.

**En la web:** una instalación por país, con el mismo código.

| Cada país tiene lo suyo | Es común a todos |
|---|---|
| Base de datos, moneda, impuestos y numeración de facturas | Código, diseño y mejoras |
| Cuenta de Stripe y banco | Marca, logo y fotos |
| Textos legales, idiomas y zona horaria | Fichas base de los productos |
| Zonas de entrega, precios e inventario | |
| Dominio (`origen.ca`, `origen.com.bo`) | |

Así un error o un ataque en un país no toca al otro, los datos personales se quedan donde corresponde y la
contabilidad no se mezcla. El impuesto está aislado en `backend/src/services/taxService.js`: un país nuevo agrega ahí
sus tasas. Un panel con las ventas de todos los países juntos se construye después, sobre los reportes de cada uno.

## Fuentes

- Facturas y créditos: [CRA, ITC](https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/calculate-prepare-report/input-tax-credit.html)
- Alimentos básicos: [CRA 4-3](https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/4-3/basic-groceries.html);
  Ontario hasta CA$4: [CRA GI-064](https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/gi-064/harmonized-sales-tax-ontario-point-sale-rebate-on-prepared-food-beverages.html)
- Tasas 2026: [TaxTips](https://www.taxtips.ca/salestaxes/sales-tax-rates-2026.htm)
- Registro: [CRA RC4022](https://www.canada.ca/content/dam/cra-arc/formspubs/pub/rc4022/rc4022-24e.pdf);
  empresas extranjeras: [CRA RC4027](https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/rc4027/doing-business-canada-gst-hst-information-non-residents.html),
  [PwC](https://www.pwc.com/ca/en/services/tax/sales-tax-vat-trade/canadian-sales-tax/gst-hst-registration-for-non-residents.html)
- Pagos: [Stripe Canadá](https://stripe.com/en-ca/payments/pricing),
  [Interac con Stripe](https://www.interac.ca/en/content/news/interac-debit-is-now-available-for-online-and-in-app-payments-with-stripes-customers/)
- Alimentos en línea: [CFIA, comercio electrónico](https://inspection.canada.ca/en/importing-food-plants-animals/e-commerce/food),
  [ingredientes y alérgenos](https://inspection.canada.ca/en/food-labels/labelling/industry/list-ingredients-and-allergens)
- Privacidad y mensajes: [Guía PIPEDA](https://priv.gc.ca/media/2038/guide_org_e.pdf),
  [Fasken, privacidad y CASL](https://www.fasken.com/en/knowledge/doing-business-in-canada/12-privacy-anti-spam-laws)
