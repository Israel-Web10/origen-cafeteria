// Trama de puntos que se aparta del ratón (un solo canvas). Solo se redibuja mientras algo se mueve.
import { useEffect, useRef } from 'react';
import { useCalmMotion } from '../context/ConfigContext';

export function DotGrid({ colour = '#e0b562', gap = 34, dot = 1.2, className = '' }: { colour?: string; gap?: number; dot?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const calm = useCalmMotion();
  const tone = useRef(colour);
  const paint = useRef<() => void>(() => {});
  useEffect(() => { tone.current = colour; paint.current(); }, [colour]);

  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let raf = 0;
    const m = { x: -999, y: -999, tx: -999, ty: -999, power: 0, on: false };
    const draw = () => {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      g.fillStyle = tone.current;
      for (let y = gap / 2; y < h; y += gap) {
        for (let x = gap / 2; x < w; x += gap) {
          const dx = x - m.x;
          const dy = y - m.y;
          const d = Math.hypot(dx, dy);
          const f = Math.max(0, 1 - d / 170) * m.power;
          g.globalAlpha = 0.16 + f * 0.7;
          g.beginPath();
          g.arc(x + (dx / (d || 1)) * f * 20, y + (dy / (d || 1)) * f * 20, dot + f * 2.6, 0, 7);
          g.fill();
        }
      }
    };
    paint.current = draw;
    const resize = () => { w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; draw(); };
    const ro = new ResizeObserver(resize);
    ro.observe(c);
    const loop = () => {
      m.x += (m.tx - m.x) * 0.16;
      m.y += (m.ty - m.y) * 0.16;
      m.power += ((m.on ? 1 : 0) - m.power) * 0.09;
      draw();
      raf = Math.abs(m.tx - m.x) + Math.abs(m.ty - m.y) > 0.3 || (m.on ? m.power < 0.98 : m.power > 0.02) ? requestAnimationFrame(loop) : 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = c.getBoundingClientRect();
      if (m.x < -900) { m.x = e.clientX - r.left; m.y = e.clientY - r.top; }
      m.tx = e.clientX - r.left;
      m.ty = e.clientY - r.top;
      m.on = m.ty > -80 && m.ty < h + 80;
      if (!raf && (m.on || m.power > 0.02)) raf = requestAnimationFrame(loop);
    };
    if (!calm) window.addEventListener('pointermove', move, { passive: true });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('pointermove', move); };
  }, [gap, dot, calm]);
  return <canvas ref={ref} className={`pointer-events-none w-full h-full ${className}`} aria-hidden />;
}
