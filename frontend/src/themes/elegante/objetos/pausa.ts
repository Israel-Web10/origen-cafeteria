// Preparar un objeto en 3D da un tirón corto a la página. Se hace cuando quien mira no la está moviendo.
let moved = 0;
window.addEventListener('scroll', () => { moved = performance.now(); }, { passive: true });

const wait = (ms: number) => new Promise<void>((ok) => { setTimeout(ok, ms); });
/** Espera a que la página esté quieta y el navegador libre; como mucho, `most` milisegundos */
export async function pause(most = 900) {
  const from = performance.now();
  while (performance.now() - moved < 160 && performance.now() - from < most) await wait(50);
  await new Promise<void>((ok) => { if ('requestIdleCallback' in window) requestIdleCallback(() => ok(), { timeout: 400 }); else setTimeout(ok, 60); });
}
