// Datos de DEMOSTRACIÓN para Canadá: carta, insumos y zonas. Los usan seed-dev.js (base nueva) y switch-canada.js
// (base que estaba en bolivianos). Los PRECIOS y COSTOS son ejemplos en dólares canadienses, no precios del negocio:
// en la instalación real la carta la carga el gerente.
//
// tax: standard = gravado · prepared = comida o bebida preparada · zero = tasa 0 % (ver src/services/taxService.js)

const CATEGORIES = [
  ['Cafés', 'cafes', 'Espresso, americanos, capuchinos y más', { en: { name: 'Coffee' }, fr: { name: 'Cafés' } }, 'latte-art'],
  ['Tabletas de chocolate', 'tabletas', 'Chocolate en barra, del cacao a la tableta', { en: { name: 'Chocolate bars', description: 'Bean-to-bar chocolate' }, fr: { name: 'Tablettes de chocolat', description: 'Du cacao à la tablette' } }, 'tableta-cacao'],
  ['Chocolate y cacao', 'chocolate-y-cacao', 'Chocolates calientes y bebidas de cacao', { en: { name: 'Chocolate & cacao drinks' }, fr: { name: 'Boissons au chocolat' } }, 'hot-chocolate'],
  ['Bebidas frías', 'bebidas-frias', 'Frappés e iced coffee', { en: { name: 'Cold drinks' }, fr: { name: 'Boissons froides' } }, 'iced-latte'],
  ['Repostería', 'reposteria', 'Horneado en casa', { en: { name: 'Bakery' }, fr: { name: 'Pâtisserie' } }, 'croissant'],
  ['Desayunos', 'desayunos', 'Para empezar el día', { en: { name: 'Breakfast' }, fr: { name: 'Petit-déjeuner' } }, 'breakfast'],
];

const MILK = ['Leche', 'Milk', 'Lait'];
const SOY = ['Soya', 'Soy', 'Soya'];
const GLUTEN = ['Trigo (gluten)', 'Wheat (gluten)', 'Blé (gluten)'];
const EGG = ['Huevo', 'Egg', 'Œuf'];
const ALMOND = ['Almendra', 'Almond', 'Amande'];

