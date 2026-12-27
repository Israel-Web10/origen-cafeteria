// Portada de cada página en pequeño, montada con los mismos dibujos de la web (public/media/anime): si un dibujo cambia,
// cambia también aquí. Al pasar el ratón las capas se separan, como hacen en la web al bajar.
import type { CSSProperties, PointerEvent } from 'react';
import { useCalmMotion } from '../../context/ConfigContext';
import type { StylePage } from '../showcaseContent';

/** De atrás hacia delante. move: píxeles que se mueve hacia cada lado; w y bottom: su sitio, cuando no llena el cuadro. */
interface Layer { file: string; move: number; w?: string; bottom?: string }

const page = (name: string, files: string[]): Layer[] => files.map((f, i) => ({ file: `tomo/${name}-${f}.svg`, move: [-3, -7, -12, 16][i] }));

const SCENES: Record<StylePage, Layer[]> = {
  // Las mismas medidas de la portada del inicio (themes/ochenta/anime.css), respecto al cuadro en vez de a la ventana
  inicio: [
    { file: 'cielo.svg', move: 0 },
    { file: 'nubes.svg', move: -3, w: 'max(108cqw, 189.5cqh)', bottom: '24cqh' },
    { file: 'ciudad-lejos.svg', move: -6, w: 'max(108cqw, 187.5cqh)', bottom: '20cqh' },
    { file: 'ciudad-cerca.svg', move: -11, w: 'max(108cqw, 166.7cqh)', bottom: '12cqh' },
    { file: 'barra.svg', move: -18, w: 'max(108cqw, 210.5cqh)', bottom: 'calc(var(--w) * -0.04375)' },
  ],
  carta: page('carta', ['fondo', 'atras', 'barra', 'vuelo']),
  promos: page('promos', ['fondo', 'atras', 'maquina', 'vuelo']),
  local: page('local', ['fondo', 'pared', 'mesas', 'hojas']),
};
const TINT: Record<StylePage, string> = { inicio: '#2d1b69', carta: '#ffe7bd', promos: '#ffd6de', local: '#cdeff2' };

export function StyleScene({ page: id, className = '' }: { page: StylePage; className?: string }) {
  const calm = useCalmMotion();
  const lean = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--m', (((e.clientX - box.left) / box.width) * 2 - 1).toFixed(3));
  };
  return (
    <div className={`relative overflow-hidden [container-type:size] ${className}`} style={{ background: TINT[id] }} aria-hidden="true"
      onPointerMove={calm ? undefined : lean} onPointerLeave={(e) => e.currentTarget.style.removeProperty('--m')}>
      {SCENES[id].map((l) => (
        <img key={l.file} src={`/media/anime/${l.file}`} alt="" loading="lazy" decoding="async" draggable={false}
          className="absolute left-1/2 h-auto max-w-none select-none transition-transform duration-500 ease-out motion-reduce:transition-none"
          style={{
            '--w': l.w ?? 'max(107cqw, 171.2cqh)', width: 'var(--w)', aspectRatio: l.w ? undefined : 1.6,
            bottom: l.bottom ?? 'calc((100cqh - var(--w) / 1.6) / 2)',
            transform: `translateX(calc(-50% + var(--m, 0) * ${l.move}px))`,
          } as CSSProperties} />
      ))}
    </div>
  );
}
