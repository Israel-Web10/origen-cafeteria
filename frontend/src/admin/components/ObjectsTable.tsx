// La mesa con los objetos en 3D del estilo elegante, sobre su papel. Se toma de dentro del estilo, que se descarga al llegar
// aquí: si fuera un archivo aparte, también lo pedirían los clientes en su primera visita.
import { lazy, Suspense } from 'react';
import type { ObjectId } from '../../themes/elegante/objetos/objetos';

const Escena = lazy(() => import('../../themes/elegante').then((m) => ({ default: m.Escena })));

/** Cuál está delante, y si la giraron con la mano */
export interface Turn { i: number; own?: boolean }

export function ObjectsTable({ ids, on, setOn, className }: { ids: ObjectId[]; on: Turn; setOn: (on: Turn) => void; className: string }) {
  return (
    <div className={className}>
      <Suspense fallback={null}>
        <Escena className="h-full" ids={ids} index={on.i} led={!on.own} onTurn={(i) => setOn({ i, own: true })} />
      </Suspense>
    </div>
  );
}
