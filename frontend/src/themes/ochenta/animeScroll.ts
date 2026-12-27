// Parallax de la portada: GSAP ScrollTrigger mueve cada capa a su velocidad y Lenis suaviza la rueda del ratón.
// Se importa con import() desde AnimeHero: GSAP y Lenis no viajan con el resto de la web ni se descargan con
// movimiento reducido o modo ligero.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { isTouchDevice } from '../../lib/ambientMotion';

gsap.registerPlugin(ScrollTrigger);
// En el celular la barra del navegador aparece y desaparece al bajar: no se recalcula todo por eso
ScrollTrigger.config({ ignoreMobileResize: true });

/** Con un diálogo abierto (carrito, producto, chat) la rueda es del diálogo, no de la página. */
const inDialog = (node: HTMLElement) =>
  document.body.style.overflow === 'hidden' || node.getAttribute?.('role') === 'dialog' || !!node.hasAttribute?.('data-lenis-prevent');

/**
 * Arranca el parallax de `hero`. Cada elemento con data-prof baja esa fracción de la altura de la portada mientras
 * sale de pantalla: 0,5 = muy lejos (casi no se mueve), 0 = va con la página, negativo = pasa más rápido que la página.
 * Devuelve la función que lo detiene.
 */
export function startAnimeScroll(hero: HTMLElement): () => void {
  let lenis: Lenis | null = null;
  const tick = (time: number) => lenis?.raf(time * 1000);
  // Con el dedo se deja el desplazamiento natural del teléfono
  if (!isTouchDevice()) {
    lenis = new Lenis({ lerp: 0.11, smoothWheel: true, anchors: true, prevent: inDialog, virtualScroll: ({ deltaX, deltaY }) => Math.abs(deltaY) >= Math.abs(deltaX) });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
  }

  const ctx = gsap.context(() => {
    const tl = gsap.timeline({
      defaults: { ease: 'none', duration: 1 },
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
    });
    hero.querySelectorAll<HTMLElement>('[data-prof]').forEach((el) => {
      tl.to(el, { y: () => Number(el.dataset.prof) * hero.offsetHeight }, 0);
    });
  }, hero);

  return () => {
    ctx.revert();
    gsap.ticker.remove(tick);
    lenis?.destroy();
  };
}
