// La mesa: los objetos viajan por el hilo dorado como en una bandeja giratoria y el elegido queda delante, en foco.
//   - La mesa tiene peso: arranca, se pasa un poco y se asienta. Lo que lleva encima lo nota (el café se mece, la torre se retuerce).
//   - Se gira con el dedo o con el ratón, y sigue por inercia. Si solo hay un objeto, lo que gira es él.
//   - Dibuja solo cuando algo se mueve. Si nadie toca nada durante un rato, descansa y no gasta batería.
// Se carga aparte (import dinámico): three.js no viaja con el resto de la web.
import { Color, Group, Mesh, PerspectiveCamera, Vector2, type Points, type ShaderMaterial, type Texture } from 'three';
import { OBJECTS, type Live, type ObjectDef } from './catalogo';
import { loadPieces } from './glb';
import { borrowLamp, type Lamp } from './lampara';
import { clamp, lerp, smooth, Spring } from './muelle';
import type { ObjectId } from './objetos';
import { pause } from './pausa';
import { contact, FOLDER, loadTexture, makeStudio, thread } from './studio';
import { steam } from './vapor';

export interface TableOptions {
  /** Un sitio de la mesa por cada elemento; null: ahí la página pone una foto */
  ids: (ObjectId | null)[];
  index: number;
  open: number;
  /** Colores de la página: la loza y el papel donde cae la sombra */
  ink: string;
  paper: string;
  dark: boolean;
  /** Aire alrededor del encuadre (las fotos fijas llevan más, para que no se corte la sombra) */
  margin?: number;
  /** Alguien gira la mesa con la mano y pasa por delante este; `done`: la soltó y ahí se queda */
  onTurn?: (index: number, done: boolean) => void;
  onReady: () => void;
  onFail: () => void;
}
export interface Table {
  turnTo: (index: number) => void;
  /** Cuánto se abre lo que se abre, de 0 a 1 */
  setOpen: (k: number) => void;
  /** Acaba de verse: hace su gesto */
  greet: () => void;
  dispose: () => void;
}

const RADIUS = 2.7;
const FOV = 26;
const LOOK = (24 * Math.PI) / 180; // la mesa se mira un poco desde arriba
const TAU = Math.PI * 2;
const RESTED = 99; // segundos: su gesto ya terminó
const wrap = (a: number) => a - TAU * Math.round(a / TAU);

interface Slot {
  id: ObjectId | null;
  holder: Group;
  show: { value: number };
  live?: Live;
  def?: ObjectDef;
  vapour?: ReturnType<typeof steam>;
  casters: Mesh[];
  casts: boolean;
  seen: boolean;
  /** De 0 a 1 cuando termina de cargar: entra poco a poco */
  grown: number;
  since: number;
  front: boolean;
}

export async function build(id: ObjectId, ink: Color, show: { value: number }, lamp: Lamp): Promise<Live> {
  const def = OBJECTS[id];
  const names = Object.entries(def.textures ?? {});
  const [pieces, ...maps] = await Promise.all([
    lamp.once(`${id}.glb`, () => loadPieces(`${FOLDER}${id}.glb`)),
    ...names.map(([, t]) => lamp.once(t.file, () => loadTexture(t.file, t))),
  ]) as [Awaited<ReturnType<typeof loadPieces>>, ...Texture[]];
  for (const t of maps) lamp.renderer.initTexture(t); // a la tarjeta gráfica ya, y no a mitad de un giro
  const context = { ink, textures: Object.fromEntries(names.map(([k], i) => [k, maps[i]])) };
  const live: Live = { group: new Group(), pieces: {}, home: {}, materials: {}, meshes: [], springs: {} };
  for (const piece of pieces) {
    const g = new Group();
    g.position.copy(piece.origin);
    for (const part of piece.parts) {
      const m = new Mesh(part.geometry, live.materials[part.material] ??= def.materials[part.material](context));
      m.castShadow = m.receiveShadow = true;
      live.meshes.push(m);
      g.add(m);
    }
    live.pieces[piece.name] = g;
    live.home[piece.name] = piece.origin.clone();
    live.group.add(g);
  }
  def.arrange?.(live, context);
  for (const m of Object.values(live.materials)) m.userData.show = show;
  live.group.scale.setScalar(def.scale);
  if (def.shift) live.group.position.set(def.shift[0], 0, def.shift[1]);
  return live;
}

