// Puente entre React y la escena 3D de chocolate (lib/chocolate3d.ts). Se importa con lazy(): three.js no viaja con
// el resto de la web. Si el equipo no tiene WebGL, avisa con onFail y la página muestra la foto de la tableta.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { createStage, type Stage } from '../lib/chocolate3d';
import type { Flavour } from '../lib/flavours';

export interface StageHandle { setProgress: (p: number) => void; shake: () => void; burst: () => void }
interface Props {
  mode: 'story' | 'world';
  flavour: Flavour;
  title: string;
  lift?: number;
  look?: number;
  /** Cel shading (inicio). Se decide al montar. */
  toon?: boolean;
  className?: string;
  onReady?: () => void;
  onFail?: () => void;
}

const ChocolateStage = forwardRef<StageHandle, Props>(function ChocolateStage({ mode, flavour, title, lift = 0, look = 0, toon = false, className, onReady, onFail }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const first = useRef({ flavour, title, onReady, onFail });
  const progress = useRef(0);

  useEffect(() => {
    if (!host.current) return;
    try {
      stage.current = createStage(host.current, { mode, flavour: first.current.flavour, title: first.current.title, toon, onReady: first.current.onReady });
      stage.current.setProgress(progress.current);
    } catch { first.current.onFail?.(); }
    return () => { stage.current?.dispose(); stage.current = null; };
  }, [mode, toon]);
  useEffect(() => { stage.current?.setFlavour(flavour, title); }, [flavour, title]);
  useEffect(() => { stage.current?.setLift(lift); }, [lift]);
  useEffect(() => { stage.current?.setLook(look); }, [look]);
  useImperativeHandle(ref, () => ({
    setProgress: (p) => { progress.current = p; stage.current?.setProgress(p); },
    shake: () => stage.current?.shake(),
    burst: () => stage.current?.burst(),
  }), []);

  return <div ref={host} className={className} />;
});
export default ChocolateStage;
