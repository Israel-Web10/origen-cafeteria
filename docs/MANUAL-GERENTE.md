# Manual del gerente

Entra en `https://tu-dominio.com/login` con tu cuenta. El menú lateral del panel tiene todas las secciones.
Desde el celular puedes instalar el panel como una app (ver [El panel en el celular](#el-panel-en-el-celular-app)).
El **gerente** gestiona la operación diaria; el **administrador** además gestiona usuarios, métodos de pago
nuevos y la auditoría.

## Puesta en marcha (una sola vez)

1. **Configuración → Negocio y contacto**: nombre, razón social, NIT, dirección, ciudad, coordenadas
   (desde Google Maps: clic derecho → copiar coordenadas), teléfono, WhatsApp, correo y redes.
2. **Configuración → Horarios**: rangos por día (hasta 3). Un día sin rangos aparece como cerrado.
3. **Imágenes**: sube el logotipo (tipo *Logotipo*), el favicon, fotos reales del local (*Instalaciones*)
   y, si quieres, una portada propia (*Portada*). Indica fuente y licencia; marca "ilustrativa" si no es el local.
4. **Configuración → Identidad visual**: elige logo, favicon, portada, video, paleta de colores y los textos
   de portada en los tres idiomas. Revisa la vista previa y pulsa **Publicar cambios**.
5. **Configuración → Métodos de pago**: sube el **QR oficial** generado por la app de tu banco y actívalo;
   revisa las instrucciones de efectivo. La tarjeta permanece desactivada hasta contratar una pasarela.
6. **Configuración → Pedidos y entrega**: activa recojo y/o delivery, pedido mínimo y zonas con su costo.
7. **Contenido**: completa *Nuestra historia*, *La cafetería* y *Preguntas frecuentes*. Las páginas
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
- **Pedidos** se actualiza solo cada 30 segundos. Entra a un pedido para avanzar su estado:
  pendiente → confirmado → en preparación → listo → (en camino) → entregado.
- Para **cancelar** escribe el motivo; el inventario se repone automáticamente.

### Pagos
- **Pagos** muestra primero los que están **en verificación**.
- **QR**: abre el comprobante y compáralo con el movimiento real en tu banco (monto y referencia).
  Solo entonces pulsa **Verificar**. Si no aparece, **Rechazar** con motivo: el cliente puede reenviarlo.
- **Efectivo**: al cobrar, pulsa *Verificar* e indica el importe recibido; el sistema calcula el cambio.
- **Reembolsos**: devuelve el dinero por tu banco o en efectivo y regístralo con *Registrar reembolso*.
- Un comprobante enviado **no es** un pago confirmado.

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
Los precios y cobros son siempre en bolivianos. Si quieres mostrar precios **aproximados** en dólares estadounidenses (USD), euros (EUR) o dólares canadienses (CAD):
activa la moneda, registra el tipo de cambio con su **fuente** (p. ej. el tipo oficial del BCB del día) y
activa "Mostrar precios aproximados". Actualízalo cuando cambie; cada pedido guarda la tasa que se mostró.

## El panel en el celular (app)

El panel se puede instalar como una app: queda un ícono **ORIGEN** en la pantalla de inicio que abre
directamente el panel a pantalla completa, sin la barra del navegador. No hay que descargar nada de una
tienda de apps ni pagar nada.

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

### Propuesta: avisos de pedidos nuevos (aún no disponible)

Hoy la app no envía notificaciones cuando el celular está bloqueado o la app cerrada. Para añadirlas sin
servicios de pago se propone usar **Web Push** con claves **VAPID** propias (gratuito, lo soportan Chrome,
Edge, Firefox y Safari en iPhone con la app instalada, iOS 16.4 o superior):

1. Backend: generar el par de claves VAPID **una vez** y guardarlas como variables de entorno
   (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, nunca en el código); tabla `push_subscriptions`
   (usuario, endpoint, claves, fecha) y rutas para suscribirse y darse de baja, solo para gerente/administrador.
2. Al crear un pedido o recibir un comprobante de pago, enviar un aviso breve («Pedido #123 · Bs 45») con la
   librería libre `web-push` a las suscripciones del personal, y borrar las que el navegador dé por vencidas.
3. Frontend: interruptor «Avisarme de pedidos nuevos» en el panel (pide el permiso solo al pulsarlo) y, en
   `sw.js`, los eventos `push` (mostrar la notificación) y `notificationclick` (abrir `/admin/pedidos/:id`).
4. CSP: el envío lo hace el servidor; en el navegador basta `connect-src 'self'` (la suscripción la gestiona
   el propio navegador).
5. Privacidad: el aviso no incluye datos personales del cliente, solo número y monto.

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

**Panel → Presentación** tiene 10 diapositivas. En la computadora: ← → para avanzar y **F** (o el botón) para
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

## Portada «desde la calle»

La web abre con la fachada del local. **Entrar** lleva al interior y **Ubicación** convierte la escena en
un mapa que termina en *Visítanos*. En *Configuración → Marca*:

- **Foto real de la fachada**: sube en *Imágenes* una foto del frente del local (tipo «Instalaciones») y
  elígela; mientras esté vacío se muestra la fachada ilustrada de la marca.
- **Portada «desde la calle»**: desactívala si prefieres abrir directamente con el interior.
- La dirección, las coordenadas y el horario de *Visítanos* se cargan en *Configuración → Negocio*.

## Seguridad básica

- No compartas tu cuenta: pide al administrador una cuenta propia para cada persona.
- Si alguien olvida su contraseña, el administrador la restablece en **Usuarios y roles** (la temporal se
  muestra una sola vez; entrégala por un canal seguro y pide que la cambien en *Mi perfil*).
- Cuando alguien deje el negocio, el administrador debe **desactivar** su cuenta (cierra sus sesiones al instante).