// Precios y costos en CAD. Los tamaños indican lo que se SUMA al precio.
const PRODUCTS = [
  { cat: 'cafes', name: 'Espresso', price: 3.75, cost: 0.85, prep: 3, featured: true, img: 'espresso', allergens: [],
    desc: ['Shot doble, tueste medio de altura.', 'Double shot, medium high-altitude roast.', 'Double dose, torréfaction moyenne d\'altitude.'],
    recipe: [['Café en grano', 18]] },
  { cat: 'cafes', name: 'Cappuccino', price: 5.25, cost: 1.35, prep: 5, featured: true, img: 'cappuccino', allergens: [MILK],
    desc: ['Espresso, leche vaporizada y espuma cremosa.', 'Espresso, steamed milk and creamy foam.', 'Espresso, lait chaud et mousse onctueuse.'],
    sizes: [['Mediano', 0], ['Grande', 0.9], ['Leche de almendra', 0.9]], recipe: [['Café en grano', 18], ['Leche entera', 180], ['Vasos para llevar', 1]] },
  { cat: 'cafes', name: 'Café Origen', en: 'Origen Coffee', fr: 'Café Origen', price: 5.5, cost: 1.4, prep: 6, featured: true, fresh: true, img: 'cafe-origen', allergens: [],
    desc: ['Mezcla de la casa con notas a chocolate y frutos rojos.', 'House blend with chocolate and red berry notes.', 'Mélange maison aux notes de chocolat et fruits rouges.'],
    recipe: [['Café en grano', 20], ['Vasos para llevar', 1]] },
  { cat: 'cafes', name: 'Americano', price: 3.95, cost: 0.8, prep: 3, img: 'americano', allergens: [],
    desc: ['Espresso alargado con agua caliente.', 'Espresso lengthened with hot water.', 'Espresso allongé à l\'eau chaude.'],
    sizes: [['Mediano', 0], ['Grande', 0.6]], recipe: [['Café en grano', 18], ['Vasos para llevar', 1]] },
  { cat: 'cafes', name: 'Latte', price: 5.5, cost: 1.4, prep: 4, img: 'latte', allergens: [MILK],
    desc: ['Espresso con abundante leche vaporizada.', 'Espresso with plenty of steamed milk.', 'Espresso avec beaucoup de lait chaud.'],
    sizes: [['Mediano', 0], ['Grande', 0.9], ['Leche de almendra', 0.9]], recipe: [['Café en grano', 18], ['Leche entera', 220], ['Vasos para llevar', 1]] },
  { cat: 'cafes', name: 'Macchiato', price: 4.25, cost: 0.95, prep: 3, img: 'macchiato', allergens: [MILK],
    desc: ['Espresso manchado con un poco de espuma de leche.', 'Espresso marked with a little milk foam.', 'Espresso tacheté d\'un peu de mousse de lait.'],
    recipe: [['Café en grano', 18], ['Leche entera', 30]] },
  { cat: 'cafes', name: 'Café en grano 340 g', en: 'Whole coffee beans 340 g', fr: 'Café en grains 340 g', price: 21, cost: 9, stock: 40, prep: 1, img: 'beans', tax: 'zero', allergens: [],
    desc: ['Tueste medio, para preparar en casa.', 'Medium roast, to brew at home.', 'Torréfaction moyenne, à préparer chez vous.'] },

  { cat: 'tabletas', name: 'Tableta 70 % cacao', en: '70% cacao bar', fr: 'Tablette 70 % cacao', price: 9.5, cost: 3.1, stock: 60, prep: 1, featured: true, img: 'tableta-cacao', tax: 'standard', allergens: [SOY],
    desc: ['Cacao intenso, notas de frutos secos y miel. 80 g.', 'Intense cacao with nut and honey notes. 80 g.', 'Cacao intense, notes de fruits secs et de miel. 80 g.'] },
  { cat: 'tabletas', name: 'Tableta de leche', en: 'Milk chocolate bar', fr: 'Tablette au lait', price: 8.5, cost: 2.7, stock: 60, prep: 1, featured: true, img: 'tableta-leche', tax: 'standard', allergens: [MILK, SOY],
    desc: ['Cremosa, con un final a caramelo. 80 g.', 'Creamy, with a caramel finish. 80 g.', 'Onctueuse, finale caramel. 80 g.'] },
  { cat: 'tabletas', name: 'Tableta blanca con vainilla', en: 'White vanilla bar', fr: 'Tablette blanche vanille', price: 8.5, cost: 2.8, stock: 40, prep: 1, img: 'tableta-blanca', tax: 'standard', allergens: [MILK, SOY],
    desc: ['Manteca de cacao y vainilla natural. 80 g.', 'Cocoa butter and natural vanilla. 80 g.', 'Beurre de cacao et vanille naturelle. 80 g.'] },
  { cat: 'tabletas', name: 'Tableta ruby', en: 'Ruby bar', fr: 'Tablette ruby', price: 9.95, cost: 3.6, stock: 40, prep: 1, fresh: true, img: 'tableta-ruby', tax: 'standard', allergens: [MILK, SOY],
    desc: ['Rosada y afrutada, con un toque ácido. 80 g.', 'Pink and fruity, with a tart touch. 80 g.', 'Rose et fruitée, une pointe acidulée. 80 g.'] },
  { cat: 'tabletas', name: 'Tableta de maple', en: 'Maple bar', fr: 'Tablette à l\'érable', price: 10.5, cost: 3.9, stock: 40, prep: 1, featured: true, fresh: true, img: 'tableta-maple', tax: 'standard', allergens: [MILK, SOY],
    desc: ['Chocolate con leche y azúcar de arce canadiense. 80 g.', 'Milk chocolate with Canadian maple sugar. 80 g.', 'Chocolat au lait et sucre d\'érable canadien. 80 g.'] },

  { cat: 'chocolate-y-cacao', name: 'Chocolate caliente de cacao boliviano', en: 'Bolivian cacao hot chocolate', fr: 'Chocolat chaud au cacao bolivien', price: 5.95, cost: 1.7, prep: 6, featured: true, img: 'hot-chocolate', allergens: [MILK, SOY],
    desc: ['Cacao 70 %, leche y un toque de canela.', '70% cacao, milk and a hint of cinnamon.', 'Cacao 70 %, lait et une touche de cannelle.'],
    sizes: [['Mediano', 0], ['Grande', 1]], recipe: [['Cacao 70%', 35], ['Leche entera', 220], ['Vasos para llevar', 1]] },
  { cat: 'chocolate-y-cacao', name: 'Mocaccino', price: 5.95, cost: 1.6, prep: 5, img: 'mocaccino', allergens: [MILK, SOY],
    desc: ['Espresso con chocolate y leche.', 'Espresso with chocolate and milk.', 'Espresso, chocolat et lait.'],
    recipe: [['Café en grano', 18], ['Cacao 70%', 15], ['Leche entera', 150]] },

  { cat: 'bebidas-frias', name: 'Iced Latte', en: 'Iced Latte', fr: 'Latte glacé', price: 5.75, cost: 1.35, prep: 4, img: 'iced-latte', allergens: [MILK],
    desc: ['Espresso, leche fría y hielo.', 'Espresso, cold milk and ice.', 'Espresso, lait froid et glaçons.'], recipe: [['Café en grano', 18], ['Leche entera', 200]] },
  { cat: 'bebidas-frias', name: 'Frappé de caramelo', en: 'Caramel frappé', fr: 'Frappé caramel', price: 6.75, cost: 1.9, prep: 6, fresh: true, img: 'frappe', allergens: [MILK],
    desc: ['Café frappé con caramelo y crema.', 'Blended coffee with caramel and cream.', 'Café frappé, caramel et crème.'], recipe: [['Café en grano', 18], ['Leche entera', 150]] },
  { cat: 'bebidas-frias', name: 'Cold brew', price: 5.5, cost: 1.25, prep: 2, fresh: true, img: 'cold-brew', allergens: [],
    desc: ['Café infusionado en frío durante 16 horas, servido con hielo.', 'Coffee steeped cold for 16 hours, served over ice.', 'Café infusé à froid pendant 16 heures, servi sur glace.'],
    recipe: [['Café en grano', 25], ['Vasos para llevar', 1]] },
  { cat: 'bebidas-frias', name: 'Smoothie de frutos rojos', en: 'Red berry smoothie', fr: 'Smoothie aux fruits rouges', price: 7.95, cost: 2.6, prep: 5, img: 'smoothie', allergens: [MILK],
    desc: ['Frutillas, moras, plátano y yogur.', 'Strawberries, blackberries, banana and yogurt.', 'Fraises, mûres, banane et yaourt.'], recipe: [['Vasos para llevar', 1]] },

  { cat: 'reposteria', name: 'Croissant de almendra', en: 'Almond croissant', fr: 'Croissant aux amandes', price: 5.25, cost: 1.9, stock: 30, prep: 1, img: 'croissant', allergens: [GLUTEN, MILK, EGG, ALMOND],
    desc: ['Relleno de crema de almendra.', 'Filled with almond cream.', 'Garni de crème d\'amande.'] },
  { cat: 'reposteria', name: 'Brownie de cacao', en: 'Cacao brownie', fr: 'Brownie au cacao', price: 4.5, cost: 1.25, stock: 25, prep: 1, featured: true, img: 'brownie', allergens: [GLUTEN, MILK, EGG, SOY],
    desc: ['Brownie húmedo con cacao boliviano.', 'Moist brownie made with Bolivian cacao.', 'Brownie fondant au cacao bolivien.'] },
  { cat: 'reposteria', name: 'Cheesecake de arándanos', en: 'Blueberry cheesecake', fr: 'Cheesecake aux bleuets', price: 7.5, cost: 2.3, stock: 12, prep: 1, featured: true, img: 'cheesecake', allergens: [GLUTEN, MILK, EGG],
    desc: ['Base de galleta, crema de queso y salsa de arándanos.', 'Biscuit base, cream cheese and blueberry sauce.', 'Base biscuitée, fromage à la crème et coulis de bleuets.'] },
  { cat: 'reposteria', name: 'Galletas con chips de chocolate', en: 'Chocolate chip cookies', fr: 'Biscuits aux pépites de chocolat', price: 4.5, cost: 1.1, stock: 40, prep: 1, img: 'cookies', allergens: [GLUTEN, MILK, EGG, SOY],
    desc: ['Tres galletas horneadas cada mañana.', 'Three cookies baked every morning.', 'Trois biscuits cuits chaque matin.'] },
  { cat: 'reposteria', name: 'Empanadas de queso', en: 'Cheese empanadas', fr: 'Empanadas au fromage', price: 6.5, cost: 1.8, stock: 30, prep: 2, fresh: true, img: 'empanadas', allergens: [GLUTEN, MILK, EGG],
    desc: ['Dos empanadas horneadas rellenas de queso.', 'Two baked empanadas filled with cheese.', 'Deux empanadas cuites au four, fourrées au fromage.'] },

  { cat: 'desayunos', name: 'Desayuno Origen', en: 'Origen breakfast', fr: 'Petit-déjeuner Origen', price: 16.5, cost: 5.6, prep: 12, img: 'breakfast', allergens: [GLUTEN, EGG],
    desc: ['Huevos, pan artesanal, palta y café.', 'Eggs, artisan bread, avocado and coffee.', 'Œufs, pain artisanal, avocat et café.'], recipe: [['Café en grano', 18]] },
  { cat: 'desayunos', name: 'Tostada con palta', en: 'Avocado toast', fr: 'Tartine avocat', price: 13.5, cost: 4.2, prep: 8, img: 'avocado-toast', allergens: [GLUTEN],
    desc: ['Pan de masa madre, palta, tomate y cebollín.', 'Sourdough, avocado, tomato and chives.', 'Pain au levain, avocat, tomate et ciboulette.'] },
];

