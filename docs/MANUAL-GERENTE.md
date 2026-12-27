# Manual del gerente

Entra en `https://tu-dominio.com/login` con tu cuenta. El menú lateral tiene cuatro grupos: **El día** (panel, pedidos,
pagos, mensajes y buzón), **La tienda** (productos, categorías, promociones e inventario), **Los números** (impuestos,
reportes, clientes y monedas) y **La web** (imágenes, contenido y configuración). Con **Ctrl + K** buscas una página, un
pedido, un cliente o un producto.
Desde el celular puedes instalar el panel como una app (ver [El panel en el celular](#el-panel-en-el-celular-app)).
El **gerente** gestiona la operación diaria; el **administrador** además gestiona usuarios, métodos de pago
nuevos y la auditoría.

## Puesta en marcha (una sola vez)

1. **Configuración → Negocio y contacto**: nombre, razón social, número de GST/HST, dirección, ciudad, coordenadas
   (desde Google Maps: clic derecho → copiar coordenadas), teléfono, WhatsApp, correo y redes.
2. **Configuración → Horarios**: rangos por día (hasta 3). Un día sin rangos aparece como cerrado.
3. **Imágenes**: sube el logotipo (tipo *Logotipo*), el favicon y fotos reales del local (*Instalaciones*): salen en
   *Nuestro local* y en el inicio. Indica fuente y licencia; marca "ilustrativa" si no es el local.
4. **Configuración → Identidad visual**: elige logo, favicon, imágenes, paleta de colores y los textos de la portada en
   los tres idiomas. Revisa la vista previa y pulsa **Publicar cambios**. En **Estilos** eliges el diseño de la web (ver
   [El diseño de la web](#el-diseño-de-la-web)).
5. **Configuración → Métodos de pago**: escribe el **correo de Interac** registrado en el banco de la empresa y revisa las
   instrucciones de efectivo y datáfono. La tarjeta se activa cuando esté conectada la cuenta de Stripe de la empresa.
   En **Configuración → Impuestos** escribe el número de GST/HST y la provincia: sin número no se cobran impuestos.
6. **Configuración → Pedidos y entrega**: activa recojo y/o delivery, pedido mínimo y zonas con su costo.
7. **Contenido**: completa *Nuestra historia*, *Nuestro local* y *Preguntas frecuentes*. Las páginas
   legales son plantillas: **hazlas revisar** antes de publicarlas.
8. **Categorías → Productos**: crea la carta. Para cada producto: precio, costo (para márgenes), variantes
   (tamaños, tipos de leche), traducciones, imagen y si se controla stock por unidades.
9. **Inventario**: crea los insumos (café en grano en g, leche en ml, vasos en unidades…), registra una
   **entrada** con la cantidad inicial y el costo, y en **Productos → Receta** indica cuánto consume cada venta.

## Día a día

### Abrir y cerrar los pedidos en línea

Para dejar de recibir pedidos **no hace falta apagar la web**: la carta, las promociones y la dirección siguen a la
vista y solo se detienen los pedidos.

- **Pausa rápida:** en el **Panel**, tarjeta *Ahora mismo* → **Pausar pedidos**. Arriba de toda la web aparece
  "Por ahora no estamos recibiendo pedidos en línea" y el botón de pagar se desactiva. **Reanudar pedidos** lo
  vuelve a abrir. Útil si se acabó algo clave, hay demasiada cola o cierran antes.
- **Mensaje propio:** *Configuración → Pedidos y entrega → Pedidos en línea*, campo *Mensaje cuando están en
  pausa* (por ejemplo "Volvemos el lunes a las 8:00"), en español, inglés y francés.
- **Cierre automático por horario:** en la misma sección, activa **Solo dentro del horario de atención**. Fuera
  del horario de la pestaña *Horarios* la web avisa "Estamos cerrados: recibimos pedidos desde el … a las …" y
  no acepta pedidos; al abrir, el aviso desaparece solo.
- Aunque alguien tenga la página de pago abierta desde antes, **el servidor rechaza** cualquier pedido mientras
  estén en pausa o cerrados. La web puede tardar hasta un minuto en mostrar el aviso a quien ya la tenía abierta.
- Apagar el servidor completo (en Render o en el VPS) es otra cosa: la web desaparece entera. Eso queda para el
  responsable técnico y no es la forma de cerrar por el día.

### Pedidos
- **Pedidos** se actualiza solo cada 30 segundos. En el **Tablero** arrastra cada pedido a su siguiente etapa o usa su
  botón: pendiente → confirmado → en preparación → listo → (en camino) → entregado. En rojo, los que llevan más tiempo de
  lo normal. La **Lista** sirve para buscar.
- Para **cancelar** entra al pedido y escribe el motivo; el inventario se repone automáticamente.

### Pagos
- **Pagos** muestra primero los que están **en verificación**.
- **Tarjeta**: la confirma Stripe; no hay que hacer nada. En la vista previa es un simulador que no cobra.
- **Interac e-Transfer**: compara la referencia o el comprobante con el movimiento real en tu banco (monto y nombre).
  Solo entonces pulsa **Verificar**. Si no aparece, **Rechazar** con motivo: el cliente puede enviar otro.
- **Datáfono**: verifica cuando el datáfono apruebe el importe.
- **Efectivo**: al cobrar, pulsa *Verificar* e indica el importe recibido; el sistema calcula el cambio. El total se
  redondea a 5 centavos.
- **Reembolsos**: en los pagos con tarjeta, *Registrar reembolso* envía la devolución a Stripe. En los demás, devuelve el
  dinero por tu banco o en efectivo y regístralo ahí.
- Un comprobante enviado **no es** un pago confirmado.

### Mensajes y buzón
- **Mensajes**: el asistente responde lo básico con los datos de la tienda. Cuando alguien pide una persona, el chat
  aparece en *Esperan*. Al terminar puedes cerrarlo o devolverlo al asistente.
- **Buzón**: sugerencias, quejas y felicitaciones. Márcalas *En proceso* o *Resolver* y deja una nota interna.
- La **campana** de arriba junta lo pendiente: pedidos nuevos, pagos por verificar, chats y buzón. Ahí también se apaga el sonido.

### Impuestos
**Impuestos** muestra las ventas sin impuesto, lo cobrado por provincia y una calculadora de cuánto apartar. Ese dinero no
es del negocio: se entrega a la CRA. Descarga el reporte en PDF o Excel para el contador. Detalle en [CANADA.md](CANADA.md).

### Inventario
- **Entrada**: compras (cantidad, costo total, proveedor, vencimiento opcional).
- **Ajuste**: conteo físico; escribes lo que contaste y el sistema calcula la diferencia.
- **Merma**: pérdidas (vencido, derramado…) con motivo.
- Los movimientos no se editan ni borran. Si te equivocas, registra un ajuste.
- **Alertas**: insumos bajo el mínimo y lotes próximos a vencer.

### Promociones
Descuento en % o monto fijo para un producto o una categoría, con fecha de inicio y fin. Se aplica solo
durante la vigencia y lo calcula el sistema.

### Monedas
Los precios y cobros son siempre en dólares canadienses. Si quieres mostrar precios **aproximados** en otra moneda:
actívala, registra el tipo de cambio con su **fuente** y fecha y activa "Mostrar precios aproximados en otras monedas".
Actualízalo cuando cambie; cada pedido guarda la tasa que se mostró.

## El panel en el celular (app)

El panel se puede instalar como una app: queda un ícono **ORIGEN** en la pantalla de inicio que abre a pantalla completa,
sin la barra del navegador. Con tu sesión de personal iniciada pasa directo al panel; a un cliente le abre la tienda. No hay
que descargar nada de una tienda de apps ni pagar nada.

- **Android (Chrome) o computadora (Chrome/Edge)**: entra al panel e inicia sesión. Si el navegador lo
  permite, arriba aparece el botón **📲 Instalar app** (en computadora, abajo del menú lateral). Púlsalo y
  confirma. También sirve el menú del navegador (⋮ → *Instalar app* / *Agregar a la pantalla principal*).
- **iPhone o iPad**: abre el panel en **Safari**, pulsa **📲 Instalar app** para ver los pasos, o directamente
  **Compartir** (cuadrado con flecha) → **Agregar a inicio** → **Agregar**.
- Ya instalada, el botón deja de mostrarse. Para quitarla, mantén pulsado el ícono y elige *Desinstalar* /
  *Eliminar app*; tu cuenta y tus datos no se borran.

Cómo se comporta:

- **Pedidos, pagos y stock siempre están al día**: la app nunca guarda copias de esos datos; cada pantalla
  los pide al servidor. La lista de **Pedidos** se sigue actualizando sola cada 30 segundos mientras esté abierta.
- **Sin internet** la app abre, pero no puede cargar pedidos ni guardar cambios hasta que vuelva la conexión.
- Las actualizaciones de la web llegan solas: basta con cerrar y volver a abrir la app.
- La sesión dura lo mismo que en el navegador; si caduca, vuelve a iniciar sesión dentro de la app. En iPhone
  la app instalada no comparte la sesión con Safari: la primera vez inicia sesión dentro de ella.

### Avisos aunque el panel esté cerrado

En la **campana**, activa **Avisarme aunque el panel esté cerrado** y acepta el permiso del navegador. Se activa en cada
celular o computadora por separado, y es gratis.

- Avisa de pedidos nuevos, pagos por verificar, chats que piden una persona, mensajes del buzón y entradas a tu cuenta
  desde un lugar nuevo. Al tocar el aviso se abre esa página.
- Necesita la web publicada con HTTPS. En **iPhone** solo funciona con la app ya instalada en la pantalla de inicio.
- Si lo bloqueaste, el navegador no vuelve a preguntar: permítelo en la configuración del sitio.
- El aviso muestra el nombre y el pedido del cliente: ten el celular con bloqueo de pantalla.

## Editar «Nuestra historia»

La página se arma sola a partir del texto de **Contenido → Nuestra historia** (en cada idioma):

- El primer párrafo es la presentación de la portada.
- Cada `## Título` empieza un capítulo; el último es el cierre a pantalla completa (por ejemplo «Gracias»).
- `- **Selección** — texto` se ve como tarjeta (pon tres seguidas).
- `> Una frase` se ve como frase grande que se ilumina al desplazar.
- `![Descripción](/uploads/public/... "Pie de foto")` agrega una foto: sube la foto en **Imágenes**, copia su
  dirección con *Copiar URL* y pégala ahí. Dos fotos seguidas se muestran escalonadas.

Las fotos que trae el sistema son **ilustrativas** y lo dicen en su pie: cámbialas por fotos reales del local y del
origen de tu café en cuanto las tengas. Escribe solo hechos verdaderos (fechas, nombres, productores).

## Presentar el proyecto

**Panel → Presentación** tiene 11 diapositivas y **Panel → Arquitectura** explica cómo está hecha la web, dónde está
publicada, su diseño y sus diagramas. En la computadora: ← → para avanzar y **F** (o el botón) para
pantalla completa. En el celular: desliza a los lados o usa las flechas de abajo; la diapositiva "Así se ve en el
celular" muestra capturas reales de la web (las fotos de productos son ilustrativas). En iPhone no hay pantalla
completa para una parte de la página: gira el teléfono para verla más grande.

## Panel y reportes

- **Panel**: elige periodo (diario a anual o personalizado) y filtros. Si el periodo está en curso, la
  comparación se hace con el mismo tramo del periodo anterior. La **demanda estimada** solo aparece con al
  menos 28 días de ventas y es una estimación, no una certeza. **ABC**: A = productos que suman el 80 % de
  las ventas.
- **Recomendaciones automáticas** (arriba del panel): avisos de stock, cancelaciones, descuentos, hora
  pico, día flojo, productos sin ventas, etc. Salen de reglas sobre tus propios datos (sin IA ni servicios
  externos) y no aparecen hasta que haya al menos 10 pedidos en el periodo.
- **Reportes**: elige tipo, periodo, filtros e idioma y descarga **PDF** o **Excel**. Incluyen logotipo,
  periodo, filtros, usuario, moneda, totales y gráfico cuando corresponde.

## El diseño de la web

**Panel → Estilos** es el catálogo de diseños de la web. Hay tres, con los mismos productos, precios y pedidos:

- **Elegante**: el de siempre. La portada es la envoltura de una tableta de chocolate en 3D, y cada categoría de la carta
  tiene su objeto en 3D, que se gira con la mano.
- **Original**: el primer diseño de la web, todo chocolate. Va bien en invierno, con sabores nuevos y en las fechas del
  chocolate.
- **Anime de los 80**: para campañas, lanzamientos y fechas especiales.

### Cambiar de estilo

- **Usar ahora**: la web cambia en el momento y ese pasa a ser el estilo de siempre.
- **Programar fechas**: la web cambia sola el primer día y, al terminar el último, vuelve al estilo de siempre.
- **Ver antes**: abre la web con ese estilo solo para ti. Los clientes no lo ven. Para volver, **Salir de la prueba**.

Quien ya tiene la web abierta ve el cambio al volver a entrar o al recargar la página.

### Épocas: que cambie sola en unas fechas

1. En **Estilos → Añadir época**, ponle un nombre y elige el estilo.
2. Elige si es **solo una vez**, **cada mes** (por ejemplo, del 1 al 5) o **cada año** (por ejemplo, del 8 al 14 de febrero).
3. Marca el primer y el último día y guarda.

Hay ideas listas para empezar, como fin de mes, San Valentín, Halloween o Navidad: al tocar una, la ficha sale rellena y
puedes cambiar los días. El **calendario** enseña qué estilo toca cada día; toca un día para crear o cambiar una época.

- Si dos épocas coinciden, manda la que empezó más tarde.
- Si pulsas *Usar ahora* durante una época, esa época queda en pausa hasta que termine.
- Si te gusta cómo quedó la web durante una época y quieres que siga así, pulsa **Usar siempre**.
- Las fechas son las del negocio, según la zona horaria de *Configuración*.

### Los objetos en 3D del estilo elegante

Cada categoría tiene el suyo: taza (Cafés), tabletas, chocolatera (Chocolate y cacao), vaso frío (Bebidas frías), croissant
(Repostería) y huevo (Desayunos). Una caja de bombones abre *Promociones* y una mazorca de cacao acompaña la historia en el
inicio. Puedes verlos y girarlos todos en **Arquitectura → Los objetos en 3D**.

- **Usar tu propia foto**: en *Categorías → Editar → Imagen*, sube la foto y guarda. Sale en lugar del objeto.
- **Volver al objeto**: en el mismo sitio, **Quitar foto** y guarda. En los estilos original y de los 80 la categoría queda sin
  foto hasta que subas otra.
- **Una categoría nueva** lleva la mazorca de cacao mientras no tenga foto.
- **La taza de Nuestro local** se llena si el local está abierto y espera boca abajo si está cerrado: sigue el horario de
  *Configuración*.
- **El color** de la loza, de la caja y del papel es el de la paleta elegida.

### Colores, textos e imágenes

En *Configuración → Identidad visual*:

- **Paleta de colores**: cuatro opciones. En el estilo elegante, cada una tiene su papel (verde botella, burdeos, café
  tostado o azul petróleo) y tiñe casi toda la web. En el original también se ve en casi toda la web, menos en la portada y
  el acceso, que son de chocolate. En el de los 80 las páginas principales tienen colores propios, y la
  paleta se ve en el carrito, el pago, las cuentas y la ayuda. *Nuestra historia*, *Visítanos* y este panel usan la paleta
  siempre. La vista previa de abajo enseña cómo queda.
- **Título y subtítulo de portada**, en los tres idiomas: el título del inicio se escribe grande, así que conviene corto.
  Salen en el estilo elegante y en el de los 80; la portada del original lleva el nombre de cada sabor.
- **Imagen de cabecera**: Preguntas frecuentes. **Imagen de la historia**: el inicio, en la parte de nuestra historia (en el
  estilo elegante, solo si es una foto subida por ti).
- **Foto real de la fachada**: súbela en *Imágenes* (tipo *Instalaciones*) y elígela. Sale en la ficha del mapa de *Visítanos*
  y, en los estilos original y de los 80, reemplaza la fachada dibujada del inicio.
- **La fachada del local en el inicio** (estilos original y de los 80): puedes ocultarla. Allí el video del interior se usa
  únicamente cuando no hay tabletas a la venta.

Los sabores de la portada elegante son tus productos de la categoría de tabletas: si uno se agota o cambia de precio, la
portada también. Cada **promoción** se dibuja sola con su descuento y su fecha: salen de *Promociones*. La primera **foto del
local** abre la página *Nuestro local* en el estilo elegante; marca como *ilustrativa* la que no sea del local.

Las animaciones se apagan solas si la persona tiene activado el movimiento reducido o el modo ligero; los objetos en 3D se
ven entonces como fotos.

## Seguridad básica

- No compartas tu cuenta: pide al administrador una cuenta propia para cada persona.
- Activa la **verificación en dos pasos** en *Perfil y seguridad* (tu inicial, arriba a la derecha): además de la contraseña, pide un código de tu celular. Guarda los
  códigos de respaldo fuera del teléfono.
- El osito del inicio de sesión es solo un dibujo: se tapa los ojos, pero no ve ni guarda lo que escribes.
- Si alguien olvida su contraseña, el administrador la restablece en **Usuarios y roles** (la temporal se
  muestra una sola vez; entrégala por un canal seguro y pide que la cambien en *Mi perfil*).
- Cuando alguien deje el negocio, el administrador debe **desactivar** su cuenta (cierra sus sesiones al instante).
