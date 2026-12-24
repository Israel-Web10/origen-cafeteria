// Sabores de las tabletas: colores de la escena 3D y de la portada. Los nombres, precios y existencias salen de la
// carta (categoría "tabletas"); aquí solo está el aspecto. Este archivo no importa three.js: se usa en la portada.
export type FlavourId = 'cacao' | 'leche' | 'blanca' | 'ruby' | 'maple';

export interface Flavour {
  id: FlavourId;
  /** Color del chocolate sólido y del chocolate líquido */
  choc: string;
  liquid: string;
  /** Papel del envoltorio y tinta de la etiqueta */
  paper: string;
  ink: string;
  /** Fondo de la portada (centro y borde) y color de los detalles */
  bg: [string, string];
  accent: string;
  /** true = fondo claro: el texto va oscuro */
  light?: boolean;
  /** Palabras que identifican el sabor en el nombre o la foto del producto */
  match: RegExp;
  /** El mismo sabor en la paleta de anime de los 80 del inicio (ver animeFlavour) */
  pop: Pick<Flavour, 'choc' | 'liquid' | 'paper' | 'ink' | 'bg' | 'accent' | 'light'>;
}

export const FLAVOURS: Flavour[] = [
  { id: 'cacao', choc: '#3d1f12', liquid: '#34170b', paper: '#23402f', ink: '#e9c983', bg: ['#6b3a22', '#1f0f08'], accent: '#e0b562', match: /cacao|70|dark|noir|negr/i,
    pop: { choc: '#8a3f45', liquid: '#8a3f45', paper: '#3ec1d3', ink: '#fff4e0', bg: ['#5a39b0', '#2d1b69'], accent: '#ffb347' } },
  { id: 'leche', choc: '#7b4526', liquid: '#8a4d29', paper: '#e8c48a', ink: '#4a2412', bg: ['#c98a55', '#5d3019'], accent: '#ffe0ae', match: /leche|milk|lait/i,
    pop: { choc: '#c8734e', liquid: '#c8734e', paper: '#ff5e8a', ink: '#fff4e0', bg: ['#ffd08a', '#ffb347'], accent: '#8a1f55', light: true } },
  { id: 'blanca', choc: '#f3e3bd', liquid: '#f8ecd0', paper: '#5b3a24', ink: '#f6e7c4', bg: ['#fbf3df', '#d6b98a'], accent: '#7a4a1e', light: true, match: /blanc|white|vain|vanil/i,
    pop: { choc: '#fff0c4', liquid: '#fff0c4', paper: '#2d1b69', ink: '#ffb347', bg: ['#fff9ec', '#ffe3bf'], accent: '#b22654', light: true } },
  { id: 'ruby', choc: '#c9677a', liquid: '#d8758a', paper: '#6e1931', ink: '#ffd3da', bg: ['#dc8395', '#651d33'], accent: '#ffd9df', match: /ruby|rub[ií]/i,
    pop: { choc: '#ff86a6', liquid: '#ff86a6', paper: '#ffb347', ink: '#2d1b69', bg: ['#ff9db5', '#ff6f97'], accent: '#5a1046', light: true } },
  { id: 'maple', choc: '#8f4d22', liquid: '#b4631c', paper: '#a92c1c', ink: '#ffe3b0', bg: ['#e08a35', '#6d2110'], accent: '#ffd98f', match: /maple|arce|[ée]rable/i,
    pop: { choc: '#b4593a', liquid: '#d98236', paper: '#c93a78', ink: '#fff4e0', bg: ['#8fe3ea', '#3ec1d3'], accent: '#2d1b69', light: true } },
];

export const flavourFor = (text: string, index = 0) => FLAVOURS.find((f) => f.match.test(text)) ?? FLAVOURS[index % FLAVOURS.length];

/** Sabor con los colores del inicio (cel shading); el acceso y las fotos de producto usan los de siempre. */
export const animeFlavour = (f: Flavour): Flavour => ({ ...f, light: undefined, ...f.pop });
