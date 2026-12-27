// Osito del acceso elegante: un grabado en oro sobre el papel de la funda. Hace lo mismo que en los demás estilos
// (hooks/useLoginBear.ts); aquí se dibuja en vivo (bearEngraving.ts) y su luz sigue al puntero, como el oro de una etiqueta.
// Se importa con lazy(): solo lo descarga quien llega al acceso.
import { useEffect, useRef, useState } from 'react';
import { useCalmMotion } from '../../context/ConfigContext';
import type { BearProps } from '../../hooks/useLoginBear';
import { engraveBear, type Engraving } from './bearEngraving';
import './engravedBear.css';

const GREEN = '20 53 38'; // el papel de la primera paleta

/** Dónde está el final de lo escrito, visto desde la cabeza del oso: ángulos a la derecha y hacia abajo. */
function lookAt(bear: HTMLElement, gaze: number | null): [number, number] | null {
  const field = document.activeElement;
  if (gaze === null) return null;
  if (!(field instanceof HTMLInputElement)) return [gaze * 0.55, 0.05]; // la muestra del panel, sin formulario
  const from = bear.getBoundingClientRect(), to = field.getBoundingClientRect();
  const x = to.left + ((gaze + 1) / 2) * to.width - (from.left + from.width / 2);
  const y = to.top + to.height / 2 - (from.top + from.height * 0.4);
  const far = Math.max(from.width, 420) * 1.15; // el formulario está un paso por delante del papel
  return [Math.atan2(x, far), Math.atan2(y, far)];
}

export default function EngravedBear({ state, gaze }: BearProps) {
  const calm = useCalmMotion();
  const host = useRef<HTMLDivElement>(null);
  const bear = useRef<Engraving | null>(null);
  const now = useRef({ state, gaze });
  now.current = { state, gaze };
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current!, canvas = el.appendChild(document.createElement('canvas')); // uno por montaje: al irse se cierra
    let gone = false;
    const paper = (getComputedStyle(el).getPropertyValue('--e-tinta').trim() || GREEN).split(/\s+/).map((v) => Number(v) / 255) as [number, number, number];
    engraveBear(canvas, { url: '/media/elegante/oso.bin', paper, still: calm, onReady: () => { if (!gone) setReady(true); } })
      .then((b) => {
        if (gone) { b.dispose(); return; }
        bear.current = b;
        b.set(now.current.state, lookAt(el, now.current.gaze));
      })
      .catch(() => { if (!gone) setFailed(true); }); // sin WebGL 2 queda el mismo grabado, quieto
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') bear.current?.light((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2); };
    if (!calm) window.addEventListener('pointermove', move, { passive: true });
    return () => { gone = true; window.removeEventListener('pointermove', move); bear.current?.dispose(); bear.current = null; canvas.remove(); setReady(false); };
  }, [calm]);

  useEffect(() => { if (host.current) bear.current?.set(state, lookAt(host.current, gaze)); }, [state, gaze]);

  return (
    <div ref={host} aria-hidden data-estado={state} data-listo={ready || failed || undefined} className="oso-grabado">
      {failed && <img src="/media/elegante/oso.webp" alt="" />}
    </div>
  );
}
