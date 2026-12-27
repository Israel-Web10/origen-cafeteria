# Recursos visuales y licencias

## Recursos incluidos en el repositorio

| Archivo | Origen | Uso | Licencia / estado |
|---|---|---|---|
| `frontend/public/media/cafe-interior-720.mp4` / `.webm` / `-poster.webp` | Convertido desde `201947-916877801.mp4` entregado por el propietario (4K, 30 s, 24 MB → 1,1 MB) | Escena de portada | **A confirmar por el propietario.** El nombre del archivo sugiere un video de banco gratuito (posiblemente Pixabay). Se muestra con la etiqueta "imagen ilustrativa" porque **no es el local real** |
| `frontend/public/media/cafe-fireplace-720.mp4` / `-poster.webp` | Convertido desde `279679.mp4` entregado por el propietario (4K, 95 MB → 0,5 MB) | Historia | Igual que el anterior: confirmar licencia; marcado como ilustrativo |
| Logotipo `LogoMark` y decoraciones (grano de café, mazorca de cacao, chocolate, vapor) | Dibujados en SVG para este proyecto (`frontend/src/components/Brand.tsx`) | Marca provisional y escena 3D | Creación original del proyecto |
| Tabletas del estilo elegante (10 `frontend/public/media/elegante/*.webp`) | Fotos del modelo 3D del propio proyecto (`frontend/src/lib/chocolateBar.ts` y `themes/elegante/barScene.ts`, función `renderStill`), una por sabor para la portada y otra para la carta. El papel, el hilo dorado y la mazorca se dibujan por código | Portada, carta y ficha del estilo elegante | Creación original del proyecto. Ilustrativas: no son el empaque real |
| Ocho objetos en 3D del estilo elegante (`frontend/public/media/elegante/objetos/`: 8 `.glb`, 17 texturas y 33 fotos fijas) | Modelados para este proyecto con Blender 5.2.6 desde los guiones de `frontend/scripts/blender/`, que también dibujan las texturas. Las fotos fijas son de esa misma escena. Blender es software libre (GPL) y no pone condiciones a lo que se hace con él | Inicio, carta, Promociones, Nuestro local y panel | Creación original del proyecto. Ilustrativos: no son los productos ni la vajilla reales |
| Oso grabado del acceso elegante (`frontend/public/media/elegante/oso.bin` y `oso.webp`) | Escultura y trazos hechos con `frontend/scripts/oso-grabado.py`; la imagen fija es una foto de ese mismo dibujo | Inicio de sesión en el estilo elegante | Creación del proyecto |
| Capturas de los estilos (30 `frontend/public/media/estilos/*.webp`) | Capturas de esta misma web con datos de ejemplo | Panel → Estilos, Arquitectura y Presentación | Creación del proyecto; las fotos que salen en ellas tienen la licencia indicada más abajo |
| Ilustraciones del inicio (20 `frontend/public/media/anime/*.svg` y `grano.png`) | Dibujadas para este proyecto en cel shading: cielo, ciudad, barra de café, viaje del grano, calle, fachada, cacao, vaso y líneas de velocidad. Sin personajes ni logotipos de otras obras. No es el local real y la web lo indica | Portada y secciones del inicio | Creación original del proyecto |
| Ilustraciones de las páginas interiores (23 `frontend/public/media/anime/tomo/*.svg`) | Dibujadas para este proyecto en cel shading: portadas por capas de la carta (`carta-*`), las promociones (`promos-*`) y Nuestro local (`local-*`), líneas de velocidad y una viñeta por categoría (`v-*`). Sin personajes ni logotipos de otras obras. El dibujo del local no es el local real | Carta, ficha de producto, Promociones y Nuestro local | Creación original del proyecto |
| Cuadros `frontend/public/media/anime/latte/*.webp` | Los de `media/secuencia/latte/` (video `cafeteria.mp4` de Mixkit, ver abajo) repintados con contornos y colores planos | Secuencia del latte en el inicio | Mixkit Stock Video Free License, la del video original |
| Ositos del inicio de sesión en los estilos original y de los 80 | Dibujados en SVG para este proyecto (`frontend/src/themes/original/ChocolateBear.tsx` y `themes/ochenta/LoginBear.tsx`) | Inicio de sesión | Creación original del proyecto |
| Fuentes Fraunces, Inter, JetBrains Mono | Google Fonts | Tipografía | SIL Open Font License 1.1 |
| Fuente Anton | Google Fonts (paquete `@fontsource/anton`) | Titulares del estilo de los 80 | SIL Open Font License 1.1 |
| Mapa de "Visítanos" | OpenFreeMap, sin clave, dibujado con MapLibre en los colores de la marca | Ubicación | Datos © colaboradores de OpenStreetMap (ODbL). El mapa muestra la atribución |

