// Portada del estilo elegante: la tableta como un bodegón, apoyada sobre el papel de la página.
//   - Una luz de ventana, su sombra real sobre el papel y la tinta dorada de la etiqueta, que brilla al moverse.
//   - Empieza donde está la foto de la portada y en su misma postura: la releva sin que se note.
//   - Al bajar, la funda se desliza, se desprende la esquina y las 15 piezas quedan separadas en orden.
//   - Solo se dibuja cuando algo cambia: quieta no gasta batería.
// Se carga aparte (import dinámico) y libera la GPU al salir.
import {
  DirectionalLight, Group, Mesh, MeshPhysicalMaterial, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Color, Scene, ShadowMaterial,
  VSMShadowMap, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Bar, clamp, COLS, lerp, ROWS, smooth } from '../../lib/chocolateBar';
import type { Flavour } from '../../lib/flavours';

export interface BarScene {
  setFlavour: (f: Flavour, title: string) => void;
  /** Posición del relato: 0 = portada · 1 = sin funda · 2 = la esquina suelta · 3 = piezas en orden */
  setProgress: (p: number) => void;
  dispose: () => void;
}

/** Sitio de la tableta: distancia al centro (en anchos y altos de la portada) y lo que mide una pieza (en altos) */
interface Spot { x: number; y: number; scale: number }
const FOV = 32;
const AWAY = 15; // de la cámara a la tableta
const TALL = 2 * AWAY * Math.tan((FOV / 2) * (Math.PI / 180)); // alto que abarca la cámara a esa distancia
const SWAP = 1.15; // segundos que tarda en cambiar de funda
/** Las fotos portada-*.webp: dónde cae el centro de la tableta y cuánto mide una pieza, en proporción a la foto */
const STILL = { x: 0.5096, y: 0.4474, unit: 0.16354 };

interface Options {
  flavour: Flavour;
  title: string;
  /** La foto de la portada: de ella salen el sitio y el tamaño (en la página los pone elegante.css, .foto) */
  photo: HTMLElement;
  /** El texto de la portada: si cambia de alto, la foto se mueve */
  above: HTMLElement;
  onReady?: () => void;
}

/** Luz de ventana, arriba a la izquierda, y la página donde cae la sombra (abajo a la derecha). */
function lightBox(renderer: WebGLRenderer, size: number, blur: number) {
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.03);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.42;
  pmrem.dispose();
  room.dispose();
  const sun = new DirectionalLight('#fff3df', 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(size, size);
  sun.shadow.radius = blur;
  sun.shadow.blurSamples = 20;
  sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 40 });
  scene.add(sun, sun.target);
  const page = new Mesh(new PlaneGeometry(80, 80), new ShadowMaterial({ color: '#050302', opacity: 0.46 }));
  page.position.z = -0.78;
  page.receiveShadow = true;
  scene.add(page);
  return { scene, sun, env, page };
}

