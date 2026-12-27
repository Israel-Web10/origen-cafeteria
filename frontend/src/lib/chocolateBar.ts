// La tableta de chocolate en 3D (three.js), modelada por código: no descarga modelos ni texturas.
//   - 15 piezas con relieve de cacao, papel de aluminio arrugado y funda de papel con la etiqueta.
//   - Con `toon` (estilo de los 80) se pinta en cel shading: dos tonos planos, sombra violeta y contorno de tinta.
//   - Con `fine` (estilo elegante) la etiqueta va grabada con tinta de metal, que brilla según la luz.
// La usan las escenas de lib/chocolate3d.ts (años 80 y acceso) y la portada del estilo elegante.
import {
  BackSide, BoxGeometry, BufferGeometry, CanvasTexture, Color, DataTexture, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  MeshToonMaterial, NearestFilter, RedFormat, ShaderMaterial, Shape, SRGBColorSpace, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Flavour } from './flavours';

export const COLS = 3;
export const ROWS = 5;
export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Ruido repetible: la misma semilla da siempre el mismo valor (0–1). */
export const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- Acabado de dibujo animado (cel shading) ----------
const INK = '#140a26';
export interface Toon { ramp: DataTexture; line: ShaderMaterial }

/** Escalera de luz (sombra, luz y un toque de brillo, sin degradados) y el material del contorno de tinta. */
export function makeToon(): Toon {
  const steps = new Uint8Array([112, 112, 112, 112, 112, 112, 214, 214, 214, 214, 214, 255]);
  const ramp = new DataTexture(steps, steps.length, 1, RedFormat);
  ramp.minFilter = ramp.magFilter = NearestFilter;
  ramp.needsUpdate = true;
  // El contorno es la misma forma vista por dentro, agrandada unos píxeles en pantalla: mide igual cerca que lejos
  const line = new ShaderMaterial({
    side: BackSide,
    uniforms: { uSize: { value: new Vector2(1, 1) }, uWidth: { value: 3 }, uInk: { value: new Color(INK) } },
    vertexShader: `
      uniform vec2 uSize; uniform float uWidth;
      void main() {
        vec4 p = vec4(position, 1.0); vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        vec4 clip = projectionMatrix * modelViewMatrix * p;
        vec2 d = (projectionMatrix * modelViewMatrix * vec4(n, 0.0)).xy * uSize;
        clip.xy += d / max(length(d), 1e-5) * uWidth * 2.0 / uSize * clip.w;
        gl_Position = clip;
      }`,
    fragmentShader: `
      uniform vec3 uInk;
      void main() {
        gl_FragColor = vec4(uInk, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return { ramp, line };
}

/** Copia sin costuras de la forma, para que el contorno no se abra en las esquinas. */
export function hull(g: BufferGeometry) {
  const bare = new BufferGeometry();
  bare.setAttribute('position', g.attributes.position.clone());
  if (g.index) bare.setIndex(g.index.clone());
  const m = mergeVertices(bare, 1e-3);
  bare.dispose();
  m.computeVertexNormals();
  return m;
}

/** Líneas de tinta de cada pieza: la mazorca y el borde, sobre blanco (multiplica al color del chocolate). */
function inkTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = INK;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = 9;
  g.beginPath();
  g.roundRect(17, 17, 222, 222, 20);
  g.stroke();
  g.translate(128, 128);
  g.rotate(-0.6);
  const pod = (k: number) => { g.beginPath(); g.moveTo(0, -70); g.bezierCurveTo(56 * k, -44, 56 * k, 44, 0, 70); g.bezierCurveTo(-56 * k, 44, -56 * k, -44, 0, -70); };
  pod(1);
  g.fillStyle = 'rgba(255,255,255,1)';
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = 'rgba(20,10,38,.28)'; // media mazorca en sombra
  g.fillRect(4, -90, 80, 180);
  g.restore();
  g.lineWidth = 9;
  pod(1); g.stroke();
  g.lineWidth = 6;
  pod(0.45); g.stroke();
  g.beginPath(); g.moveTo(0, -70); g.quadraticCurveTo(4, -86, 16, -92); g.stroke();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  t.repeat.set(1 / 0.92, 1 / 0.92);
  t.offset.set(0.5, 0.5);
  return t;
}

/** Etiqueta de la funda en versión anime: sol con rayos, letra de cartel y bordes de tinta. */
function paintPopLabel(c: HTMLCanvasElement, f: Flavour, title: string) {
  c.width = c.height = 1024;
  const g = c.getContext('2d')!;
  const poster = (text: string, x: number, y: number, size: number, colour: string, max: number, line = size * 0.12) => {
    let s = size;
    do { g.font = `400 ${s}px Anton, Impact, 'Arial Narrow Bold', sans-serif`; s -= 6; } while (g.measureText(text).width > max && s > 40);
    g.textAlign = 'center';
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.lineWidth = line;
    g.strokeText(text, x, y);
    g.fillStyle = colour;
    g.fillText(text, x, y);
  };
  g.fillStyle = f.paper;
  g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = 'rgba(20,10,38,.2)'; // el papel también va en dos tonos
  g.beginPath(); g.moveTo(1024, 90); g.lineTo(1024, 1024); g.lineTo(250, 1024); g.closePath(); g.fill();
  // Sol con rayos
  g.save();
  g.translate(512, 600);
  g.fillStyle = 'rgba(255,244,224,.34)';
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - 0.07) * 620, Math.sin(a - 0.07) * 620); g.lineTo(Math.cos(a + 0.07) * 620, Math.sin(a + 0.07) * 620); g.fill(); }
  g.lineWidth = 14;
  g.strokeStyle = INK;
  g.fillStyle = '#fff4e0';
  g.beginPath(); g.arc(0, 0, 208, 0, TAU); g.fill(); g.stroke();
  // Mazorca de cacao en dos tonos
  g.rotate(0.5);
  const pod = (k: number) => { g.beginPath(); g.moveTo(0, -168); g.bezierCurveTo(118 * k, -112, 118 * k, 112, 0, 168); g.bezierCurveTo(-118 * k, 112, -118 * k, -112, 0, -168); };
  pod(1); g.fillStyle = '#ffb347'; g.fill();
  g.save(); g.clip(); g.fillStyle = '#e0763c'; g.fillRect(14, -200, 200, 400); g.restore();
  pod(1); g.stroke();
  g.lineWidth = 9;
  pod(0.42); g.stroke();
  g.restore();
  poster('ORIGEN', 512, 300, 236, f.ink, 860, 26);
  g.fillStyle = INK;
  g.fillRect(0, 812, 1024, 212);
  poster(title.toUpperCase(), 512, 972, 168, '#fff4e0', 900, 0.01);
}

// ---------- Texturas dibujadas en un canvas ----------
/** Relieve de cada pieza: una mazorca de cacao. */
function embossTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 256);
  g.translate(128, 128);
  g.rotate(-0.6);
  g.filter = 'blur(2.5px)';
  g.strokeStyle = '#fff';
  g.lineWidth = 9;
  g.lineCap = 'round';
  for (const k of [1, 0.52, 0]) {
    for (const s of k ? [-1, 1] : [1]) {
      g.beginPath();
      g.moveTo(0, -74);
      g.bezierCurveTo(56 * k * s, -46, 56 * k * s, 46, 0, 74);
      g.stroke();
    }
  }
  g.beginPath();
  g.moveTo(0, -74);
  g.quadraticCurveTo(4, -92, 18, -98);
  g.stroke();
  const t = new CanvasTexture(c);
  // El trapecio de la pieza va de -0,46 a 0,46 en X e Y
  t.repeat.set(1 / 0.92, 1 / 0.92);
  t.offset.set(0.5, 0.5);
  return t;
}

/** Etiqueta de la funda. */
function paintLabel(c: HTMLCanvasElement, f: Flavour, title: string) {
  c.width = c.height = 1024;
  const g = c.getContext('2d')!;
  g.fillStyle = f.paper;
  g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = f.ink;
  g.fillStyle = f.ink;
  // Trama de mazorcas muy tenue
  g.globalAlpha = 0.09;
  g.lineWidth = 3;
  for (let y = 0; y < 11; y++) {
    for (let x = 0; x < 11; x++) {
      g.save();
      g.translate(x * 104 + (y % 2) * 52, y * 100 + 14);
      g.rotate(0.6);
      for (const k of [16, 6]) { g.beginPath(); g.ellipse(0, 0, k, 30, 0, 0, TAU); g.stroke(); }
      g.restore();
    }
  }
  g.globalAlpha = 1;
  g.lineWidth = 7;
  g.strokeRect(54, 54, 916, 916);
  g.lineWidth = 2;
  g.strokeRect(74, 74, 876, 876);
  g.textAlign = 'center';
  g.font = "600 150px 'Fraunces Variable', Georgia, serif";
  g.letterSpacing = '26px';
  g.fillText('ORIGEN', 525, 330);
  g.letterSpacing = '10px';
  g.font = "600 34px 'Inter Variable', sans-serif";
  g.fillText('CHOCOLATE · CACAO', 517, 400);
  g.letterSpacing = '0px';
  g.fillRect(412, 452, 200, 4);
  let size = 104;
  do { g.font = `italic 500 ${size}px 'Fraunces Variable', Georgia, serif`; size -= 6; } while (g.measureText(title).width > 800 && size > 40);
  g.fillText(title, 512, 612);
  g.font = "600 38px 'Inter Variable', sans-serif";
  g.letterSpacing = '5px';
  g.fillText('80 g', 514, 860);
}

/** Mazorca de cacao grabada: contorno, nervios y dos hojas, solo con líneas. */
function engravedPod(g: CanvasRenderingContext2D, h: number) {
  const curve = (k: number) => { g.beginPath(); g.moveTo(0, -h); g.bezierCurveTo(h * 0.74 * k, -h * 0.66, h * 0.74 * k, h * 0.62, 0, h); g.stroke(); };
  g.lineCap = 'round';
  // Los nervios se juntan hacia los lados, como en una pieza redonda
  for (let i = -7; i <= 7; i++) { const a = (i / 7) * (Math.PI / 2); g.lineWidth = Math.abs(i) === 7 ? h * 0.034 : i % 2 ? h * 0.012 : h * 0.024; curve(Math.sin(a)); }
  g.lineWidth = h * 0.05;
  g.beginPath(); g.moveTo(0, -h); g.quadraticCurveTo(h * 0.02, -h * 1.2, h * 0.16, -h * 1.34); g.stroke();
  for (const side of [-1, 1]) {
    g.save();
    g.translate(h * 0.03, -h * 1.1);
    g.scale(side, 1);
    g.rotate(side > 0 ? 0.5 : 0.36);
    const L = h * 1.08;
    g.lineWidth = h * 0.022;
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.3, -L * 0.34, L * 0.78, -L * 0.25, L, 0); g.bezierCurveTo(L * 0.74, L * 0.2, L * 0.3, L * 0.2, 0, 0); g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, -L * 0.07, L, 0); g.stroke();
    g.lineWidth = h * 0.012;
    for (let i = 1; i < 8; i++) { const x = (i / 8.4) * L; const y = -L * 0.035 * Math.sin((i / 8) * Math.PI); for (const up of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L * 0.07, y + up * L * 0.06, x + L * 0.1, y + up * L * 0.15 * Math.sin(((i + 1.4) / 9.6) * Math.PI)); g.stroke(); } }
    g.restore();
  }
}

const FINE = 1400;
/** Etiqueta del estilo elegante. Se pinta dos veces: en color y como mapa de metal (la tinta refleja, el papel no). */
function paintFineLabel(c: HTMLCanvasElement, paper: string, ink: string, title: string) {
  c.width = c.height = FINE;
  const g = c.getContext('2d')!;
  g.fillStyle = paper;
  g.fillRect(0, 0, FINE, FINE);
  g.strokeStyle = g.fillStyle = ink;
  // Marco doble con las esquinas rebajadas
  const frame = (d: number, r: number, w: number) => {
    const [a, b] = [d, FINE - d];
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(a + r, a); g.lineTo(b - r, a); g.arc(b, a, r, Math.PI, Math.PI / 2, true);
    g.lineTo(b, b - r); g.arc(b, b, r, -Math.PI / 2, Math.PI, true);
    g.lineTo(a + r, b); g.arc(a, b, r, 0, -Math.PI / 2, true);
    g.lineTo(a, a + r); g.arc(a, a, r, Math.PI / 2, 0, true);
    g.closePath(); g.stroke();
  };
  frame(66, 74, 9);
  frame(92, 74, 3);
  g.textAlign = 'center';
  g.font = "400 212px 'Fraunces Variable', Georgia, serif";
  g.letterSpacing = '30px';
  g.fillText('ORIGEN', FINE / 2 + 15, 400);
  g.save();
  g.translate(FINE / 2, 790);
  g.rotate(0.42);
  engravedPod(g, 205);
  g.restore();
  g.letterSpacing = '0px';
  let size = 128;
  do { g.font = `340 ${size}px 'Fraunces Variable', Georgia, serif`; size -= 6; } while (g.measureText(title).width > 1020 && size > 48);
  g.fillText(title, FINE / 2, 1210);
}

// ---------- Geometrías ----------
/** Una pieza: base cuadrada + "almohadilla" biselada con el relieve arriba. */
export function pieceGeometry() {
  const h = 0.36;
  const r = 0.07;
  const s = new Shape();
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
  const top = new ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.17, bevelSize: 0.1, bevelSegments: 5, curveSegments: 5 });
  top.translate(0, 0, 0.14);
  const base = new RoundedBoxGeometry(0.985, 0.985, 0.34, 3, 0.05); // ya viene sin índice, como la almohadilla
  const uv = base.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, -5, -5); // la base no lleva relieve
  const g = mergeGeometries([top, base])!;
  g.clearGroups();
  top.dispose();
  base.dispose();
  return g;
}

/** Aluminio arrugado con el borde roto. */
function foilGeometry() {
  const g = new BoxGeometry(3.2, 1.5, 0.66, 26, 12, 6);
  const p = g.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = Math.round(v.x * 50) * 7.3 + Math.round(v.y * 50) * 3.1 + Math.round(v.z * 50) * 11.7;
    const d = 0.045;
    v.x += (rnd(k) - 0.5) * d;
    v.z += (rnd(k + 9) - 0.5) * d * 1.6;
    v.y += (rnd(k + 5) - 0.5) * d;
    if (v.y > 0.6) v.y += rnd(Math.round(v.x * 8) + (v.z > 0 ? 40 : 90)) * 0.34;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Ruido suave en dos dimensiones (0–1), siempre igual. */
const noise = (x: number, y: number) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [smooth(0, 1, x - i), smooth(0, 1, y - j)];
  const at = (a: number, b: number) => rnd(a * 17.3 + b * 91.7);
  return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
};

/** Aluminio del estilo elegante: papel fino, con pliegues marcados y el borde rasgado casi recto. */
function fineFoilGeometry() {
  const g = new BoxGeometry(3.2, 1.36, 0.66, 150, 60, 8);
  const p = g.attributes.position;
  const crease = (x: number, y: number) => {
    let [v, a, f] = [0, 1, 1.5];
    for (let o = 0; o < 4; o++) { v += a * (1 - Math.abs(2 * noise(x * f + o * 13.1 + y * f * 0.5, y * f * 0.8 + o * 7.7) - 1)); a *= 0.5; f *= 2.15; }
    return v / 1.875;
  };
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const side = z > 0 ? 1 : -1;
    const top = smooth(0.28, 0.68, y);
    const out = smooth(-0.12, 0.12, y); // dentro de la funda va plano: no la atraviesa
    const tear = noise(x * 1.3 + side * 5, 3) * 0.13 + noise(x * 5.5, side * 9) * 0.055 + noise(x * 21, side * 4) * 0.028;
    p.setXYZ(i, x + (noise(y * 4, x + 40) - 0.5) * 0.05, y + (tear - 0.06) * top, z + side * (out * ((crease(x, y + side * 6) - 0.42) * 0.13 + 0.03 + top * 0.04) - (1 - out) * 0.06));
  }
  g.computeVertexNormals();
  return g;
}

/** Tableta completa; `apart` separa las piezas (0 = entera, 1 = dispersas). */
export class Bar {
  group = new Group();
  pieces: Mesh[] = [];
  wrapper = new Group();
  material: MeshPhysicalMaterial | MeshToonMaterial;
  private label = document.createElement('canvas');
  private labelTexture = new CanvasTexture(this.label);
  private metal?: { canvas: HTMLCanvasElement; map: CanvasTexture };
  private paper: MeshStandardMaterial | MeshToonMaterial;
  private front: MeshStandardMaterial | MeshToonMaterial;
  lift = new Float32Array(COLS * ROWS);

  constructor(flavour: Flavour, title: string, private toon?: Toon, fine = false) {
    const geo = pieceGeometry();
    if (toon) {
      this.material = new MeshToonMaterial({ gradientMap: toon.ramp, map: inkTexture() });
      this.paper = new MeshToonMaterial({ gradientMap: toon.ramp });
      this.front = new MeshToonMaterial({ gradientMap: toon.ramp, map: this.labelTexture });
    } else {
      this.material = new MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.32, sheen: 0.2, bumpMap: embossTexture(), bumpScale: 5 });
      this.paper = new MeshStandardMaterial({ roughness: 0.72 });
      this.front = new MeshStandardMaterial({ roughness: 0.66, map: this.labelTexture });
      if (fine) {
        const canvas = document.createElement('canvas');
        this.metal = { canvas, map: new CanvasTexture(canvas) };
        this.metal.map.anisotropy = 8;
        this.front = new MeshStandardMaterial({ map: this.labelTexture, roughness: 1, metalness: 1, roughnessMap: this.metal.map, metalnessMap: this.metal.map });
      }
    }
    const edge = toon && hull(geo);
    for (let i = 0; i < COLS * ROWS; i++) {
      const m = new Mesh(geo, this.material);
      if (toon) m.add(new Mesh(edge, toon.line));
      this.pieces.push(m);
      this.group.add(m);
    }
    this.labelTexture.colorSpace = SRGBColorSpace;
    this.labelTexture.anisotropy = 8;
    const sleeve = new Mesh(new RoundedBoxGeometry(3.26, 3.2, 0.74, 3, 0.06), [this.paper, this.paper, this.paper, this.paper, this.front, this.paper]);
    sleeve.position.set(0, -1.05, 0.03);
    let crumple: BufferGeometry = fine ? fineFoilGeometry() : foilGeometry();
    if (toon) { // cada pliegue, un tono plano
      const smoothed = crumple;
      crumple = smoothed.toNonIndexed();
      crumple.computeVertexNormals();
      smoothed.dispose();
    }
    const foil = new Mesh(crumple, toon
      ? new MeshToonMaterial({ color: '#ffd996', gradientMap: toon.ramp })
      : new MeshStandardMaterial({ color: fine ? '#e9c88a' : '#f0cf93', metalness: 1, roughness: fine ? 0.3 : 0.27, flatShading: !fine }));
    foil.position.set(0, 0.35, 0.03);
    this.wrapper.add(sleeve, foil);
    if (toon) for (const m of [sleeve, foil]) m.add(new Mesh(hull(m.geometry), toon.line));
    this.group.add(this.wrapper);
    this.paint(flavour, title);
    this.arrange(0, 0);
  }
  paint(f: Flavour, title: string) {
    this.material.color.set(f.choc);
    this.paper.color.set(f.paper);
    if (this.metal) {
      paintFineLabel(this.label, f.paper, f.ink, title);
      paintFineLabel(this.metal.canvas, 'rgb(0,200,0)', 'rgb(0,82,255)', title); // verde = aspereza · azul = metal
      this.metal.map.needsUpdate = true;
    } else (this.toon ? paintPopLabel : paintLabel)(this.label, f, title);
    this.labelTexture.needsUpdate = true;
  }
  /** crack 0–1: se desprende la esquina · apart 0–1: todas las piezas se dispersan */
  arrange(crack: number, apart: number, time = 0) {
    this.pieces.forEach((m, i) => {
      const cx = (i % COLS) - (COLS - 1) / 2;
      const cy = (ROWS - 1) / 2 - Math.floor(i / COLS);
      const corner = i === 2 || i === 5 || i === 1 ? crack : 0;
      const a = rnd(i) * TAU;
      const out = apart * (1.7 + rnd(i + 3) * 1.5);
      const wob = apart * 0.16 * Math.sin(time * 1.1 + i * 1.7);
      m.position.set(
        cx + corner * (0.55 + 0.35 * (i === 2 ? 1 : 0)) + (cx * 0.95 + Math.cos(a) * 0.5) * out,
        cy + corner * (0.42 + 0.2 * (i === 2 ? 1 : 0)) + (cy * 0.42 + Math.sin(a) * 0.35) * out + wob,
        this.lift[i] * 0.75 + corner * 0.35 + (rnd(i + 7) - 0.4) * 1.7 * out,
      );
      m.rotation.set((rnd(i + 11) - 0.5) * 3.4 * apart + corner * 0.35 + wob, (rnd(i + 13) - 0.5) * 3.4 * apart - corner * 0.5 + this.lift[i] * 0.35, (rnd(i + 17) - 0.5) * 2 * apart - corner * 0.28);
    });
  }
}
