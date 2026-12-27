// Qué objeto acompaña a cada cosa. Este archivo no trae three.js: lo usan las páginas.
import type { Category } from '../../../types';

export type ObjectId = 'taza' | 'tableta' | 'chocolatera' | 'vaso' | 'croissant' | 'huevo' | 'mazorca' | 'bombonera';

/** Los que llevan loza o papel del color de la marca: su foto existe en las cuatro paletas */
const INKED: ObjectId[] = ['taza', 'vaso', 'croissant', 'huevo', 'bombonera'];
/** Foto fija de cada objeto, hecha desde la misma escena: se ve mientras carga y cuando no hay animación.
 *  `closed`: antes de abrirse (la caja cerrada, la taza boca abajo…). La mazorca vive en la franja oscura; en la mesa clara, su sombra es otra. */
export const still = (id: ObjectId, closed = false, palette = 'espresso', dark = false) =>
  `/media/elegante/objetos/foto-${id}${closed ? '-cerrada' : id === 'mazorca' && !dark ? '-clara' : ''}${INKED.includes(id) && palette !== 'espresso' ? `-${palette}` : ''}.webp`;

const BY_SLUG: Record<string, ObjectId> = {
  cafes: 'taza', tabletas: 'tableta', 'chocolate-y-cacao': 'chocolatera', 'bebidas-frias': 'vaso', reposteria: 'croissant', desayunos: 'huevo',
};
/** El objeto de una categoría. Si el gerente le puso su propia foto, manda la foto (null). Una categoría nueva sin foto lleva la mazorca, el emblema de la casa. */
export const objectFor = (c: Category): ObjectId | null =>
  (c.image_url && !c.image_url.startsWith('/media/') ? null : BY_SLUG[c.slug] ?? (c.image_url ? null : 'mazorca'));
