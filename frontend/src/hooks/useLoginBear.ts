// El osito del acceso: qué hace según lo que pasa en el formulario. Está en todos los estilos de la web (themes/); cada uno
// pone su figura y todas reciben lo mismo: el estado y hacia dónde mirar.
import { useReducer, useState } from 'react';
import { bearNext, textPosition, type BearState } from '../lib/bearMachine';

/** `gaze`: hacia dónde mira, de -1 (izquierda) a 1 (derecha); null = al frente. */
export interface BearProps { state: BearState; gaze: number | null }

export function useLoginBear() {
  const [state, tell] = useReducer(bearNext, 'mirar');
  const [gaze, setGaze] = useState<number | null>(null);
  return {
    state, gaze, tell,
    /** En el correo: sigue con la mirada el final de lo escrito */
    follow: (field: HTMLInputElement) => { tell('correo'); setGaze(textPosition(field)); },
    lookAhead: () => setGaze(null),
    /** En la contraseña o el código: se tapa los ojos hasta que se sale del campo */
    hide: () => tell('clave'),
    peek: () => tell('salir'),
  };
}