export function createBarScene(host: HTMLElement, { flavour, title, photo, above, onReady }: Options): BarScene {
  const small = host.clientWidth < 768;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); // sin tarjeta gráfica: se queda la foto
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = VSMShadowMap;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.appendChild(renderer.domElement);

  const camera = new PerspectiveCamera(FOV, 1, 0.1, 80);
  camera.position.z = AWAY;
  const { scene, sun, env, page } = lightBox(renderer, 1024, small ? 7 : 13);

  const rig = new Group();
  scene.add(rig);
  const bar = new Bar(flavour, title, undefined, true);
  (bar.material as MeshPhysicalMaterial).clearcoat = 0.35;
  bar.group.traverse((o) => { o.castShadow = true; });
  rig.add(bar.group);

  let current = flavour;
  let currentTitle = title;
  let next: { f: Flavour; title: string } | null = null;
  let swap = 1; // 0→1 mientras una funda baja y entra la otra
  const colour = new Color(flavour.choc);
  const [from, to] = [new Color(), new Color()];
  const font = document.fonts?.load("400 80px 'Fraunces Variable'").then(() => { bar.paint(current, currentTitle); bar.material.color.copy(colour); }).catch(() => {});

  let progress = 0;
  let shown = 0;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let [w, h] = [1, 1];
  let spots: Spot[] = [];

  const resize = () => {
    if (!host.clientWidth || !host.clientHeight) return;
    [w, h] = [host.clientWidth, host.clientHeight];
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const box = host.getBoundingClientRect();
    const at = photo.getBoundingClientRect();
    const start = { x: (at.left - box.left + at.width * STILL.x) / w - 0.5, y: 0.5 - (at.top - box.top + at.height * STILL.y) / h, scale: (at.height / h) * STILL.unit };
    spots = w / h > 1.05 // el mismo límite que .foto en elegante.css
      ? [start, { x: 0.22, y: -0.03, scale: 0.138 }, { x: 0.215, y: -0.03, scale: 0.112 }]
      : [start, { x: 0, y: 0.125, scale: 0.082 }, { x: 0, y: 0.13, scale: 0.066 }];
    wake();
  };

  /** Mueve todo un paso. Devuelve si todavía queda algo en movimiento. */
  function update(dt: number) {
    shown += (progress - shown) * Math.min(1, dt * 8);
    if (Math.abs(progress - shown) < 0.0006) shown = progress;
    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 3.5);
    pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 3.5);
    if (swap < 1) {
      swap = Math.min(1, swap + dt / SWAP);
      if (next && swap >= 0.5) {
        current = next.f;
        currentTitle = next.title;
        next = null;
        bar.paint(current, currentTitle);
      }
      bar.material.color.copy(from).lerp(to, smooth(0.25, 0.75, swap));
      colour.copy(bar.material.color);
    }

    const p = shown;
    const [a, b, c] = [smooth(0, 0.8, p), smooth(1, 2, p), smooth(2, 2.9, p)];
    const [s0, s1, s2] = spots;
    const mix = (k: keyof Spot) => lerp(lerp(s0[k], s1[k], a), s2[k], c);
    // La tableta está siempre frente a la cámara y lo que se corre es el encuadre: se ve de frente esté donde esté
    camera.setViewOffset(w, h, -mix('x') * w, mix('y') * h, w, h);
    const size = mix('scale') * TALL;
    rig.scale.setScalar(size);
    page.position.z = -0.63 * size;
    bar.group.rotation.set(
      -0.1 + pointer.sy * 0.07 + 0.05 * c,
      0.13 * (1 - c) - 0.2 * b * (1 - c) + pointer.sx * 0.1,
      lerp(lerp(-0.2, -0.13, a), 0, c),
    );
    // La funda baja a lo largo de la tableta: al desplazarse, y también para cambiar de sabor
    const off = Math.max(smooth(0.14, 0.82, p), Math.sin(swap * Math.PI) > 0 && swap < 1 ? smooth(0, 0.46, swap) * (1 - smooth(0.54, 1, swap)) : 0);
    bar.wrapper.position.y = -off * 9.5;
    bar.wrapper.visible = off < 0.995;
    const crack = smooth(1.12, 1.85, p);
    bar.pieces.forEach((m, i) => {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const cx = col - (COLS - 1) / 2;
      const cy = (ROWS - 1) / 2 - row;
      const corner = i === 1 || i === 2 || i === 5 ? crack : 0;
      const far = i === 2 ? 1.35 : 1;
      const order = smooth(0, 1, clamp(c * 1.7 - (col + row) * 0.1)); // se ordenan de a una, desde una esquina
      m.position.set(
        lerp(cx + corner * 0.42 * far, cx * 1.42, order),
        lerp(cy + corner * 0.34 * far, cy * 1.24, order),
        corner * 0.16 * (1 - order) + Math.sin(order * Math.PI) * 0.45,
      );
      m.rotation.set(corner * 0.1 * (1 - order), -corner * 0.16 * (1 - order), -corner * (0.16 + 0.1 * (i === 2 ? 1 : 0)) * (1 - order));
    });
    sun.position.set(-5 + pointer.sx * 1.4, 6.2 - pointer.sy * 1.1, 12);
    return swap < 1 || shown !== progress || Math.abs(pointer.x - pointer.sx) + Math.abs(pointer.y - pointer.sy) > 0.004;
  }

  let raf = 0;
  let last = 0;
  let ready = false;
  let visible = true;
  let disposed = false;
  const frame = (now: number) => {
    raf = 0;
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    const moving = update(dt);
    renderer.render(scene, camera);
    if (moving && visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  function wake() {
    if (raf || !ready || !visible || disposed) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  ro.observe(above);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); });
  io.observe(host);
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    wake();
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('visibilitychange', wake);

  // Los materiales se compilan en segundo plano: la página no se congela mientras se prepara la escena
  const start = () => { if (disposed) return; ready = true; update(0); renderer.render(scene, camera); onReady?.(); wake(); };
  const compiled = Promise.all([renderer.compileAsync(scene, camera), font]).then(start, start);

  return {
    setFlavour: (f, name) => {
      const latest = next ?? { f: current, title: currentTitle };
      if (f.id === latest.f.id && name === latest.title) return;
      next = { f, title: name };
      from.copy(bar.material.color);
      to.set(f.choc);
      swap = swap > 0.5 ? 1 - swap : swap; // si ya venía cambiando, la funda sigue desde donde está
      wake();
    },
    setProgress: (p) => { progress = p; wake(); },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', wake);
      renderer.domElement.remove();
      // Si aún se estaban compilando los materiales, se espera: liberarlos a medias hace fallar a three.js
      compiled.finally(() => {
        scene.traverse((o) => {
          const m = o as Mesh;
          m.geometry?.dispose();
          for (const material of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
            for (const key of ['map', 'bumpMap', 'roughnessMap'] as const) (material as MeshPhysicalMaterial)[key]?.dispose();
            material.dispose();
          }
        });
        sun.shadow.map?.dispose();
        env.dispose();
        renderer.forceContextLoss();
        renderer.dispose();
      });
    },
  };
}

