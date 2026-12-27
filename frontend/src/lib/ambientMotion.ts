// Movimiento "de ambiente" para las escenas con profundidad (fachada, portada).
// En la computadora sigue al ratón. En el celular, donde no hay ratón:
//   1) el giroscopio, si el teléfono lo informa sin pedir permiso (Android); inclinar el teléfono mueve la escena,
//   2) el dedo mientras toca la pantalla,
//   3) y si no hay ninguno de los dos, un vaivén lento y suave para que la escena no quede inmóvil.
// px y py van de -1 a 1. Se pausa cuando la escena no está en pantalla o la pestaña está oculta.
import { useEffect, type RefObject } from 'react';
import type { MotionValue } from 'framer-motion';

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

export const isTouchDevice = () => typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches;

export function useAmbientParallax(px: MotionValue<number>, py: MotionValue<number>, enabled: boolean, target?: RefObject<Element | null>) {
  useEffect(() => {
    if (!enabled) return;
    const touch = isTouchDevice();
    let gyro = false;
    let touching = false;
    let visible = true;
    let raf = 0;
    const start = performance.now();

    const onMove = (e: PointerEvent) => {
      if (visible && (e.pointerType === 'mouse' || touching)) {
        px.set(clamp((e.clientX / window.innerWidth) * 2 - 1));
        py.set(clamp((e.clientY / window.innerHeight) * 2 - 1));
      }
    };
    const onDown = (e: PointerEvent) => { if (e.pointerType !== 'mouse') touching = true; };
    const onUp = () => { touching = false; };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null || touching || !visible) return;
      gyro = true;
      // Teléfono vertical en la mano: beta ≈ 45° es la posición de reposo
      px.set(clamp(e.gamma / 22));
      py.set(clamp((e.beta - 45) / 22));
    };
    // Fuera de la pantalla no pide cuadros: el celular descansa
    const sway = (now: number) => {
      raf = visible ? requestAnimationFrame(sway) : 0;
      if (gyro || touching || !visible || document.hidden) return;
      const s = (now - start) / 1000;
      px.set(Math.sin(s * 0.45) * 0.55);
      py.set(Math.sin(s * 0.31 + 1) * 0.35);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    let io: IntersectionObserver | undefined;
    if (target?.current) {
      io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (touch && visible && !raf) raf = requestAnimationFrame(sway);
      });
      io.observe(target.current);
    }
    if (touch) {
      window.addEventListener('pointerdown', onDown, { passive: true });
      window.addEventListener('pointerup', onUp, { passive: true });
      window.addEventListener('pointercancel', onUp, { passive: true });
      window.addEventListener('deviceorientation', onTilt);
      raf = requestAnimationFrame(sway);
    }
    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('deviceorientation', onTilt);
    };
  }, [enabled, px, py, target]);
}
