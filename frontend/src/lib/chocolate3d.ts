// Escena 3D de chocolate (three.js), modelada por código: no descarga modelos ni texturas.
//   - Tableta de 15 piezas con relieve de cacao, papel de aluminio arrugado y funda de papel con la etiqueta.
//   - Cinta de chocolate líquido que la rodea, gotas e ingredientes de cada sabor.
//   - "story": portada; la tableta se abre, se parte y cambia de lado según el desplazamiento.
//   - "world": acceso; la tableta flota sobre un mar de chocolate y responde a lo que se escribe.
//   - Con `toon` (inicio) todo se pinta en cel shading: dos tonos planos, sombra violeta y contorno de tinta.
// Se carga aparte (import dinámico), se detiene cuando no está a la vista y libera la GPU al salir.
import {
  AdditiveBlending, AmbientLight, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DataTexture,
  DirectionalLight, ExtrudeGeometry, Fog, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, MeshToonMaterial,
  NearestFilter, NeutralToneMapping, NoToneMapping, Object3D, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Points, PointsMaterial, Quaternion,
  Euler, RedFormat, Scene, ShaderMaterial, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer, type Material,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Flavour, FlavourId } from './flavours';

const COLS = 3;
const ROWS = 5;
const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Ruido repetible: la misma semilla da siempre el mismo valor (0–1). */
const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- Acabado de dibujo animado (cel shading) ----------
const INK = '#140a26';
interface Toon { ramp: DataTexture; line: ShaderMaterial }

/** Escalera de luz (sombra, luz y un toque de brillo, sin degradados) y el material del contorno de tinta. */
function makeToon(): Toon {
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
function hull(g: BufferGeometry) {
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

const dust = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,236,190,1)');
  r.addColorStop(0.35, 'rgba(240,190,100,.5)');
  r.addColorStop(1, 'rgba(240,190,100,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
};

// ---------- Geometrías ----------
/** Una pieza: base cuadrada + "almohadilla" biselada con el relieve arriba. */
function pieceGeometry() {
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

const mapleLeaf = () => {
  const half = [[0, 1], [0.16, 0.7], [0.34, 0.79], [0.27, 0.36], [0.5, 0.58], [0.56, 0.45], [0.84, 0.5], [0.75, 0.24], [0.9, 0.15], [0.45, -0.2], [0.5, -0.38], [0.05, -0.3], [0.05, -0.85]];
  const s = new Shape();
  s.moveTo(0, 1);
  half.slice(1).forEach(([x, y]) => s.lineTo(x, y));
  half.slice(1).reverse().forEach(([x, y]) => s.lineTo(-x, y));
  return new ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
};
const flower = () => {
  const s = new Shape();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * TAU;
    const r = 0.45 + 0.5 * Math.abs(Math.cos(a * 2.5));
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(r, 0);
  }
  return new ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3 });
};
const berry = () => {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 34; i++) {
    const y = 1 - (i / 33) * 2;
    const a = i * 2.39996;
    const r = Math.sqrt(1 - y * y) * (y < 0 ? 0.92 : 0.78);
    parts.push(new SphereGeometry(0.3, 10, 8).translate(Math.cos(a) * r * 0.72, y * 0.82, Math.sin(a) * r * 0.72));
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((x) => x.dispose());
  return g;
};
const bean = () => {
  const g = new SphereGeometry(1, 24, 18);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const groove = 1 - 0.13 * Math.exp(-(x * x) * 40) * (z > 0 ? 1 : 0);
    p.setXYZ(i, x * 0.58 * (1 - 0.12 * y), y, z * 0.42 * groove);
  }
  g.computeVertexNormals();
  return g;
};

/** Ingredientes que flotan alrededor según el sabor. */
const EXTRAS: Record<FlavourId, { make: () => BufferGeometry; colour: string; pop: string; size: number; gloss: number }> = {
  cacao: { make: bean, colour: '#6d3a20', pop: '#c8734e', size: 0.36, gloss: 0.45 },
  leche: { make: () => new SphereGeometry(1, 28, 20), colour: '#fff6e8', pop: '#fff4e0', size: 0.2, gloss: 0.12 },
  blanca: { make: flower, colour: '#ffe9a8', pop: '#ffb347', size: 0.34, gloss: 0.5 },
  ruby: { make: berry, colour: '#b3203f', pop: '#c93a78', size: 0.27, gloss: 0.3 },
  maple: { make: mapleLeaf, colour: '#c8321b', pop: '#ff5e8a', size: 0.4, gloss: 0.45 },
};