export function createTable(host: HTMLElement, o: TableOptions): Table {
  const canvas = document.createElement('canvas');
  const out = canvas.getContext('2d');
  const lamp = borrowLamp();
  if (!out) { lamp.release(); throw new Error('sin lienzo'); }
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  host.appendChild(canvas);
  const grip = host.parentElement ?? host; // lo que se agarra es su marco: el lienzo puede salirse de él para no cortar la sombra
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const ink = new Color(o.ink);
  const studio = makeStudio(lamp, { paper: new Color(o.paper), dark: o.dark, small: touch || host.clientWidth < 480 });
  const camera = new PerspectiveCamera(FOV, 1, 0.5, 30);
  const count = o.ids.length;
  const step = count > 1 ? TAU / Math.max(count, 5) : 0;
  const turn = Math.max(count, 5); // con pocas categorías quedan sitios vacíos: la mesa no se aprieta ni se estira
  const slots: Slot[] = o.ids.map((id) => ({ id, holder: new Group(), show: { value: 1 }, casters: [], casts: true, seen: false, grown: 0, since: RESTED, front: false }));
  slots.forEach((s) => studio.scene.add(s.holder));
  const hilo = step ? thread(RADIUS) : null;
  if (hilo) studio.scene.add(hilo);

  let index = o.index;
  let { open } = o;
  let target = -index * step;
  slots[index].front = true;
  const ring = new Spring(target, 19, 0.76);
  const was = { x: target, v: 0 };
  const spin = new Spring(0, 9, 0.8);
  const look = { x: new Spring(0, 26, 1), y: new Spring(0, 26, 1), tx: 0, ty: 0 };
  const shot = OBJECTS[o.ids[index] ?? 'taza'].view;
  const view = { y: new Spring(shot.y, 18, 0.95), tall: new Spring(shot.tall, 18, 0.95), wide: new Spring(shot.wide, 18, 0.95) };
  const idle = new Spring(0, 3, 1);
  const push = new Vector2();
  let drag: { x: number; at: number; v: number } | null = null;
  let far = 0; // cuánto se arrastró: distingue girar la mesa de hacer clic
  let free = 0; // velocidad que lleva el objeto al soltarlo
  let time = 0;
  let awake = 0; // hasta cuándo dura el vaivén de reposo
  const stir = () => { awake = performance.now() + (touch ? 9000 : 24000); };

  /** Lo deja asentado, sin que se vea el camino: abierto si está delante, recogido si espera su turno */
  const still = new Vector2();
  const settle = (s: Slot, here: number) => { for (let i = 0; i < 4; i++) s.def?.pose?.(s.live!, { here, since: RESTED, push: still, time, open }, 1); };
  const slotAt = (x: number) => ((Math.round(-x / step) % turn) + turn) % turn;

  /** Mueve todo un paso. 2: algo se mueve · 1: solo el vaivén de reposo · 0: quieto */
  function update(dt: number): 0 | 1 | 2 {
    time += dt;
    let busy = !!drag;
    if (step) {
      if (!drag) { ring.step(target, dt); busy = ring.busy(target); }
      if (dt) {
        const v = (ring.x - was.x) / dt;
        push.set(lerp(push.x, clamp((v - was.v) / dt, -40, 40), 0.35), clamp(v * v * 2, 0, 20));
        was.x = ring.x;
        was.v = v;
      }
    } else {
      push.multiplyScalar(0.8);
      if (Math.abs(free) > 0.3) { spin.x += free * dt; free *= Math.exp(-dt * 2.2); spin.v = 0; busy = true; }
      else if (!drag) { const rest = Math.round(spin.x / TAU) * TAU; spin.step(rest, dt); busy ||= spin.busy(rest); }
    }
    if (hilo) { const { uDrawn } = hilo.material.uniforms; if (uDrawn.value < 1) { uDrawn.value = Math.min(1, uDrawn.value + dt / 1.1); busy = true; } }
    look.x.step(look.tx, dt);
    look.y.step(look.ty, dt);
    busy ||= look.x.busy(look.tx, 0.004) || look.y.busy(look.ty, 0.004);
    const resting = performance.now() < awake ? 1 : 0;
    idle.step(resting, dt);

    let steaming = false;
    slots.forEach((s, i) => {
      const { live, def, holder } = s;
      const at = wrap(ring.x + i * step);
      const away = step ? Math.abs(at) / step : 0; // 0: delante · 1: en el sitio de al lado
      holder.position.set(Math.sin(at) * RADIUS, 0, (Math.cos(at) - 1) * RADIUS);
      if (!live || !def) return;
      if (s.grown < 1) { s.grown = Math.min(1, s.grown + dt / 0.6); busy = true; }
      s.show.value = smooth(1, 0.66, away) * s.grown;
      holder.visible = s.show.value > 0.004;
      const near = smooth(0.95, 0.12, away);
      const front = i === index && near > 0.5;
      if (front && !s.front) s.since = 0; // llega delante: empieza su gesto
      else if (front) s.since += dt;
      else s.since = RESTED;
      s.front = front;
      if (!holder.visible) { if (s.seen) settle(s, 0); s.seen = false; return; }
      s.seen = true;
      if ((near > 0.3) !== s.casts) { s.casts = !s.casts; for (const m of s.casters) m.castShadow = s.casts; }
      busy = (def.pose?.(live, { here: near, since: s.since, push, time, open }, dt) ?? false) || busy;
      live.group.rotation.y = def.yaw + at * 0.35 + (i === index ? spin.x + Math.sin(time * 0.5) * 0.09 * idle.x : 0);
      if (s.vapour) {
        const force = near * near * idle.x * smooth(0.9, 1, live.springs.fill?.x ?? 1) * s.grown;
        s.vapour.uniforms.uTime.value = time;
        s.vapour.uniforms.uForce.value = force * (o.dark ? 0.3 : 0.2);
        s.vapour.mesh.visible = force > 0.01;
        steaming ||= s.vapour.mesh.visible;
      }
    });

    const v = OBJECTS[o.ids[index] ?? 'taza'].view;
    view.y.step(v.y, dt); view.tall.step(v.tall, dt); view.wide.step(v.wide, dt);
    busy ||= view.y.busy(v.y) || view.tall.busy(v.tall) || view.wide.busy(v.wide);
    const d = (Math.max(view.tall.x, view.wide.x / camera.aspect) * (o.margin ?? 1)) / 2 / Math.tan((FOV * Math.PI) / 360);
    const [side, up] = [look.x.x * 0.13, LOOK + look.y.x * 0.07];
    camera.position.set(Math.sin(side) * Math.cos(up) * d, view.y.x + Math.sin(up) * d, Math.cos(side) * Math.cos(up) * d);
    camera.lookAt(0, view.y.x, 0);
    return busy ? 2 : steaming || resting || idle.x > 0.004 ? 1 : 0;
  }

  let raf = 0;
  let last = 0;
  let slow = false;
  let ready = false;
  let visible = false;
  let disposed = false;
  const paint = () => lamp.draw(studio.scene, camera, out);
  // En un teléfono modesto baja la resolución hasta que gira con soltura. Si no se nota (ahorro de batería a 30 imágenes por segundo), la devuelve
  let quality = 1;
  const pace = { ms: 16, n: 0, before: 0, done: false, sum: 0, frames: 0 };
  const adapt = (ms: number) => {
    pace.sum += Math.min(ms, 2000);
    pace.frames++;
    if (pace.sum > 4000) {
      if (pace.frames < 24) { o.onFail(); return; } // menos de 6 por segundo: no puede con ello y vuelve la foto
      pace.sum = pace.frames = 0;
    }
    if (pace.done || ms > 120) return;
    pace.ms = lerp(pace.ms, ms, 0.1);
    if (++pace.n < 40) return;
    pace.n = 0;
    const { before } = pace;
    pace.before = 0;
    if (before && pace.ms > before * 0.88) { quality /= 0.72; pace.done = true; }
    else if (pace.ms > 25 && quality > 0.5) { quality *= 0.72; pace.before = pace.ms; }
    else return;
    resize();
  };
  const frame = (now: number) => {
    raf = 0;
    if (disposed) return;
    const going = visible && !document.hidden;
    if (slow && now - last < 30) { if (going) raf = requestAnimationFrame(frame); return; } // en reposo bastan 30 por segundo
    const passed = now - last;
    const moving = update(clamp(passed / 1000, 0, 0.05));
    last = now;
    paint();
    if (moving === 2 && !slow) adapt(passed);
    slow = moving === 1;
    if (moving && going) raf = requestAnimationFrame(frame);
  };
  function wake() {
    slow = false;
    if (raf || !ready || !visible || disposed || document.hidden) return;
    last = performance.now() - 16;
    raf = requestAnimationFrame(frame);
  }

  function resize() {
    const [w, h] = [host.clientWidth, host.clientHeight];
    if (!w || !h) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.1e6 / (w * h))) * quality;
    const [cw, ch] = [Math.round(w * ratio), Math.round(h * ratio)];
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (const s of slots) { const snow = s.live?.pieces.azucar as Points | undefined; if (snow) (snow.material as ShaderMaterial).uniforms.uSize.value = ch * 0.034; }
    if (ready) { update(0); paint(); wake(); }
  }

  // Carga: primero el que está delante; los demás, de uno en uno y en las pausas, empezando por el más cercano
  async function place(s: Slot) {
    if (!s.id || s.live || disposed) return;
    const def = OBJECTS[s.id];
    const live = await build(s.id, ink, s.show, lamp);
    if (disposed) return;
    const inner = new Group();
    inner.add(live.group, contact(def.contact[0], def.contact[1], o.dark, s.show));
    if (def.steam) {
      const { at: [x, y, z], size } = def.steam;
      s.vapour = steam(size[0], size[1], o.dark);
      s.vapour.mesh.position.set(x * def.scale + (def.shift?.[0] ?? 0), y * def.scale, z);
      inner.add(s.vapour.mesh);
    }
    await lamp.renderer.compileAsync(inner, camera, studio.scene).catch(() => {});
    if (disposed) return;
    s.casters = live.meshes.filter((m) => m.castShadow);
    s.holder.add(inner);
    s.def = def;
    s.live = live;
    settle(s, s === slots[index] ? 1 : 0);
  }
  /** Lo dibuja una vez donde no se ve, para que después entre sin tirones */
  const warm = (s: Slot) => {
    if (!s.live || disposed) return;
    const before = slots.map((x) => x.holder.visible);
    slots.forEach((x) => { x.holder.visible = x === s; });
    const at = s.holder.position.clone();
    s.holder.position.set(0, 0, 0);
    if (s.vapour) s.vapour.mesh.visible = true;
    lamp.warm(studio.scene, camera);
    s.holder.position.copy(at);
    slots.forEach((x, i) => { x.holder.visible = before[i]; });
  };
  const load = async () => {
    for (let i = -1; i !== index;) { i = index; await place(slots[i]); if (disposed) return; } // quien mira puede haber elegido otro mientras tanto
    ring.x = was.x = target;
    ring.v = 0;
    slots[index].grown = 1; // el primero releva a su foto: aparece ya entero
    resize();
    ready = true;
    update(0);
    paint();
    o.onReady();
    wake();
    const rest = slots.filter((s) => s.id && !s.live);
    while (rest.length) {
      await pause();
      const far = (s: Slot) => Math.abs(wrap((slots.indexOf(s) - index) * step));
      const s = rest.sort((a, b) => far(a) - far(b)).shift()!;
      await place(s).catch(() => {});
      if (s.live) { await pause(); warm(s); }
      if (disposed) return;
      resize();
    }
  };

  const front = (i: number, done = false) => { const other = i !== index && i < count; if (other) index = i; if (other || done) o.onTurn?.(index, done); };
  const onMove = (e: PointerEvent) => {
    if (drag) {
      const now = performance.now();
      const dx = e.clientX - drag.x;
      const a = step ? ((dx / host.clientWidth) * view.wide.x * 1.5) / RADIUS : dx * 0.0085;
      drag.v = lerp(drag.v, a / Math.max(0.008, (now - drag.at) / 1000), 0.4);
      drag.x = e.clientX;
      drag.at = now;
      far += Math.abs(dx);
      if (step) { ring.x += a; ring.v = 0; target = ring.x; front(slotAt(ring.x)); } else spin.x += a;
    } else if (e.pointerType === 'mouse') {
      const box = grip.getBoundingClientRect();
      look.tx = clamp((e.clientX - box.left - box.width / 2) / window.innerWidth, -0.6, 0.6) * 1.6;
      look.ty = clamp((e.clientY - box.top - box.height / 2) / window.innerHeight, -0.6, 0.6) * 1.6;
    } else return;
    if (visible) stir();
    wake();
  };
  const onDown = (e: PointerEvent) => { if (e.button) return; drag = { x: e.clientX, at: performance.now(), v: 0 }; far = free = spin.v = 0; grip.dataset.agarrado = ''; };
  const onUp = () => {
    if (!drag) return;
    const v = performance.now() - drag.at < 90 ? clamp(drag.v, -9, 9) : 0;
    drag = null;
    delete grip.dataset.agarrado;
    if (step) {
      // Sigue por inercia hasta el sitio ocupado más cercano
      const aim = ring.x + clamp(v * 0.3, -2 * step, 2 * step);
      let i = slotAt(aim);
      if (i >= count) i = v < 0 ? 0 : count - 1;
      target = aim + wrap(-i * step - aim);
      ring.v = v;
      if (far > 6) front(i, true);
    } else free = v;
    wake();
  };
  // Quien arrastró la mesa no quería abrir el enlace que la rodea
  const onClick = (e: MouseEvent) => { if (far > 6) { e.preventDefault(); e.stopPropagation(); } };
  const ro = new ResizeObserver(resize);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) stir(); wake(); });
  ro.observe(host);
  io.observe(host);
  grip.addEventListener('pointerdown', onDown);
  grip.addEventListener('click', onClick, true);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  document.addEventListener('visibilitychange', wake);
  const forget = lamp.onLost(() => { if (!disposed) o.onFail(); });
  load().catch(() => { if (!disposed) o.onFail(); });

  return {
    turnTo(i) {
      if (i === index || drag) return;
      index = i;
      target += wrap(-i * step - target); // por el camino más corto, con el impulso que ya llevara
      stir();
      wake();
    },
    setOpen(k) { if (k !== open) { open = k; stir(); wake(); } },
    greet() {
      slots[index].since = 0;
      ring.v += step && 0.32;
      if (!step) push.x += 16;
      stir();
      wake();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      grip.removeEventListener('pointerdown', onDown);
      grip.removeEventListener('click', onClick, true);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.removeEventListener('visibilitychange', wake);
      forget();
      canvas.remove();
      // Las formas y las imágenes se quedan con la lámpara, por si otra escena las pide; lo propio se libera
      studio.scene.traverse((x) => { const m = x as Mesh; if (m.material) for (const y of [m.material].flat()) y.dispose(); });
      studio.dispose();
      lamp.release();
    },
  };
}
