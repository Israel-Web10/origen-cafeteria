// Puente entre React y la mesa en 3D (mesa.ts). Se importa con lazy() desde Escena.tsx.
import { useEffect, useRef, type MutableRefObject } from 'react';
import { createTable, type Table } from './mesa';
import type { ObjectId } from './objetos';
import { pause } from './pausa';

interface Props {
  ids: (ObjectId | null)[];
  index: number;
  /** El cambio de índice lo pidió la página (si vino de girar la mesa con la mano, ella ya está ahí) */
  led: boolean;
  open: number;
  dark: boolean;
  table: MutableRefObject<Table | null>;
  onTurn?: (index: number, done: boolean) => void;
  onReady: () => void;
  onFail: () => void;
}

export default function MesaViva({ ids, index, led, open, dark, table, ...on }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const now = useRef({ index, open, on });
  now.current = { index, open, on };
  const key = ids.join();
  const count = ids.length;

  useEffect(() => {
    const el = host.current!;
    const css = getComputedStyle(el);
    const colour = (name: string) => `rgb(${css.getPropertyValue(name).trim().split(/\s+/).join(',')})`;
    let gone = false;
    pause().then(() => {
      if (gone) return;
      table.current = createTable(el, {
        ids: key.split(',').map((id) => (id || null) as ObjectId | null), index: now.current.index, open: now.current.open, dark,
        ink: colour('--e-tinta'), paper: colour(dark ? '--e-tinta' : '--e-hoja'),
        margin: (parseFloat(css.getPropertyValue('--aire')) || 1) * (count > 1 ? 1 : 1.25), onTurn: (i, done) => now.current.on.onTurn?.(i, done), onReady: () => now.current.on.onReady(), onFail: () => now.current.on.onFail(),
      });
    }).catch(() => now.current.on.onFail()); // sin WebGL: se queda la foto
    return () => { gone = true; table.current?.dispose(); table.current = null; };
  }, [key, count, dark, table]);
  useEffect(() => { if (led) table.current?.turnTo(index); }, [index, led, table]);
  useEffect(() => { table.current?.setOpen(open); }, [open, table]);

  return <div ref={host} className={`escena-viva ${count > 1 ? '' : 'suelta'}`} />;
}
