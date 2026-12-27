// Máquina de estados del osito del acceso, común a todos los estilos de la web (hooks/useLoginBear.ts). Son cuatro estados y
// una tabla: lo que no está en la tabla no cambia nada, así un evento a destiempo nunca deja al osito en una pose equivocada.
export type BearState = 'mirar' | 'taparse' | 'celebrar' | 'triste';
/** correo / clave: se entra o se escribe en ese campo · salir: se deja la contraseña · bien / mal: respuesta del servidor */
export type BearEvent = 'correo' | 'clave' | 'salir' | 'bien' | 'mal';

const NEXT: Record<BearState, Partial<Record<BearEvent, BearState>>> = {
  mirar: { clave: 'taparse', bien: 'celebrar', mal: 'triste' },
  taparse: { correo: 'mirar', salir: 'mirar', bien: 'celebrar', mal: 'triste' },
  triste: { correo: 'mirar', clave: 'taparse', bien: 'celebrar' },
  celebrar: {}, // final: la página cambia
};

export const bearNext = (state: BearState, event: BearEvent): BearState => NEXT[state][event] ?? state;

let pen: CanvasRenderingContext2D | null = null;
/** Dónde termina el texto escrito dentro del campo: -1 = borde izquierdo … 1 = borde derecho. */
export function textPosition(field: HTMLInputElement): number {
  pen ??= document.createElement('canvas').getContext('2d');
  const css = getComputedStyle(field);
  const left = parseFloat(css.paddingLeft);
  const inner = field.clientWidth - left - parseFloat(css.paddingRight);
  if (!pen || inner <= 0) return 0;
  pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
  // Los campos de correo no dejan leer el cursor (selectionStart es null): se usa el final del texto
  const end = field.selectionStart ?? field.value.length;
  const x = pen.measureText(field.value.slice(0, end)).width - field.scrollLeft;
  return Math.min(1, Math.max(0, x / inner)) * 2 - 1;
}