/**
 * Foto fija de una tableta sobre su papel, con la misma luz y sombra de la portada. La web no la usa: con ella se
 * hicieron las fotos de public/media/elegante/ (ver docs/RECURSOS-Y-LICENCIAS.md).
 *   portada: fondo transparente, para quien no ve la escena en 3D · producto: tableta con dos piezas sueltas.
 */
export async function renderStill({ flavour, title, paper, width, height }: { flavour: Flavour; title: string; paper?: string; width: number; height: number }): Promise<string> {
  await document.fonts.load("400 80px 'Fraunces Variable'");
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = VSMShadowMap;
  const { scene, sun } = lightBox(renderer, 2048, 24);
  if (paper) scene.background = new Color(paper);
  const bar = new Bar(flavour, title, undefined, true);
  (bar.material as MeshPhysicalMaterial).clearcoat = 0.35;
  bar.group.traverse((o) => { o.castShadow = true; o.receiveShadow = !!paper; });
  const camera = new PerspectiveCamera(FOV, width / height, 0.1, 80);
  camera.position.z = AWAY;
  scene.add(bar.group);
  if (paper) {
    // Apaisada: la tableta en diagonal, a medio abrir, y dos piezas ya partidas
    bar.group.rotation.set(-0.08, 0.1, 0.46);
    bar.group.position.set(-0.75, -0.72, 0);
    bar.group.scale.setScalar(1.28);
    const loose: [number, number, number, number][] = [[2, 3.12, 1.7, 0.5], [5, 3.42, 0.08, -0.32]];
    for (const [i, x, y, turn] of loose) {
      const piece = bar.pieces[i];
      scene.attach(piece);
      piece.position.set(x, y, -0.35);
      piece.rotation.set(0.04, -0.06, turn);
    }
  } else {
    bar.group.rotation.set(-0.1, 0.13, -0.2);
    bar.group.scale.setScalar(1.24);
    bar.group.position.y = -0.1;
  }
  sun.position.set(-5, 6.2, 12);
  renderer.render(scene, camera);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  renderer.dispose();
  renderer.forceContextLoss();
  return url;
}
