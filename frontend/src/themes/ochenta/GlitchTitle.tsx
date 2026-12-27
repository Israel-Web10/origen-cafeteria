// Título grande con descuadre de color RGB, como una cinta mal ajustada: cada pocos segundos, durante medio segundo,
// una copia turquesa y otra rosa se corren a los lados en franjas. Entre un salto y otro no hay nada animándose.
import { createElement, useEffect, useRef } from 'react';
import { useCalmMotion } from '../../context/ConfigContext';

const BURST_MS = 560;

export function GlitchTitle({ text, lines, as = 'h1', className = '', style }: {
  text: string; lines: string[]; as?: 'h1' | 'h2'; className?: string; style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLElement>(null);
  const calm = useCalmMotion();

  useEffect(() => {
    const el = ref.current;
    if (calm || !el) return;
    let visible = true;
    let timer = 0;
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(el);
    const burst = () => {
      if (visible && !document.hidden) {
        el.classList.add('en-glitch');
        window.setTimeout(() => el.classList.remove('en-glitch'), BURST_MS);
      }
      timer = window.setTimeout(burst, 3200 + Math.random() * 2600);
    };
    timer = window.setTimeout(burst, 1400);
    return () => { window.clearTimeout(timer); io.disconnect(); el.classList.remove('en-glitch'); };
  }, [calm]);

  return createElement(as, { ref, className: `titulo80 ${className}`, style, 'aria-label': text },
    lines.map((l, i) => <span key={i} aria-hidden="true" className="renglon" data-texto={l}>{l}</span>));
}