/** Cinta de chocolate líquido: un tubo de grosor variable cuya onda avanza. */
class Ribbon {
  mesh: Mesh;
  private readonly seg = 170;
  private readonly rad = 14;
  private pts: Vector3[];
  private n: Vector3[];
  private b: Vector3[];
  constructor(material: Material, toon?: Toon) {
    const path: Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const a = -0.6 + t * TAU * 1.35;
      const r = 2.35 + Math.sin(t * Math.PI) * 0.5;
      path.push(new Vector3(Math.cos(a) * r, -2.9 + t * 5.6 + Math.sin(t * 9) * 0.22, Math.sin(a) * r * 0.72));
    }
    const curve = new CatmullRomCurve3(path);
    this.pts = curve.getSpacedPoints(this.seg);
    const f = curve.computeFrenetFrames(this.seg, false);
    this.n = f.normals;
    this.b = f.binormals;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array((this.seg + 1) * (this.rad + 1) * 3), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array((this.seg + 1) * (this.rad + 1) * 3), 3));
    const idx: number[] = [];
    for (let i = 0; i < this.seg; i++) {
      for (let j = 0; j < this.rad; j++) {
        const a = i * (this.rad + 1) + j;
        const c = a + this.rad + 1;
        idx.push(a, a + 1, c, c, a + 1, c + 1);
      }
    }
    g.setIndex(idx);
    this.mesh = new Mesh(g, material);
    this.mesh.frustumCulled = false;
    if (toon) { // el contorno comparte la forma: se mueve con las ondas
      const o = new Mesh(g, toon.line);
      o.frustumCulled = false;
      this.mesh.add(o);
    }
  }
  /** grow 0–1: cuánto se ha vertido · time: mueve las ondas del líquido */
  update(grow: number, time: number) {
    this.mesh.visible = grow > 0.01;
    if (!this.mesh.visible) return;
    const pos = this.mesh.geometry.attributes.position as BufferAttribute;
    const nor = this.mesh.geometry.attributes.normal as BufferAttribute;
    let k = 0;
    for (let i = 0; i <= this.seg; i++) {
      const t = i / this.seg;
      const head = clamp((grow * 1.12 - t) / 0.12);
      const body = Math.pow(Math.sin(Math.PI * clamp(t / Math.max(grow, 0.05))), 0.55);
      const r = 0.34 * head * body * (0.62 + 0.24 * Math.sin(t * 21 - time * 2.1) + 0.14 * Math.sin(t * 47 + time * 1.3));
      for (let j = 0; j <= this.rad; j++) {
        const a = (j / this.rad) * TAU;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const nx = c * this.n[i].x + s * this.b[i].x;
        const ny = c * this.n[i].y + s * this.b[i].y;
        const nz = c * this.n[i].z + s * this.b[i].z;
        pos.setXYZ(k, this.pts[i].x + nx * r, this.pts[i].y + ny * r, this.pts[i].z + nz * r);
        nor.setXYZ(k++, nx, ny, nz);
      }
    }
    pos.needsUpdate = true;
    nor.needsUpdate = true;
  }
}

/** Tableta completa; `apart` separa las piezas (0 = entera, 1 = dispersas). */
export class Bar {
  group = new Group();
  pieces: Mesh[] = [];
  wrapper = new Group();
  material: MeshPhysicalMaterial | MeshToonMaterial;
  private label = document.createElement('canvas');
  private labelTexture = new CanvasTexture(this.label);
  private paper: MeshStandardMaterial | MeshToonMaterial;
  private front: MeshStandardMaterial | MeshToonMaterial;
  lift = new Float32Array(COLS * ROWS);