### Fotografías de la carta (`frontend/public/media/menu/*.webp`)

Descargadas de Unsplash el 2026-10-23 y convertidas a WebP 900×675. Licencia Unsplash: uso comercial
permitido, sin atribución obligatoria (se acredita igualmente). **Son ilustrativas: no muestran los
productos reales de ORIGEN**; conviene reemplazarlas por fotos propias desde *Productos*.

| Archivo | Autor (Unsplash) |
|---|---|
| `espresso.webp` | Binit Sharma |
| `cappuccino.webp` | Nathan Dumlao |
| `cafe-origen.webp` | Shannon Douglas |
| `hot-chocolate.webp`, `mocaccino.webp` | Rachael Gorjestani |
| `iced-latte.webp` | Demi DeHerrera |
| `frappe.webp` | Najib Chari |
| `croissant.webp` | Juliana Barquero |
| `brownie.webp` | Toa Heftiba |
| `breakfast.webp` | Ben Kolde |
| `beans.webp` | Indra Projects |
| `latte-art.webp` | Jason W |

**Ampliación 2026-10-24** (misma licencia, mismas condiciones: ilustrativas, reemplazables desde el panel):

| Archivo | Autor (Unsplash) | Uso |
|---|---|---|
| `americano.webp` | Julia Florczak | Americano |
| `latte.webp` | tabitha turner | Latte |
| `macchiato.webp` | Jeremy Yap | Macchiato |
| `cold-brew.webp` | tabitha turner | Cold brew |
| `smoothie.webp` | Denis | Smoothie de frutos rojos |
| `cheesecake.webp` | Kelsey Todd | Cheesecake |
| `cookies.webp` | Mae Mu | Galletas |
| `empanadas.webp` | Ana Beatriz | Empanadas de queso |
| `avocado-toast.webp` | Tabita Princesia | Tostada con palta |
| `espresso-2.webp` | Nathan Dumlao | Galería del Espresso |
| `cafe-origen-2.webp` | Eduardo Gorghetto | Galería del Café Origen |
| `hot-chocolate-2.webp` | Ly Le Minh | Galería del chocolate caliente |
| `cappuccino-2.webp` | tabitha turner | Galería del Cappuccino |
| `historia/cafetal.webp` | PROJETO CAFÉ GATO-MOURISCO | Nuestra historia |
| `historia/cosecha.webp` | The Manh | Nuestra historia |
| `historia/cacao.webp` | Aleksandar Popovski | Nuestra historia |
| `historia/tostado.webp` | Tim Mossholder | Nuestra historia |
| `historia/granos.webp` | Tina Guina | Nuestra historia |
| `banners/promociones.webp` | Ahmet Yüksek | Encabezado de Promociones hasta el 24-12-2026. Hoy no se usa: lo reemplazó un dibujo propio |

Se descartaron candidatas con marcas visibles (galleta Lotus/Biscoff, frasco con relieve de marca) y una de
un tostador comercial (cuenta de una marca de café).

### Videos de fondo (`frontend/public/media/video/`)

Descargados de **Mixkit** el 2026-10-24. Cada uno verificado en su página con la **Mixkit Stock Video Free
License** (uso comercial permitido, sin atribución obligatoria; no se pueden revender sueltos). Recortados
a 12 s, 1280 px, sin audio (0,3–1 MB cada uno). Desde el 24-12-2026 **ninguna página los muestra**: los encabezados son
dibujos propios. Dos siguen siendo el origen de los cuadros que avanzan al bajar.

| Archivo | Clip de Mixkit | Uso actual |
|---|---|---|
| `carta.mp4` | Serving a sparkling cappuccino in a cup (41859) | Origen de `media/secuencia/vertido/` (portada de Nuestra historia) |
| `historia.mp4` | Coffee beans falling on a layer of more beans (4982) | Sin uso |
| `promociones.mp4` | A barista preparing coffee with milk and ice (796) | Sin uso |
| `cafeteria.mp4` | Latte art (810) | Origen de los cuadros del latte del inicio |

