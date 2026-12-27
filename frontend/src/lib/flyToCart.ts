/**
 * El producto "vuela" hasta el carrito de la barra: una copia de la foto sigue un arco, se encoge y, al llegar, el
 * carrito rebota y saltan unas migas de chocolate. Devuelve false si no se animó (movimiento reducido o sin carrito).
 */
export function flyToCart(from: Element, image: string | undefined, calm: boolean): boolean {
  const target = document.querySelector<HTMLElement>('[data-cart-target]');
  if (calm || !target || !from.animate) return false;
  const a = from.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const size = Math.min(130, Math.max(64, a.width * 0.5, a.height * 0.5));
  const ghost = document.createElement('div');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.style.cssText = `position:fixed;z-index:90;pointer-events:none;left:${a.left + a.width / 2 - size / 2}px;top:${a.top + a.height / 2 - size / 2}px;width:${size}px;height:${size}px;border-radius:22%;overflow:hidden;box-shadow:0 18px 40px -12px rgb(var(--c-espresso)/.7);background:linear-gradient(140deg,rgb(var(--c-gold)),rgb(var(--c-espresso)));will-change:transform`;
  if (image) {
    const img = document.createElement('img');
    img.src = image;
    img.alt = '';
    img.style.cssText = 'width:100%;height:100%;object-fit:cover';
    ghost.append(img);
  }
  document.body.append(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const lift = Math.min(-90, dy * 0.5 - 90);
  // Curva: 14 puntos de una parábola, para que el arco se vea continuo
  const frames: Keyframe[] = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14;
    const y = 2 * (1 - t) * t * lift + t * t * dy;
    const s = t < 0.18 ? 1 + t * 1.1 : 1.2 - (t - 0.18) * 1.2;
    return { transform: `translate(${dx * t}px, ${y}px) rotate(${t * 300}deg) scale(${Math.max(0.2, s)})`, opacity: t > 0.93 ? 0.4 : 1, borderRadius: `${22 + t * 28}%` };
  });
  const flight = ghost.animate(frames, { duration: 780, easing: 'cubic-bezier(.45,.05,.55,1)', fill: 'forwards' });
  const land = () => {
    ghost.remove();
    target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.32) rotate(-9deg)' }, { transform: 'scale(.88) rotate(6deg)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 520, easing: 'ease-out' });
    crumbs(b.left + b.width / 2, b.top + b.height / 2);
  };
  flight.onfinish = land;
  flight.oncancel = () => ghost.remove();
  return true;
}

/** Migas de chocolate que saltan desde un punto. */
export function crumbs(x: number, y: number, count = 14) {
  const tones = ['#3d1f12', '#7b4526', '#c98a55', 'rgb(var(--c-gold))'];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    const s = 4 + Math.random() * 7;
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `position:fixed;z-index:91;pointer-events:none;left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;border-radius:${Math.random() > 0.5 ? '2px' : '50%'};background:${tones[i % tones.length]}`;
    document.body.append(el);
    const a = Math.random() * Math.PI * 2;
    const r = 26 + Math.random() * 46;
    el.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px) rotate(200deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${Math.cos(a) * r * 1.2}px, ${Math.sin(a) * r + 70}px) rotate(420deg) scale(.4)`, opacity: 0 },
    ], { duration: 650 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => el.remove();
  }
}