// Nombres de los tamaños en inglés y francés
const SIZE_NAMES = {
  'Mediano': { en: { name: 'Medium' }, fr: { name: 'Moyen' } }, 'Grande': { en: { name: 'Large' }, fr: { name: 'Grand' } },
  'Leche de almendra': { en: { name: 'Almond milk' }, fr: { name: 'Lait d\'amande' } },
};

// Segunda foto en la ficha de algunos productos (galería del detalle)
const PRODUCT_GALLERY = {
  'Espresso': ['espresso-2', 'Café molido y en grano junto a la cafetera'],
  'Café Origen': ['cafe-origen-2', 'Cerezas de café maduras en la planta'],
  'Chocolate caliente de cacao boliviano': ['hot-chocolate-2', 'Mazorcas de cacao en el árbol'],
  'Cappuccino': ['cappuccino-2', 'Taza humeante recién servida'],
};

// [insumo, unidad, existencia, mínimo, costo por unidad en CAD]
const ITEMS = [
  ['Café en grano', 'g', 8000, 2000, 0.025],
  ['Leche entera', 'ml', 40000, 8000, 0.0022],
  ['Cacao 70%', 'g', 5000, 1000, 0.03],
  ['Vasos para llevar', 'unidad', 600, 150, 0.12],
];

