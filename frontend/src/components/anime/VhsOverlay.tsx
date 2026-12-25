// Textura de cinta de video: líneas de barrido fijas y grano que salta de posición. En el inicio va completa; en las
// páginas interiores, a menos de la mitad (soft).
// Va en <body> (la transición de página usa filter y descoloca lo "fixed"), no recibe clics y solo mueve un
// mosaico ya dibujado con transform, así no pesa al desplazar. Queda debajo de los diálogos y avisos.
import { createPortal } from 'react-dom';

export function VhsOverlay({ soft = false }: { soft?: boolean }) {
  return createPortal(
    <div className={soft ? 'vhs vhs-suave' : 'vhs'} aria-hidden="true">
      <span className="vhs-grano" />
      <span className="vhs-lineas" />
    </div>,
    document.body,
  );
}