  constructor(flavour: Flavour, title: string, private toon?: Toon) {
    const geo = pieceGeometry();
    if (toon) {
      this.material = new MeshToonMaterial({ gradientMap: toon.ramp, map: inkTexture() });
      this.paper = new MeshToonMaterial({ gradientMap: toon.ramp });
      this.front = new MeshToonMaterial({ gradientMap: toon.ramp, map: this.labelTexture });
    } else {
      this.material = new MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.32, sheen: 0.2, bumpMap: embossTexture(), bumpScale: 5 });
      this.paper = new MeshStandardMaterial({ roughness: 0.72 });
      this.front = new MeshStandardMaterial({ roughness: 0.66, map: this.labelTexture });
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
    let crumple: BufferGeometry = foilGeometry();
    if (toon) { // cada pliegue, un tono plano
      const smoothed = crumple;
      crumple = smoothed.toNonIndexed();
      crumple.computeVertexNormals();
      smoothed.dispose();
    }
    const foil = new Mesh(crumple, toon
      ? new MeshToonMaterial({ color: '#ffd996', gradientMap: toon.ramp })
      : new MeshStandardMaterial({ color: '#f0cf93', metalness: 1, roughness: 0.27, flatShading: true }));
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
    (this.toon ? paintPopLabel : paintLabel)(this.label, f, title);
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

export interface Stage {
  setFlavour: (f: Flavour, title: string) => void;
  /** Posición del relato, en pantallas (0 = portada … 3 = piezas dispersas) */
  setProgress: (p: number) => void;
  /** Cuántas piezas se levantan (una por carácter escrito) */
  setLift: (n: number) => void;
  /** Gira hacia el campo activo: -1 izquierda … 1 derecha */
  setLook: (x: number) => void;
  shake: () => void;
  burst: () => void;
  dispose: () => void;
}

interface Options { mode: 'story' | 'world'; flavour: Flavour; title: string; still?: boolean; toon?: boolean; onReady?: () => void }

export function createStage(host: HTMLElement, { mode, flavour, title, still = false, toon: cartoon = false, onReady }: Options): Stage {
  const small = host.clientWidth < 768;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.6 : 1.8));
  renderer.toneMapping = cartoon ? NoToneMapping : NeutralToneMapping; // en dibujo, el color sale tal cual
  renderer.toneMappingExposure = 0.95;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.appendChild(renderer.domElement);

  const scene = new Scene();
  const toon = cartoon ? makeToon() : undefined;
  const camera = new PerspectiveCamera(32, 1, 0.1, 80);
  let env: ReturnType<PMREMGenerator['fromScene']> | null = null;
  if (toon) {
    // Dibujo: una sola luz dura y un fondo violeta que tiñe las sombras
    const key = new DirectionalLight('#fffaf0', Math.PI * 0.92);
    key.position.set(5, 6, 7);
    scene.add(key, new AmbientLight('#7a4fe0', 0.55));
  } else {
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    env = pmrem.fromScene(room, 0.03);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.5;
    pmrem.dispose();
    room.dispose();
    const key = new DirectionalLight('#fff1dc', 1.7);
    key.position.set(4, 6, 8);
    const rim = new PointLight('#ffb45e', 60, 30);
    rim.position.set(-5, 3, -4);
    scene.add(key, rim);
  }

  // El grupo "rig" lleva la tableta y todo lo que la acompaña
  const rig = new Group();
  scene.add(rig);
  const bar = new Bar(flavour, title, toon);
  rig.add(bar.group);
  document.fonts?.load(toon ? '400 80px Anton' : "600 80px 'Fraunces Variable'").then(() => bar.paint(current, currentTitle)).catch(() => {});

  const liquid = toon
    ? new MeshToonMaterial({ color: flavour.liquid, gradientMap: toon.ramp })
    : new MeshPhysicalMaterial({ color: flavour.liquid, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 });
  const ribbon = new Ribbon(liquid, toon);
  /** Contorno de un grupo de copias: usa las mismas posiciones, así que se mueve con ellas. */
  const outline = (m: InstancedMesh) => {
    if (!toon) return;
    const o = new InstancedMesh(hull(m.geometry), toon.line, m.count);
    o.instanceMatrix = m.instanceMatrix;
    o.frustumCulled = false;
    m.add(o);
  };
  rig.add(ribbon.mesh);

  // Gotas de chocolate e ingredientes (InstancedMesh: una sola llamada de dibujo por tipo)
  const dummy = new Object3D();
  const DROPS = small ? 10 : 16;
  const drops = new InstancedMesh(new SphereGeometry(1, 20, 16), liquid, DROPS);
  outline(drops);
  rig.add(drops);
  const COUNT = small ? 8 : 13;
  const extraMat = toon ? new MeshToonMaterial({ gradientMap: toon.ramp }) : new MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.4 });
  let extras: InstancedMesh | null = null;
  const buildExtras = (f: Flavour) => {
    const e = EXTRAS[f.id];
    if (extras) { rig.remove(extras); extras.traverse((o) => (o as Mesh).geometry?.dispose()); extras.dispose(); }
    extraMat.color.set(toon ? e.pop : e.colour);
    if (!(extraMat instanceof MeshToonMaterial)) extraMat.roughness = e.gloss;
    extras = new InstancedMesh(e.make(), extraMat, COUNT);
    extras.frustumCulled = false;
    outline(extras);
    rig.add(extras);
  };
  buildExtras(flavour);

  // ---------- Mundo de chocolate del acceso ----------
  let sea: Mesh<PlaneGeometry, MeshPhysicalMaterial> | null = null;
  let sparks: Points | null = null;
  const rings: Mesh[] = [];
  const satellites: Mesh[] = [];
  if (mode === 'world') {
    scene.fog = new Fog('#1c0e08', 14, 34);
    sea = new Mesh(new PlaneGeometry(60, 40, small ? 70 : 110, small ? 50 : 74), new MeshPhysicalMaterial({ color: '#4a2210', roughness: 0.34, clearcoat: 0.4, clearcoatRoughness: 0.3, envMap: env?.texture ?? null, envMapIntensity: 0.3 }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -4.2, -6);
    scene.add(sea);
    const N = small ? 90 : 190;
    const p = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { p[i * 3] = (rnd(i) - 0.5) * 24; p[i * 3 + 1] = rnd(i + 0.3) * 11 - 4; p[i * 3 + 2] = rnd(i + 0.6) * 12 - 9; }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3));
    sparks = new Points(g, new PointsMaterial({ size: 0.16, map: dust(), transparent: true, depthWrite: false, blending: AdditiveBlending }));
    scene.add(sparks);
    // Órbitas luminosas por las que viajan piezas de chocolate
    const satGeo = pieceGeometry();
    [3.6, 4.5].forEach((r, i) => {
      const ring = new Mesh(new TorusGeometry(r, 0.012, 6, 160), new MeshBasicMaterial({ color: '#e9b866', transparent: true, opacity: 0.55 }));
      ring.rotation.set(1.25 + i * 0.35, i ? -0.45 : 0.4, 0);
      rig.add(ring);
      rings.push(ring);
      for (let k = 0; k < 2 + i; k++) {
        const s = new Mesh(satGeo, bar.material);
        s.scale.setScalar(0.42);
        s.userData = { r, ring: i, a: (k / (2 + i)) * TAU };
        rig.add(s);
        satellites.push(s);
      }
    });
    bar.wrapper.visible = false;
  }

  // ---------- Estado ----------
  let current = flavour;
  let currentTitle = title;
  let next: { f: Flavour; title: string } | null = null;
  let swap = 1; // 0→1 durante el cambio de sabor
  let progress = 0;
  let shown = 0;
  let liftTarget = 0;
  let look = 0;
  let shakeT = 0;
  let burstT = 0;
  let intro = still ? 1 : 0;
  let wide = true;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };

  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    if (toon) { // grosor de la tinta en píxeles reales: parecido al de las ilustraciones
      toon.line.uniforms.uSize.value.set(w, h);
      toon.line.uniforms.uWidth.value = small ? 2.4 : 3.6;
    }
    wide = w / h > 1.05;
    camera.aspect = w / h;
    // En pantallas altas y estrechas la cámara se aleja para que la tableta entre completa
    camera.position.set(0, 0.2, wide ? 15 : Math.min(27, 13.5 / Math.min(1, camera.aspect * 1.12)));
    camera.updateProjectionMatrix();
    if (still) draw(0);
  };

  const place = (mesh: InstancedMesh, count: number, size: number, seed: number, t: number, spread: number, show: number) => {
    for (let i = 0; i < count; i++) {
      const a = rnd(i + seed) * TAU + t * (0.1 + rnd(i + seed + 2) * 0.12);
      const r = (2.5 + rnd(i + seed + 4) * 2.3) * spread;
      dummy.position.set(Math.cos(a) * r, (rnd(i + seed + 6) - 0.5) * 7.4 * spread + Math.sin(t * 0.9 + i) * 0.16, Math.sin(a) * r * 0.62 - 0.3);
      dummy.rotation.set(t * 0.4 * (rnd(i + seed) + 0.3) + i, t * 0.55 * rnd(i + seed + 1) + i * 2, i);
      dummy.scale.setScalar(size * (0.55 + rnd(i + seed + 8) * 0.75) * show);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  let t = 0;
  function draw(dt: number) {
    t += dt;
    intro = Math.min(1, intro + dt / 1.5);
    const enter = 1 - Math.pow(1 - intro, 3);
    shown = still ? progress : shown + (progress - shown) * Math.min(1, dt * 7);
    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 4);
    pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 4);
    // Cambio de sabor: la tableta gira y a mitad del giro cambia de color y de etiqueta
    if (swap < 1) {
      swap = Math.min(1, swap + dt / 0.95);
      if (next && swap >= 0.42) {
        current = next.f;
        currentTitle = next.title;
        next = null;
        bar.paint(current, currentTitle);
        liquid.color.set(current.liquid);
        buildExtras(current);
      }
    }
    const spin = smooth(0, 1, swap) * TAU;
    const dip = Math.sin(swap * Math.PI);
    burstT = burstT > 0 ? Math.min(1, burstT + dt / 0.8) : 0;
    shakeT = Math.max(0, shakeT - dt / 0.6);
    for (let i = 0; i < bar.lift.length; i++) bar.lift[i] += ((i < liftTarget ? 1 : 0) - bar.lift[i]) * Math.min(1, dt * 9);

    if (mode === 'story') {
      const p = shown;
      const a = smooth(0, 1, p);
      const b = smooth(1, 2, p);
      const c = smooth(2, 3, p);
      const side = wide ? 2.9 : 0;
      const up = wide ? 0 : 1.55;
      rig.position.set(side * a - side * 2 * b + side * c, lerp(wide ? 0.25 : 0.9, up, clamp(p)), 0);
      rig.scale.setScalar((wide ? 0.98 : lerp(0.92, 0.72, clamp(p))) * (0.6 + 0.4 * enter) * (1 - 0.1 * dip));
      bar.group.rotation.set(
        -0.1 + pointer.sy * 0.18 + 0.12 * b,
        -0.42 + (1 - enter) * -2.4 + a * (TAU - 0.12) + b * 1.05 + c * (TAU - 0.5) + spin + Math.sin(t * 0.5) * 0.12 + pointer.sx * 0.35,
        0.2 - 0.42 * b + 0.2 * c,
      );
      // La funda se desliza hacia abajo, después se parte la esquina y al final se separan todas las piezas
      const open = smooth(0.25, 0.95, p);
      bar.wrapper.position.y = -open * 10;
      bar.wrapper.rotation.z = open * 0.25;
      bar.wrapper.visible = open < 0.99;
      bar.arrange(smooth(1.15, 1.9, p), smooth(2.15, 3, p), t);
      ribbon.mesh.rotation.y = t * 0.16 + p * 1.4 + spin * 0.5;
      ribbon.update((swap < 1 ? smooth(0.35, 1, swap) : 1) * enter * (1 - smooth(0.1, 0.8, p)), t);
      const others = enter * (1 - dip * 0.9);
      place(drops, DROPS, 0.13, 50, t, 1 + c * 0.4, others);
      if (extras) place(extras, COUNT, EXTRAS[current.id].size, 10, t, 1.08 + c * 0.35, others);
    } else {
      const s = shakeT > 0 ? Math.sin(shakeT * 42) * shakeT * 0.35 : 0;
      const boom = burstT > 0 ? 1 - Math.pow(1 - burstT, 3) : 0;
      rig.position.set(s, (wide ? 0.35 : 0.5) + Math.sin(t * 0.8) * 0.16 + (1 - enter) * -5, 0);
      rig.scale.setScalar(wide ? 0.72 : 0.9);
      bar.group.rotation.set(-0.12 + pointer.sy * 0.22 + s * 0.4, -0.35 + (1 - enter) * 4 + look * 0.4 + pointer.sx * 0.45 + Math.sin(t * 0.45) * 0.22 + boom * 2.6, 0.1 + s);
      bar.arrange(0, boom * 1.7, t);
      ribbon.mesh.rotation.y = -t * 0.2;
      ribbon.update(enter * (1 - boom), t);
      place(drops, DROPS, 0.12, 50, t, 1 + boom * 1.6, enter);
      if (extras) place(extras, COUNT, EXTRAS[current.id].size * 0.9, 10, t, 1.15 + boom * 1.6, enter);
      rings.forEach((r, i) => { r.rotation.z = t * (i ? -0.1 : 0.14); });
      const q = new Quaternion();
      const e = new Euler();
      for (const m of satellites) {
        const d = m.userData as { r: number; ring: number; a: number };
        const ang = d.a + t * (d.ring ? -0.32 : 0.42);
        m.position.set(Math.cos(ang) * d.r * (1 + boom), Math.sin(ang) * d.r * (1 + boom), 0).applyMatrix4(new Matrix4().makeRotationFromQuaternion(q.setFromEuler(e.set(1.25 + d.ring * 0.35, d.ring ? -0.45 : 0.4, 0))));
        m.rotation.set(t * 0.7 + d.a, t * 0.5, 0);
      }
      if (sea) waves(sea.geometry, t, boom);
      if (sparks) { sparks.rotation.y = Math.sin(t * 0.06) * 0.3; sparks.position.y = Math.sin(t * 0.22) * 0.5; }
      camera.position.x += (pointer.sx * 1.1 - camera.position.x) * Math.min(1, dt * 3);
      camera.lookAt(0, 0, 0);
      // La escena se corre a la izquierda: en escritorio deja sitio al formulario y en celular, al osito
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w && h) camera.setViewOffset(w, h, w >= 980 ? w * 0.2 : w * 0.25, w >= 980 ? h * 0.13 : h * 0.04, w, h);
    }
    renderer.render(scene, camera);
  }

  /** Oleaje con normales exactas (derivadas de la misma función). */
  function waves(g: PlaneGeometry, time: number, boom: number) {
    const p = g.attributes.position as BufferAttribute;
    const n = g.attributes.normal as BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const d = Math.hypot(x, y + 6) + 0.001;
      const ring = Math.exp(-d * 0.16) * (0.3 + boom * 0.9);
      const z = 0.24 * Math.sin(x * 0.55 + time * 0.8) + 0.2 * Math.sin(y * 0.7 - time * 0.65 + x * 0.2) + ring * Math.sin(d * 2.1 - time * 2.6);
      const dr = ring * 2.1 * Math.cos(d * 2.1 - time * 2.6);
      const dx = 0.132 * Math.cos(x * 0.55 + time * 0.8) + 0.04 * Math.cos(y * 0.7 - time * 0.65 + x * 0.2) + dr * (x / d);
      const dy = 0.14 * Math.cos(y * 0.7 - time * 0.65 + x * 0.2) + dr * ((y + 6) / d);
      const l = 1 / Math.hypot(dx, dy, 1);
      p.setZ(i, z);
      n.setXYZ(i, -dx * l, -dy * l, l);
    }
    p.needsUpdate = true;
    n.needsUpdate = true;
  }

  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  // Fuera de la pantalla no se piden cuadros; al volver a verse, sigue donde estaba
  let visible = true;
  let running = false;
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && running && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }, { rootMargin: '-5% 0px' }); // con solo un filo asomando (celular, arriba del todo) todavía no trabaja
  io.observe(host);

  let raf = 0;
  let last = performance.now();
  const frame = (now: number) => {
    raf = visible ? requestAnimationFrame(frame) : 0;
    if (!visible || document.hidden) { last = now; return; }
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    draw(dt);
  };
  // Los materiales se compilan en segundo plano: la página no se congela mientras se prepara la escena
  let disposed = false;
  const start = () => {
    if (disposed) return;
    last = performance.now();
    draw(0);
    running = !still;
    if (running) raf = requestAnimationFrame(frame);
    onReady?.();
  };
  const compiled = renderer.compileAsync(scene, camera).then(start, start);

  return {
    setFlavour: (f, name) => {
      if (f.id === (next?.f.id ?? current.id) && name === (next?.title ?? currentTitle)) return;
      next = { f, title: name };
      if (swap >= 1 || swap > 0.42) swap = 0;
    },
    setProgress: (p) => { progress = p; if (still) draw(0); },
    setLift: (n) => { liftTarget = Math.min(COLS * ROWS, n); },
    setLook: (x) => { look = x; },
    shake: () => { shakeT = 1; },
    burst: () => { burstT = 0.001; },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      renderer.domElement.remove();
      // Si aún se estaban compilando los materiales, se espera: liberarlos a medias hace fallar a three.js
      compiled.finally(free);
    },
  };

  function free() {
    scene.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => {
        const s = x as MeshPhysicalMaterial;
        s.map?.dispose();
        s.bumpMap?.dispose();
        (x as Partial<MeshToonMaterial>).gradientMap?.dispose();
        s.dispose();
      });
    });
    env?.dispose();
    renderer.forceContextLoss();
    renderer.dispose();
  }
}