// Barrios céntricos de Toronto. [nombre, costo en CAD, minutos, latitud, longitud]. Costos de ejemplo.
const ZONES = [
  ['Old Toronto / St. Lawrence', 3.99, 20, 43.649, -79.3716],
  ['Downtown (Financial District)', 3.99, 25, 43.648, -79.381],
  ['Distillery District', 4.99, 25, 43.6503, -79.3596],
  ['Queen West', 4.99, 30, 43.6474, -79.404],
  ['The Annex', 5.99, 35, 43.6698, -79.4075],
  ['Yorkville', 5.99, 35, 43.6709, -79.3933],
  ['Liberty Village', 6.49, 35, 43.638, -79.42],
  ['Leslieville', 6.49, 35, 43.662, -79.337],
  ['Midtown (Yonge–Eglinton)', 7.99, 45, 43.7064, -79.3986],
];

// Datos del local de EJEMPLO: el gerente los reemplaza en Configuración. 555-01xx son números reservados para ejemplos.
const SHOP = {
  address: '92 Front St E, Toronto, ON (ejemplo)', city: 'Toronto, Ontario', province: 'ON', timezone: 'America/Toronto',
  latitude: '43.6487', longitude: '-79.3716', phone: '+1 416 555 0142', whatsapp: '',
  delivery_enabled: 'true', prices_include_tax: 'false',
};
// Número con formato de GST/HST que NO pertenece a nadie: solo para que la demostración calcule el impuesto
const DEMO_TAX = { tax_id: '000000000 RT0001', tax_enabled: 'true', legal_name: 'ORIGEN (demostración)' };

const slugify = (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+$/, '');
const media = (n) => (n ? `/media/menu/${n}.webp` : null);
const cents = (v) => Math.round(v * 100);
const listOf = (allergens, i) => allergens.map((a) => a[i]).join(', ');

/** Fila lista para la tabla products. */
function toRow(p) {
  const tr = (locale, i) => ({ name: p[locale] || p.name, description: p.desc[i], ...(p.allergens.length ? { allergens: listOf(p.allergens, i) } : {}) });
  return {
    slug: slugify(p.name), name: p.name, description: p.desc[0], price_cents: cents(p.price), cost_cents: cents(p.cost), stock: p.stock ?? null,
    is_featured: Boolean(p.featured), is_new: Boolean(p.fresh), prep_time_minutes: p.prep, tax_category: p.tax || 'prepared',
    allergens: listOf(p.allergens, 0) || null, translations: { en: tr('en', 1), fr: tr('fr', 2) }, image_url: media(p.img),
  };
}

module.exports = { CATEGORIES, PRODUCTS, SIZE_NAMES, PRODUCT_GALLERY, ITEMS, ZONES, SHOP, DEMO_TAX, slugify, media, cents, toRow };