**GIF:** no se usan. Un GIF animado pesa entre 5 y 10 veces más que el mismo clip en MP4 y se ve peor; los
videos cortos en bucle cumplen la misma función.

### Galería y portada

| Archivo | Origen | Estado |
|---|---|---|
| `frontend/public/media/gallery/*.webp` (5) | Fotogramas extraídos de los dos videos entregados por el propietario | Misma licencia que los videos (**a confirmar**); se cargan marcados como **ilustrativos** |
| Fachada del inicio y mapa ilustrado | Dibujados en SVG para este proyecto (`frontend/public/media/anime/` y `frontend/src/themes/ochenta/StreetScene.tsx`): edificio, perfil de Toronto, calles. No es el local real y la web lo indica | Creación original. Se reemplaza por una foto real desde *Configuración → Identidad visual* |

**Higgsfield:** no estaba disponible en el entorno de desarrollo; no se generaron imágenes con IA.

## Recursos recibidos que NO se incluyeron

| Recurso | Motivo |
|---|---|
| Logotipo de taza con marca de agua **pngtree** | Tiene marca de agua: su uso comercial requiere licencia de pago de pngtree. Si el negocio la compra, puede subirlo desde *Imágenes → Logotipo* |
| Fotografías de fachadas de bancos de imágenes evaluadas para la portada | Mostraban el rótulo y la marca de **otros cafés reales** (y en un caso una estatua con contenido inapropiado). Se descartaron y se dibujó una fachada original |
| Fotografía de interior con el rótulo **"ANTICAFÉ"** | Corresponde a otro negocio; publicarla como si fuera ORIGEN sería engañoso y puede infringir derechos de autor y de marca |

## Cómo registrar nuevas imágenes

Al subir una imagen en el panel se puede indicar **fuente**, **licencia** y si es **ilustrativa**
(entonces la web muestra la etiqueta "Imagen ilustrativa"). Usa fotografías propias del local siempre que sea
posible; si usas bancos de imágenes, guarda la licencia y el enlace de descarga.

## Herramientas usadas en la conversión de video

`ffmpeg` (paquete `ffmpeg-static`, usado solo en el equipo de desarrollo; no forma parte del proyecto):
H.264 CRF 28 y VP9 CRF 40 a 1280 px de ancho, 24 fps, sin audio, con `faststart` para reproducción progresiva.

## Dependencias de software

Las dependencias son de código abierto (MIT, Apache-2.0, ISC o BSD), instaladas desde npm, salvo GSAP, que tiene
licencia propia y gratuita. Ninguna requiere pago ni clave externa. El SDK de S3 (`@aws-sdk/client-s3`, Apache-2.0) solo se carga si se activa
`STORAGE_DRIVER=s3`.

- `three` (MIT): tabletas de chocolate, taza del inicio de sesión y modelo de Arquitectura; se descarga solo cuando se usan.
- `lenis` 1.1.20 (MIT, darkroom.engineering): desplazamiento suave con inercia, en las páginas con el estilo de los 80 y en
  *Nuestra historia*, solo con ratón o touchpad (en el celular se mantiene el desplazamiento nativo).
- `gsap` 3.15.1 (licencia estándar "no charge" de GSAP: gratuita, también para uso comercial; términos en
  https://gsap.com/standard-license): capas de las portadas del inicio, la carta, las promociones y Nuestro local. Se
  descarga solo ahí y nunca con movimiento reducido o modo ligero.

Los cuadros de `frontend/public/media/secuencia/latte/` salen de `media/video/cafeteria.mp4` (video ilustrativo,
mismo origen y licencia que los demás videos de fondo) con `scripts/video-frames.mjs`. Con un video propio del local
se regeneran igual.

*Nuestra historia* toma como referencia de **estilo de animación** (no de contenido) el sitio del centenario de
La Casa del Café: índice de capítulos, secciones de colores alternados y apariciones al desplazar. Los textos, las
fotos y el diseño visual son de ORIGEN; no se copió código, texto ni imágenes de ese sitio.
