// Taza de café en 3D (three.js) para la portada del login. Se carga aparte (import dinámico) solo en pantallas
// grandes y sin "movimiento reducido": el resto de la web no descarga three.js.
//   - Taza y plato de cerámica (perfiles torneados), café con crema y dibujo de latte art hecho en un canvas.
//   - Granos de café que orbitan y vapor que sube.
//   - Se detiene cuando la pestaña o el lienzo no están a la vista; libera la memoria de la GPU al salir.
import { useEffect, useRef } from 'react';
import {
  AmbientLight, CanvasTexture, CircleGeometry, Color, DirectionalLight, Group, LatheGeometry, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, PerspectiveCamera, PointLight, Points, PointsMaterial, BufferGeometry, Float32BufferAttribute,
  Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, WebGLRenderer, AdditiveBlending,
} from 'three';

const CERAMIC = new Color('#f4ede2');
const COFFEE = new Color('#3b2416');

/** Superficie del café: crema dorada con un corazón de latte art. */
function cremaTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(256, 256, 20, 256, 256, 256);
  r.addColorStop(0, '#c99a5b');
  r.addColorStop(0.55, '#a8733b');
  r.addColorStop(0.85, '#6b4122');
  r.addColorStop(1, '#3b2416');
  g.fillStyle = r;
  g.fillRect(0, 0, 512, 512);
  // Corazón de leche, con el "tirón" de la jarra al final
  g.fillStyle = 'rgba(226, 202, 168, 0.95)';
  g.beginPath();
  g.moveTo(256, 360);
  g.bezierCurveTo(130, 290, 140, 170, 210, 165);
  g.bezierCurveTo(240, 163, 256, 185, 256, 205);
  g.bezierCurveTo(256, 185, 272, 163, 302, 165);
  g.bezierCurveTo(372, 170, 382, 290, 256, 360);
  g.fill();
  g.strokeStyle = 'rgba(226, 202, 168, 0.9)';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(256, 120);
  g.lineTo(256, 372);
  g.stroke();
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Textura suave y redonda para las partículas de vapor. */
function puffTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,0.55)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

