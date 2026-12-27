// Modelo 3D interactivo de la arquitectura de ORIGEN (three.js). Se carga aparte, solo en el panel.
//   - Cada pieza del sistema es un objeto 3D sobre una base; arrastrar gira la cámara, la rueda acerca.
//   - Por los cables viajan "peticiones" (esferas de luz) en el sentido real del tráfico.
//   - Al tocar una pieza, el panel muestra qué hace (onSelect).
//   - `flow` resalta un recorrido (p. ej. un pedido) paso a paso.
import { useEffect, useRef } from 'react';
import {
  AmbientLight, BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, Raycaster, Scene, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector2, Vector3,
  WebGLRenderer, GridHelper, Object3D, DoubleSide, LineBasicMaterial, LineSegments, EdgesGeometry,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';

import { SAME_SERVICE, type ArchNode, type NodeId } from '../archModel';
type Link = [NodeId, NodeId, string];

const POS: Record<NodeId, [number, number, number]> = {
  client: [-7, 0, 0.5], web: [-2.6, 0, -1.2], api: [1.8, 0, 0.6], db: [7.5, 0, -0.9], worker: [3, 0, -4.4], storage: [7.4, 0, 3.9],
};
const LINKS: Link[] = [
  ['client', 'web', '#e9c27c'], ['web', 'api', '#e9c27c'], ['client', 'api', '#d9a35b'], ['api', 'db', '#8fb36b'],
  ['api', 'worker', '#c9925a'], ['worker', 'db', '#8fb36b'], ['worker', 'storage', '#c9925a'], ['api', 'storage', '#d9a35b'],
];
function shapeFor(id: NodeId, mat: MeshStandardMaterial, glow: MeshStandardMaterial): Group {
  const g = new Group();
  const add = (o: Mesh) => { o.castShadow = false; g.add(o); return o; };
  switch (id) {
    case 'client': {
      const phone = add(new Mesh(new BoxGeometry(0.9, 1.7, 0.12), mat)); phone.position.set(-0.7, 1.05, 0.3); phone.rotation.y = 0.35;
      const screen = add(new Mesh(new BoxGeometry(0.78, 1.5, 0.02), glow)); screen.position.set(-0.68, 1.05, 0.37); screen.rotation.y = 0.35;
      const base = add(new Mesh(new BoxGeometry(1.8, 0.08, 1.2), mat)); base.position.set(0.8, 0.25, -0.2);
      const lid = add(new Mesh(new BoxGeometry(1.8, 1.15, 0.06), mat)); lid.position.set(0.8, 0.85, -0.82); lid.rotation.x = -0.18;
      const lcd = add(new Mesh(new BoxGeometry(1.62, 0.98, 0.01), glow)); lcd.position.set(0.8, 0.86, -0.78); lcd.rotation.x = -0.18;
      break;
    }
    case 'web': {
      const hex = add(new Mesh(new CylinderGeometry(1.15, 1.15, 0.5, 6), mat)); hex.position.y = 0.35;
      const top = add(new Mesh(new CylinderGeometry(0.75, 0.75, 0.12, 6), glow)); top.position.y = 0.66;
      break;
    }
    case 'api': {
      const tower = add(new Mesh(new BoxGeometry(1.5, 2.4, 1.3), mat)); tower.position.y = 1.3;
      for (let i = 0; i < 3; i++) { const s = add(new Mesh(new BoxGeometry(1.32, 0.12, 0.02), glow)); s.position.set(0, 0.7 + i * 0.55, 0.66); }
      break;
    }
    case 'worker': {
      const box = add(new Mesh(new BoxGeometry(1.3, 1.1, 1.1), mat)); box.position.y = 0.65;
      const gear = add(new Mesh(new CylinderGeometry(0.32, 0.32, 0.06, 10), glow)); gear.rotation.x = Math.PI / 2; gear.position.set(0, 0.7, 0.57);
      gear.userData.spin = true;
      break;
    }
    case 'db': {
      for (let i = 0; i < 3; i++) {
        const disk = add(new Mesh(new CylinderGeometry(0.95, 0.95, 0.5, 40), mat)); disk.position.y = 0.35 + i * 0.6;
        const ring = add(new Mesh(new CylinderGeometry(0.97, 0.97, 0.05, 40), glow)); ring.position.y = 0.62 + i * 0.6;
      }
      break;
    }
    case 'storage': {
      const bucket = add(new Mesh(new CylinderGeometry(0.95, 0.7, 1.1, 32, 1, true), mat)); bucket.position.y = 0.65; (bucket.material as MeshStandardMaterial).side = DoubleSide;
      const rim = add(new Mesh(new CylinderGeometry(0.98, 0.98, 0.06, 32), glow)); rim.position.y = 1.2;
      break;
    }
  }
  const pad = add(new Mesh(new CylinderGeometry(1.7, 1.8, 0.12, 48), new MeshStandardMaterial({ color: '#3d2a1e', roughness: 0.9 })));
  pad.position.y = 0.06;
  return g;
}

export default function Architecture3D({ nodes, zone, selected, onSelect, flow, className = '' }: {
  nodes: ArchNode[]; zone: string; selected: NodeId | null; onSelect: (id: NodeId) => void; flow: NodeId[] | null; className?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ select: (id: NodeId | null) => void; play: (path: NodeId[] | null) => void } | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    // El lienzo ocupa su caja: con setSize(..., false) su tamaño CSS quedaba igual al del búfer (hasta 1,75× en celulares)
    Object.assign(renderer.domElement.style, { display: 'block', width: '100%', height: '100%' });
    renderer.outputColorSpace = SRGBColorSpace;
    el.appendChild(renderer.domElement);
    const labels = new CSS2DRenderer();
    labels.domElement.style.position = 'absolute';
    labels.domElement.style.inset = '0';
    labels.domElement.style.pointerEvents = 'none';
    el.appendChild(labels.domElement);

    const scene = new Scene();
    const camera = new PerspectiveCamera(38, 1, 0.1, 200);
    camera.position.set(-1.5, 14, 20);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.6, -0.4);
    controls.enableDamping = true;
    controls.minDistance = 10;
    controls.maxDistance = 60;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.autoRotate = !still;
    controls.autoRotateSpeed = 0.35;

    scene.add(new AmbientLight('#ffe9cc', 0.7));
    const sun = new DirectionalLight('#ffd7a1', 2.2);
    sun.position.set(-6, 12, 8);
    scene.add(sun);

    const grid = new GridHelper(28, 28, new Color('#6b4a33'), new Color('#4a3325'));
    (grid.material as LineBasicMaterial).transparent = true;
    (grid.material as LineBasicMaterial).opacity = 0.45;
    scene.add(grid);

    // Placa bajo las piezas que hoy comparten servicio
    const xs = SAME_SERVICE.map((id) => POS[id][0]);
    const zs = SAME_SERVICE.map((id) => POS[id][2]);
    const [x0, x1, z0, z1] = [Math.min(...xs) - 2.1, Math.max(...xs) + 2.1, Math.min(...zs) - 2.1, Math.max(...zs) + 2.1];
    const plate = new Mesh(new BoxGeometry(x1 - x0, 0.06, z1 - z0), new MeshStandardMaterial({ color: '#6b4a33', roughness: 1, transparent: true, opacity: 0.5 }));
    plate.position.set((x0 + x1) / 2, 0.01, (z0 + z1) / 2);
    plate.add(new LineSegments(new EdgesGeometry(plate.geometry), new LineBasicMaterial({ color: '#d9a35b' })));
    const sign = document.createElement('div');
    sign.className = 'arch-zone';
    sign.textContent = zone;
    const signAt = new CSS2DObject(sign);
    signAt.position.set(x0 / 2 - x1 / 2 + 2.4, 0.1, (z1 - z0) / 2);
    plate.add(signAt);
    scene.add(plate);

    // Piezas del sistema
    const groups = new Map<NodeId, Group>();
    const glows = new Map<NodeId, MeshStandardMaterial>();
    const pickables: Object3D[] = [];
    for (const n of nodes) {
      const mat = new MeshStandardMaterial({ color: '#f1e6d6', roughness: 0.45, metalness: 0.05 });
      const glow = new MeshStandardMaterial({ color: '#d9a35b', emissive: new Color('#b98a3e'), emissiveIntensity: 0.8, roughness: 0.4 });
      const g = shapeFor(n.id, mat, glow);
      g.position.set(...POS[n.id]);
      g.userData.id = n.id;
      g.traverse((o) => { o.userData.id = n.id; });
      scene.add(g);
      groups.set(n.id, g);
      glows.set(n.id, glow);
      pickables.push(g);
      const tag = document.createElement('div');
      tag.className = 'arch-label';
      tag.innerHTML = `<strong></strong><span></span>`;
      tag.querySelector('strong')!.textContent = n.label;
      tag.querySelector('span')!.textContent = n.sub;
      const label = new CSS2DObject(tag);
      label.position.set(0, n.id === 'api' ? 3.1 : n.id === 'db' ? 2.4 : 2.1, 0);
      g.add(label);
    }

    // Cables y peticiones que viajan por ellos
    const curves: { a: NodeId; b: NodeId; curve: CatmullRomCurve3; color: string }[] = [];
    const packetGeo = new SphereGeometry(0.11, 12, 10);
    const packets: { mesh: Mesh; c: number; t: number; speed: number }[] = [];
    LINKS.forEach(([a, b, color], i) => {
      const pa = new Vector3(...POS[a]).setY(0.35);
      const pb = new Vector3(...POS[b]).setY(0.35);
      const mid = pa.clone().lerp(pb, 0.5).setY(1.6 + (i % 3) * 0.35);
      const curve = new CatmullRomCurve3([pa, mid, pb]);
      curves.push({ a, b, curve, color });
      scene.add(new Mesh(new TubeGeometry(curve, 48, 0.035, 8, false), new MeshBasicMaterial({ color, transparent: true, opacity: 0.45 })));
      const mat = new MeshBasicMaterial({ color });
      for (let k = 0; k < 2; k++) {
        const m = new Mesh(packetGeo, mat);
        scene.add(m);
        packets.push({ mesh: m, c: curves.length - 1, t: k / 2 + Math.random() * 0.2, speed: 0.18 + Math.random() * 0.12 });
      }
    });

    // Recorrido destacado (p. ej. un pedido): una esfera brillante grande que salta de pieza en pieza
    const star = new Mesh(new SphereGeometry(0.22, 18, 14), new MeshBasicMaterial({ color: '#fff3d6' }));
    star.visible = false;
    scene.add(star);
    let path: NodeId[] | null = null;
    let leg = 0;
    let legT = 0;
    const legCurve = (a: NodeId, b: NodeId) => {
      const found = curves.find((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a));
      if (!found) return null;
      return { curve: found.curve, reverse: found.a !== a };
    };

    let current: NodeId | null = null;
    const paint = () => {
      for (const [id, mat] of glows) {
        const on = current === id || (path && star.visible && path[leg] === id);
        mat.emissiveIntensity = on ? 2.2 : current ? 0.35 : 0.8;
      }
    };
    api.current = {
      select: (id) => { current = id; paint(); },
      play: (p) => { path = p && p.length > 1 ? p : null; leg = 0; legT = 0; star.visible = !!path; paint(); },
    };

    // En pantallas angostas (celular) la cámara se aleja lo justo para que entren todas las piezas a lo ancho
    const BASE_DISTANCE = camera.position.distanceTo(controls.target);
    const WIDE_ASPECT = 1.6;
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      labels.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const distance = BASE_DISTANCE * Math.max(1, WIDE_ASPECT / camera.aspect);
      camera.position.sub(controls.target).setLength(distance).add(controls.target);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // Tocar una pieza la selecciona
    const ray = new Raycaster();
    const pointer = new Vector2();
    let downAt: [number, number] | null = null;
    const onDown = (e: PointerEvent) => { downAt = [e.clientX, e.clientY]; };
    const onUp = (e: PointerEvent) => {
      if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return; // fue un arrastre
      const r = renderer.domElement.getBoundingClientRect();
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects(pickables, true)[0];
      const id = hit?.object.userData.id as NodeId | undefined;
      if (id) onSelectRef.current(id);
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    controls.addEventListener('start', () => { controls.autoRotate = false; });

    let visible = true;
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(el);

    let raf = 0;
    let last = performance.now();
    const tmp = new Vector3();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) { last = now; return; }
      // El primer cuadro puede traer una marca de tiempo anterior a `last`: un dt negativo dejaba t < 0 y la curva fallaba
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      if (!still) {
        for (const p of packets) {
          p.t = (p.t + dt * p.speed) % 1;
          curves[p.c].curve.getPointAt(p.t, tmp);
          p.mesh.position.copy(tmp);
        }
        for (const g of groups.values()) g.traverse((o) => { if (o.userData.spin) o.rotation.y += dt * 2; });
      }
      if (path && star.visible) {
        legT += dt * 0.55;
        const lc = legCurve(path[leg], path[leg + 1]);
        if (lc) {
          lc.curve.getPointAt(lc.reverse ? 1 - Math.min(legT, 1) : Math.min(legT, 1), tmp);
          star.position.copy(tmp);
        }
        if (legT >= 1) {
          legT = 0;
          leg += 1;
          if (leg >= path.length - 1) leg = 0; // repite el recorrido
          paint();
        }
      }
      controls.update();
      renderer.render(scene, camera);
      labels.render(scene, camera);
    };
    if (still) {
      for (const p of packets) { curves[p.c].curve.getPointAt(p.t, tmp); p.mesh.position.copy(tmp); }
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        const mat = m.material as MeshStandardMaterial | MeshStandardMaterial[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
      });
      renderer.forceContextLoss();
      renderer.dispose();
      renderer.domElement.remove();
      labels.domElement.remove();
      api.current = null;
    };
    // Las piezas se crean una vez; los textos cambian con el idioma (ver efecto de abajo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Etiquetas en el idioma actual sin reconstruir la escena
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    el.querySelectorAll<HTMLDivElement>('.arch-label').forEach((tag, i) => {
      const n = nodes[i];
      if (!n) return;
      tag.querySelector('strong')!.textContent = n.label;
      tag.querySelector('span')!.textContent = n.sub;
    });
    const sign = el.querySelector('.arch-zone');
    if (sign) sign.textContent = zone;
  }, [nodes, zone]);

  useEffect(() => { api.current?.select(selected); }, [selected]);
  useEffect(() => { api.current?.play(flow); }, [flow]);

  return <div ref={host} className={`relative [container-type:inline-size] ${className}`} />;
}
