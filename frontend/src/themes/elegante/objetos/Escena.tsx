// Un objeto (o una mesa con varios) dentro de una página. Primero se ve su foto fija; la escena en 3D se carga cuando está
// cerca, empieza en la misma postura y la releva. Sin animaciones (modo ligero, movimiento reducido, sin WebGL) queda la foto.
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useCalmMotion, useConfig } from '../../../context/ConfigContext';
import { wants3D } from '../../../lib/wants3D';
import type { Table } from './mesa';
import { still, type ObjectId } from './objetos';
import '../papel.css';
import './escena.css';

const MesaViva = lazy(() => import('./MesaViva'));

interface Props {
  ids: (ObjectId | null)[];
  index?: number;
  led?: boolean;
  /** La giraron con la mano: `done`, al soltarla */
  onTurn?: (index: number, done: boolean) => void;
  /** Cuánto se abre lo que se abre, de 0 a 1. 'bajar': según se baja por la página */
  open?: number | 'bajar';
  /** Cómo está antes de que alguien lo vea */
  from?: number;
  dark?: boolean;
  /** Fotos para los sitios sin objeto */
  photos?: (string | undefined)[];
  /** A dónde lleva hacer clic. Es un atajo: la página tiene además su enlace de verdad */
  to?: string;
  className?: string;
}

export function Escena({ ids, index = 0, led = true, onTurn, open = 1, from, dark = false, photos, to, className = '' }: Props) {
  const calm = useCalmMotion();
  const palette = useConfig().settings.brand_palette || 'espresso';
  const [box, setBox] = useState<HTMLElement | null>(null);
  const table = useRef<Table | null>(null);
  const [able, setAble] = useState(wants3D);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const [ready, setReady] = useState(false);
  const show3D = able && !calm && ids.some(Boolean);
  const alive = show3D && ready;
  const end = open === 'bajar' ? 1 : open;
  const start = open === 'bajar' ? 0 : from ?? end;

  useEffect(() => {
    if (!box) return;
    const close = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); close.disconnect(); } }, { rootMargin: '80% 0px' });
    let pause = 0; // un instante para ver cómo está antes de que se mueva
    const inside = new IntersectionObserver(([e]) => { if (e.isIntersecting) { pause = window.setTimeout(() => setSeen(true), 450); inside.disconnect(); } }, { threshold: 0.55 });
    close.observe(box);
    inside.observe(box);
    return () => { clearTimeout(pause); close.disconnect(); inside.disconnect(); };
  }, [box]);
  useEffect(() => { if (!show3D) setReady(false); }, [show3D]);
  useEffect(() => { if (seen && alive) table.current?.greet(); }, [seen, alive]);

  // Se abre al ritmo de quien baja, sin pasar por React
  useEffect(() => {
    if (open !== 'bajar' || !alive || !box) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const { top, height } = box.getBoundingClientRect();
      const h = window.innerHeight;
      table.current?.setOpen(Math.min(1, Math.max(0, (h * 0.86 - (top + height * 0.5)) / (h * 0.4))));
    };
    const onScroll = () => { raf ||= requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, [open, alive, box]);

  const inside: ReactNode = (
    <>
      {!alive && ids.map((id, i) => id && (i === index || !show3D) && (
        <img key={i} src={still(id, (show3D ? start : end) < 0.5, palette, dark)} alt="" loading="lazy" decoding="async" draggable={false} data-on={i === index || undefined} className="escena-foto" />
      ))}
      {photos?.map((src, i) => src && !ids[i] && (
        <img key={i} src={src} alt="" loading="lazy" decoding="async" draggable={false} data-on={i === index || undefined} className="escena-propia" />
      ))}
      {show3D && near && (
        <Suspense fallback={null}>
          <MesaViva key={palette} ids={ids} index={index} led={led} open={open === 'bajar' ? 0 : seen ? open : start} dark={dark} table={table} onTurn={onTurn} onReady={() => setReady(true)} onFail={() => setAble(false)} />
        </Suspense>
      )}
    </>
  );
  const props = { ref: setBox, className: `escena ${className}`, 'data-viva': alive || undefined, 'aria-hidden': true } as const;
  return to ? <Link {...props} to={to} tabIndex={-1} draggable={false}>{inside}</Link> : <div {...props}>{inside}</div>;
}
