// Puente entre React y la tableta en 3D (barScene.ts). Se importa con lazy(): three.js no viaja con el resto de la web.
import { forwardRef, useEffect, useImperativeHandle, useRef, type RefObject } from 'react';
import { createBarScene, type BarScene } from './barScene';
import type { Flavour } from '../../lib/flavours';

export interface BarHandle { setProgress: (p: number) => void }
interface Props { flavour: Flavour; title: string; photo: RefObject<HTMLElement>; above: RefObject<HTMLElement>; className?: string; onReady: () => void; onFail: () => void }

const BarStage = forwardRef<BarHandle, Props>(function BarStage({ flavour, title, photo, above, className, onReady, onFail }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<BarScene | null>(null);
  const first = useRef({ flavour, title, photo, above, onReady, onFail });
  const progress = useRef(0);

  useEffect(() => {
    try {
      const options = first.current;
      scene.current = createBarScene(host.current!, { ...options, photo: options.photo.current!, above: options.above.current! });
      scene.current.setProgress(progress.current);
    } catch { first.current.onFail(); } // sin WebGL: la página muestra la foto
    return () => { scene.current?.dispose(); scene.current = null; };
  }, []);
  useEffect(() => { scene.current?.setFlavour(flavour, title); }, [flavour, title]);
  useImperativeHandle(ref, () => ({ setProgress: (p) => { progress.current = p; scene.current?.setProgress(p); } }), []);

  return <div ref={host} className={className} />;
});
export default BarStage;