/** Foto de producto: la tableta sobre un fondo de color, para la carta (se genera una vez y se guarda como imagen). */
export function renderProductShot(f: Flavour, title: string, w = 1200, h = 900): HTMLCanvasElement {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(w * 2, h * 2, false);
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.5;
  const camera = new PerspectiveCamera(28, w / h, 0.1, 60);
  camera.position.set(0, 0, 15.5);
  const key = new DirectionalLight('#fff3e0', 1.8);
  key.position.set(5, 7, 9);
  const rim = new PointLight(new Color('#ffb45e'), 80, 30);
  rim.position.set(-6, 3, -3);
  scene.add(key, rim);
  const bar = new Bar(f, title);
  bar.group.rotation.set(-0.28, -0.48, 0.3);
  bar.group.position.set(-0.55, 0, 0);
  scene.add(bar.group);
  const e = EXTRAS[f.id];
  const mat = new MeshPhysicalMaterial({ color: e.colour, roughness: e.gloss, clearcoat: 0.4 });
  const geo = e.make();
  [[3.1, 1.9, 0.6, 1.25], [4.7, -0.5, -0.8, 0.9], [2.9, -2, 1, 1.4], [-3.9, 1.9, -1, 1], [-3.7, -1.6, 0.6, 1.2], [-4.4, 0.2, -1.6, 0.8]].forEach(([x, y, z, s], i) => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.setScalar(e.size * s * 1.25);
    m.rotation.set(i * 0.9 + 0.3, i * 1.3, i * 0.7);
    scene.add(m);
  });
  const loose = new Mesh(bar.pieces[0].geometry, bar.material);
  loose.position.set(3.05, 0.35, 0.8);
  loose.rotation.set(-0.5, 0.6, 0.5);
  scene.add(loose);
  renderer.render(scene, camera);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const g = out.getContext('2d')!;
  const bg = g.createRadialGradient(w * 0.45, h * 0.42, 40, w * 0.5, h * 0.5, w * 0.72);
  bg.addColorStop(0, f.bg[0]);
  bg.addColorStop(1, f.bg[1]);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high';
  g.shadowColor = 'rgba(20,8,2,.55)';
  g.shadowBlur = 46;
  g.shadowOffsetY = 34;
  g.drawImage(renderer.domElement, 0, 0, w, h);
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
