// Los objetos en 3D del estilo elegante: se gira la mesa con la mano o se elige uno por su nombre, y la ficha cuenta dónde sale.
import { useState } from 'react';
import type { ObjectId } from '../../themes/elegante/objetos/objetos';
import type { showcase } from '../showcaseContent';
import { ObjectsTable, type Turn } from './ObjectsTable';

export function ObjectsDemo({ design }: { design: ReturnType<typeof showcase>['arch']['design'] }) {
  const ids = Object.keys(design.objects) as ObjectId[];
  const [on, setOn] = useState<Turn>({ i: 0 });
  const [name, text] = design.objects[ids[on.i]];
  return (
    <section className="papel-e mt-7 grid items-center overflow-hidden rounded-card bg-[rgb(var(--e-hoja))] text-[rgb(var(--e-letra))] ring-1 ring-espresso/10 lg:grid-cols-[1.15fr_1fr]">
      <ObjectsTable className="h-72 sm:h-[26rem] [--aire:1.16]" ids={ids} on={on} setOn={setOn} />
      <div className="px-5 pb-6 sm:p-8">
        <h4 className="text-xl text-[rgb(var(--e-tinta))]">{design.objectsTitle}</h4>
        <p className="mt-1 text-sm">{design.objectsText}</p>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={design.objectsTitle}>
          {ids.map((id, i) => (
            <button key={id} onClick={() => setOn({ i })} aria-pressed={i === on.i} className={`chip ${i === on.i ? 'border-[rgb(var(--e-tinta))] bg-[rgb(var(--e-tinta))] text-white' : 'border-[rgb(var(--e-tinta)/0.25)] hover:bg-[rgb(var(--e-hoja-honda))]'}`}>
              {design.objects[id][0]}
            </button>
          ))}
        </div>
        <div className="mt-5 min-h-[7.4rem] border-t border-[var(--hilo)] pt-4" aria-live="polite">
          <p className="font-semibold text-[rgb(var(--e-tinta))]">{name}</p>
          <p className="mt-1">{text}</p>
        </div>
        <p className="mt-4 text-sm">{design.objectsNote}</p>
      </div>
    </section>
  );
}