export default function Cup3D({ className = '' }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null);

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
    renderer.domElement.setAttribute('aria-hidden', 'true');

    const scene = new Scene();
    const camera = new PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 3.1, 8.4);
    camera.lookAt(0, 0.55, 0);

    scene.add(new AmbientLight('#ffe6c7', 0.55));
    const key = new DirectionalLight('#ffd9a8', 2.4);
    key.position.set(4, 6, 5);
    scene.add(key);
    const rim = new PointLight('#d4a85f', 18, 20);
    rim.position.set(-4, 2.5, -3);
    scene.add(rim);

    const cup = new Group();
    scene.add(cup);
    const ceramic = new MeshPhysicalMaterial({ color: CERAMIC, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });

    // Taza: perfil exterior + borde + interior, torneado alrededor del eje Y
    const profile = [
      [0, 0], [0.72, 0], [0.8, 0.06], [0.98, 0.5], [1.12, 1.15], [1.18, 1.62], [1.2, 1.7],
      [1.14, 1.72], [1.1, 1.66], [1.04, 1.2], [0.92, 0.6], [0.74, 0.2], [0, 0.18],
    ].map(([x, y]) => new Vector2(x, y));
    cup.add(new Mesh(new LatheGeometry(profile, 96), ceramic));

    const coffee = new Mesh(new CircleGeometry(1.06, 96), new MeshStandardMaterial({ map: cremaTexture(), roughness: 0.7, color: '#cbbba6' }));
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 1.5;
    cup.add(coffee);

    const handle = new Mesh(new TorusGeometry(0.42, 0.09, 24, 64, Math.PI * 1.25), ceramic);
    handle.position.set(1.22, 0.92, 0);
    handle.rotation.z = -Math.PI * 0.62;
    cup.add(handle);

    const saucerProfile = [[0, -0.12], [1.85, -0.12], [2.05, 0.02], [2.08, 0.08], [1.9, 0.06], [1.2, -0.02], [0, -0.02]]
      .map(([x, y]) => new Vector2(x, y));
    const saucer = new Mesh(new LatheGeometry(saucerProfile, 96), ceramic);
    scene.add(saucer);

    // Granos de café en órbita (elipsoides con la ranura insinuada por la luz)
    const beans = new Group();
    scene.add(beans);
    const beanMat = new MeshStandardMaterial({ color: COFFEE, roughness: 0.55, metalness: 0.05 });
    const beanGeo = new SphereGeometry(0.16, 20, 14);
    const BEANS = 9;
    for (let i = 0; i < BEANS; i++) {
      const b = new Mesh(beanGeo, beanMat);
      b.scale.set(1, 0.62, 1.38);
      const a = (i / BEANS) * Math.PI * 2;
      b.userData = { a, r: 2.6 + (i % 3) * 0.28, y: 0.6 + Math.sin(i * 1.7) * 0.7, spin: 0.6 + (i % 4) * 0.25 };
      beans.add(b);
    }

    // Vapor: partículas que suben, se abren y desaparecen
    // Vapor: cada partícula sube, aparece y se desvanece (su color, con mezcla aditiva, hace de opacidad).
    // Antes todas nacían visibles en la superficie y, sumadas, dejaban una mancha blanca sobre el café.
    const STEAM = 90;
    const pos = new Float32Array(STEAM * 3);
    const col = new Float32Array(STEAM * 3);
    const life = new Float32Array(STEAM);
    const STEAM_RGB = [1, 0.957, 0.886]; // #fff4e2
    const place = (i: number) => {
      pos[i * 3 + 1] = 1.6 + life[i] * 2.4;
      const fade = Math.sin(Math.PI * life[i]) * 0.42;
      col[i * 3] = STEAM_RGB[0] * fade;
      col[i * 3 + 1] = STEAM_RGB[1] * fade;
      col[i * 3 + 2] = STEAM_RGB[2] * fade;
    };
    const seed = (i: number, first = false) => {
      pos[i * 3] = (Math.random() - 0.5) * 0.6;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
      life[i] = first ? Math.random() : 0;
      place(i);
    };
    for (let i = 0; i < STEAM; i++) seed(i, true);
    const steamGeo = new BufferGeometry();
    steamGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    steamGeo.setAttribute('color', new Float32BufferAttribute(col, 3));
    const puff = puffTexture();
    const steam = new Points(steamGeo, new PointsMaterial({ size: 1.25, map: puff, transparent: true, depthWrite: false, opacity: 0.8, blending: AdditiveBlending, vertexColors: true }));
    scene.add(steam);

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // Inclinación suave siguiendo el puntero
    const tilt = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      tilt.x = ((e.clientX - r.left) / r.width - 0.5) * 0.5;
      tilt.y = ((e.clientY - r.top) / r.height - 0.5) * 0.3;
    };
    window.addEventListener('pointermove', onMove);

    let visible = true;
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(el);

    let raf = 0;
    let last = performance.now();
    let t = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) { last = now; return; }
      // El primer cuadro puede traer una marca de tiempo anterior a `last`: un dt negativo dejaba t < 0 y la curva fallaba
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      t += dt;
      cup.rotation.y += dt * 0.25;
      cup.rotation.x += (tilt.y - cup.rotation.x) * 0.05;
      scene.rotation.y += (tilt.x - scene.rotation.y) * 0.05;
      for (const b of beans.children) {
        const d = b.userData as { a: number; r: number; y: number; spin: number };
        const a = d.a + t * 0.22;
        b.position.set(Math.cos(a) * d.r, d.y + Math.sin(t * 0.8 + d.a) * 0.12, Math.sin(a) * d.r);
        b.rotation.set(t * d.spin, t * d.spin * 0.7, 0);
      }
      for (let i = 0; i < STEAM; i++) {
        life[i] += dt * 0.32;
        if (life[i] > 1) seed(i);
        else place(i);
        pos[i * 3] += Math.sin(t * 1.3 + i) * dt * 0.12;
      }
      steamGeo.attributes.position.needsUpdate = true;
      steamGeo.attributes.color.needsUpdate = true;
      renderer.render(scene, camera);
    };
    if (still) {
      cup.rotation.y = 0.6;
      renderer.render(scene, camera);
    } else {
      raf = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        const mat = m.material as MeshStandardMaterial | MeshStandardMaterial[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => { x.map?.dispose(); x.dispose(); });
      });
      renderer.forceContextLoss();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className={className} />;
}
