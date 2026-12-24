// Textura de cinta de video sobre todo el inicio: líneas de barrido fijas y grano que salta de posición.
// Va en <body> (la transición de página usa filter y descoloca lo "fixed"), no recibe clics y solo mueve un
// mosaico ya dibujado con transform, así no pesa al desplazar. Queda debajo de los diálogos y avisos.
import { createPortal } from 'react-dom';

export function VhsOverlay() {
  return createPortal(
    <div className="vhs" aria-hidden="true">
      <span className="vhs-grano" />
      <span className="vhs-lineas" />
    </div>,
    document.body,
  );
}
