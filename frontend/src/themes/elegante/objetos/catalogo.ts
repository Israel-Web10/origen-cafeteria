// Los objetos: qué archivo lleva cada uno, con qué materiales, cómo se coloca y qué hace cuando le toca.
// Medidas de la mesa: 1 unidad = 10 cm. Las formas se hacen con Blender (frontend/scripts/blender/).
import { BufferAttribute, BufferGeometry, Color, Euler, Mesh, Object3D, Points, Quaternion, ShaderMaterial, Vector2, Vector3, type Group, type MeshPhysicalMaterial, type Texture } from 'three';
import { FLAVOURS } from '../../../lib/flavours';
import type { ObjectId } from './objetos';
import { clamp, lerp, smooth, Spring } from './muelle';
import { fibrous, gilded, glassy, liquid, physical, sugared } from './studio';

/** Un objeto ya montado: sus piezas y sus materiales, por nombre */
export interface Live {
  group: Group;
  pieces: Record<string, Object3D>;
  home: Record<string, Vector3>;
  materials: Record<string, MeshPhysicalMaterial>;
  meshes: Mesh[];
  springs: Record<string, Spring>;
}
export interface Context { ink: Color; textures: Record<string, Texture> }

/** Lo que le pasa al objeto en este instante */
export interface Act {
  /** 1: delante, en su sitio · 0: se fue */
  here: number;
  /** Segundos desde que llegó delante */
  since: number;
  /** Empujón de la mesa al girar (aceleración): hacia los lados y hacia el fondo */
  push: Vector2;
  time: number;
  /** Cuánto se abre lo que se abre, de 0 a 1 (lo manda la página: al bajar, o si el local está abierto) */
  open: number;
}

export interface ObjectDef {
  textures?: Record<string, { file: string; data?: boolean }>;
  materials: Record<string, (c: Context) => MeshPhysicalMaterial>;
  /** Arreglos al montarlo (repetir una pieza, apilar…) */
  arrange?: (live: Live, c: Context) => void;
  /** Su gesto. Devuelve si todavía se mueve. */
  pose?: (live: Live, act: Act, dt: number) => boolean;
  /** Tamaño en la mesa, giro que mejor le va (radianes) y, si no es simétrico, cuánto se corre para quedar centrado */
  scale: number;
  yaw: number;
  shift?: [number, number];
  /** Encuadre: altura del centro de la vista y alto y ancho que hay que ver */
  view: { y: number; tall: number; wide: number };
  /** Radio de la sombra de apoyo, a lo ancho y a lo hondo */
  contact: [number, number];
  /** De dónde sale el vapor, y cuánto mide */
  steam?: { at: [number, number, number]; size: [number, number] };
}

const GOLD = '#e4c590';
const porcelain = ({ ink }: Context) => physical({ color: ink, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.045 });
const ivory = () => physical({ color: '#ece5d6', roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.06 });
const gold = () => physical({ color: GOLD, metalness: 1, roughness: 0.2 });
const bite = { roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.28 };

// Los cinco sabores de abajo arriba, del más claro al más oscuro. Un punto más hondos que en la portada: aquí les da el sol
const STACK = ([['blanca', 0.8, 0.94], ['ruby', 0.52, 0.8], ['leche', 0.86, 0.72], ['maple', 0.8, 0.62], ['cacao', 1, 0.92]] as const).map(([id, s, l]) => {
  const c = new Color(FLAVOURS.find((f) => f.id === id)!.choc);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return c.setHSL(hsl.h, hsl.s * s, hsl.l * l);
});

/** El líquido se queda atrás cuando la mesa arranca y se pasa cuando frena, como en una taza de verdad */
const sway = (live: Live, stiff: number, calm: number) => { live.springs.swayX = new Spring(0, stiff, calm); live.springs.swayZ = new Spring(0, stiff, calm); };
function slosh(live: Live, act: Act, dt: number, much: number) {
  const { swayX, swayZ } = live.springs;
  return { x: clamp(swayX.step(0, dt, -act.push.x * much), -0.16, 0.16), z: clamp(swayZ.step(0, dt, act.push.y * much), -0.16, 0.16), busy: swayX.busy(0) || swayZ.busy(0) };
}
/** Repite una pieza con la misma forma */
function copies(live: Live, name: string, count: number, material?: (i: number) => MeshPhysicalMaterial) {
  const base = live.pieces[name];
  const mesh = base.children[0] as Mesh;
  return Array.from({ length: count }, (_, i) => {
    const slot = i ? new Object3D() : base;
    if (i) {
      const m = new Mesh(mesh.geometry, material ? material(i) : mesh.material);
      m.castShadow = m.receiveShadow = true;
      live.meshes.push(m);
      slot.add(m);
      slot.position.copy(base.position);
      base.parent!.add(slot);
    }
    live.pieces[`${name}${i}`] = slot;
    live.home[`${name}${i}`] = slot.position.clone();
    return slot;
  });
}
const SPIN = new Vector3(-0.1217, 0.9912, 0.0523); // el molinillo está un poco inclinado: este es su eje
const [LEAN, TILT] = [new Euler(), new Quaternion()];
/** Radio por dentro de la taza a cada altura, para cuando el café va subiendo */
const CUP: [number, number][] = [[0.124, 0.1], [0.15, 0.28], [0.22, 0.376], [0.335, 0.426], [0.46, 0.443], [0.505, 0.45]];
const cupRadius = (h: number) => { for (let i = 1; i < CUP.length; i++) if (h <= CUP[i][0]) return lerp(CUP[i - 1][1], CUP[i][1], (h - CUP[i - 1][0]) / (CUP[i][0] - CUP[i - 1][0])); return 0.45; };

export const OBJECTS: Record<ObjectId, ObjectDef> = {
  taza: {
    textures: { cafe: { file: 'cafe.webp' } },
    materials: {
      loza: porcelain, 'loza-clara': ivory, oro: gold,
      cafe: ({ textures }) => physical({ map: textures.cafe, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.12 }),
    },
    arrange(live) { sway(live, 150, 0.1); live.springs.flip = new Spring(1, 15, 0.74); live.springs.fill = new Spring(1, 6, 1); },
    // Boca abajo sobre su plato si `open` es 0; al abrir, da la vuelta y se llena
    pose(live, act, dt) {
      const { flip, fill } = live.springs;
      const f = flip.step(act.open, dt);
      const up = smooth(0.86, 1, f) * act.open;
      const level = clamp(fill.step(up, dt));
      const angle = (1 - f) * Math.PI;
      const cup = live.pieces.taza;
      const pivot = 0.3805;
      const y0 = live.home.taza.y - pivot;
      cup.rotation.x = angle;
      cup.position.set(0, pivot + Math.cos(angle) * y0 + Math.sin(clamp(angle, 0, Math.PI)) * 0.42, Math.sin(angle) * y0);
      const s = slosh(live, act, dt, 0.9);
      const coffee = live.pieces.cafe;
      const h = lerp(0.13, 0.505, level);
      coffee.visible = level > 0.02;
      coffee.position.y = live.home.cafe.y - 0.505 + h;
      coffee.scale.setScalar(cupRadius(h) / 0.45);
      coffee.rotation.set(-s.z, 0, s.x);
      return s.busy || flip.busy(act.open) || fill.busy(up);
    },
    scale: 1, yaw: -0.25, view: { y: 0.36, tall: 1.5, wide: 2.05 }, contact: [0.95, 0.9], steam: { at: [0, 0.56, 0], size: [0.7, 0.95] },
  },

  tableta: {
    textures: { relieve: { file: 'tableta-relieve.webp', data: true }, papel: { file: 'papel-relieve.webp', data: true }, oro: { file: 'tableta-oro.webp', data: true } },
    materials: {
      chocolate: ({ textures }) => physical({ color: STACK[0], ...bite, normalMap: textures.relieve }),
      'papel-dorado': ({ textures }) => physical({ color: GOLD, metalness: 1, roughness: 0.36, normalMap: textures.papel, normalScale: new Vector2(0.42, 0.42) }),
    },
    // Una columna con los cinco sabores: la misma pieza, cada una girada un poco más que la de abajo. La de arriba lleva la mazorca en pan de oro
    arrange(live, { textures }) {
      copies(live, 'pieza', 5, (i) => live.materials[`sabor${i}`] = i === 4 ? gilded({ color: STACK[4], ...bite, normalMap: textures.relieve }, textures.oro) : physical({ color: STACK[i], ...bite, normalMap: textures.relieve }));
      STACK.forEach((_, i) => { live.springs[`t${i}`] = new Spring(0, 70 - i * 9, 0.32); });
      live.springs.air = new Spring(0, 42, 0.36);
    },
    // Cada pieza arrastra a la siguiente: la columna se retuerce, se abre como un acordeón y se asienta
    pose(live, act, dt) {
      const { air } = live.springs;
      if (act.since === 0) air.v += 0.62;
      const gap = Math.max(0, air.step(0, dt));
      let below = 0;
      let busy = air.busy(0);
      for (let i = 0; i < 5; i++) {
        const s = live.springs[`t${i}`];
        const p = live.pieces[`pieza${i}`];
        const target = i ? below * 0.9 : 0;
        below = s.step(target, dt, act.push.x * -0.25 * i);
        busy ||= s.busy(target);
        p.position.y = live.home.pieza.y + i * (0.103 + gap);
        p.rotation.set(gap * 0.5 * (i % 2 ? 1 : -1), 0.3 - i * 0.235 + clamp(below, -1.4, 1.4), gap * 0.4 * (i % 3 - 1));
      }
      return busy;
    },
    scale: 1.42, yaw: 0.1, view: { y: 0.36, tall: 1.5, wide: 2.05 }, contact: [0.8, 0.8],
  },

  chocolatera: {
    textures: { golpes: { file: 'cobre-relieve.webp', data: true }, madera: { file: 'madera.webp' }, espuma: { file: 'espuma.webp' }, canela: { file: 'canela.webp' } },
    materials: {
      cobre: ({ textures }) => physical({ color: '#c98a63', metalness: 1, roughness: 0.27, normalMap: textures.golpes, normalScale: new Vector2(0.75, 0.75) }),
      estano: () => physical({ color: '#cdc6b9', metalness: 1, roughness: 0.4 }),
      oro: gold,
      madera: ({ textures }) => physical({ map: textures.madera, roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
      espuma: ({ textures }) => physical({ map: textures.espuma, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.25 }),
      canela: ({ textures }) => physical({ map: textures.canela, roughness: 0.85 }),
    },
    arrange(live) { sway(live, 130, 0.12); live.springs.whisk = new Spring(0, 60, 0.5); },
    // El molinillo gira entre las manos, a un lado y al otro, y el chocolate da vueltas con él
    pose(live, act, dt) {
      const t = act.since;
      const rub = smooth(0.25, 0.6, t) * (1 - smooth(2.4, 3.3, t)) * act.here;
      const { whisk } = live.springs;
      const target = Math.sin(t * 9.4) * 2.6 * rub;
      const turn = whisk.step(target, dt, act.push.x * 6);
      const stick = live.pieces.molinillo;
      LEAN.set(Math.sin(t * 6.1) * 0.075 * rub, 0, Math.cos(t * 6.1) * 0.075 * rub);
      stick.quaternion.setFromAxisAngle(SPIN, turn).premultiply(TILT.setFromEuler(LEAN));
      stick.position.copy(live.home.molinillo).addScaledVector(SPIN, Math.abs(Math.sin(t * 4.7)) * 0.09 * rub);
      const s = slosh(live, act, dt, 0.7);
      live.pieces.chocolate.rotation.set(-s.z, turn * 0.42, s.x);
      return s.busy || whisk.busy(target) || (t < 3.4 && act.here > 0.01);
    },
    scale: 0.68, yaw: -0.72, shift: [-0.13, 0], view: { y: 0.64, tall: 2.08, wide: 2.05 }, contact: [0.55, 0.55], steam: { at: [0, 0.98, 0], size: [0.6, 0.9] },
  },

  vaso: {
    textures: { cafe: { file: 'vaso-cafe.webp' } },
    materials: {
      loza: porcelain, oro: gold,
      vidrio: () => glassy(0.035, 0.5, 0.62, { color: '#4c5a52', roughness: 0.03 }),
      hielo: () => glassy(0.34, 0.85, 0.8, { color: '#f4f1ea', roughness: 0.08 }),
      'cafe-helado': ({ textures }) => liquid({ map: textures.cafe, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.2 }, 1.16),
    },
    // Cinco hielos con la misma forma: tres asoman y dos se pegan al vidrio
    arrange(live) {
      const at = [[0.125, 1.225, 0.08, 0.5], [-0.14, 1.2, 0.06, 1.3], [0.01, 1.24, -0.16, 0.2], [0.19, 0.99, 0.1, 0.48], [-0.09, 0.86, 0.205, -0.4]];
      copies(live, 'hielo', 5).forEach((slot, i) => {
        const [x, y, z, turn] = at[i];
        live.home[`hielo${i}`].set(x, y, z);
        slot.userData.turn = turn;
        live.springs[`h${i}`] = new Spring(0, 60 + i * 17, 0.11);
      });
      sway(live, 95, 0.09);
      live.springs.straw = new Spring(0, 38, 0.3);
      live.pieces.vaso.children[0].renderOrder = 3;
      for (const m of live.meshes) if (m.material === live.materials.vidrio || m.material === live.materials.hielo) m.castShadow = false;
    },
    pose(live, act, dt) {
      const s = slosh(live, act, dt, 1.1);
      live.materials['cafe-helado'].userData.tilt.value.set(s.x, s.z);
      let { busy } = s;
      for (let i = 0; i < 5; i++) {
        const spring = live.springs[`h${i}`];
        if (act.since === 0) spring.v += (i % 2 ? -1 : 1) * (i < 3 ? 0.55 : 0.12);
        const bob = spring.step(0, dt, act.push.x * (i % 2 ? 0.06 : -0.06));
        busy ||= spring.busy(0);
        const [p, home] = [live.pieces[`hielo${i}`], live.home[`hielo${i}`]];
        const free = i < 3 ? 1 : 0.25;
        p.position.set(home.x, home.y + bob * 0.8 * free + (home.x * s.x + home.z * s.z) * free, home.z);
        p.rotation.set((i < 3 ? 0.35 - i * 0.3 : 0.05) - (s.z + bob) * free, p.userData.turn + bob * 1.6 * free, (i < 3 ? 0.2 * (i - 1) : 0.04) + (s.x + bob) * free);
      }
      const { straw } = live.springs;
      if (act.since === 0) straw.v += 2.6;
      live.pieces.cana.rotation.y = clamp(straw.step(0, dt, act.push.x * 0.8), -1.2, 1.2);
      return busy || straw.busy(0);
    },
    scale: 0.74, yaw: 0.2, shift: [-0.06, 0], view: { y: 0.64, tall: 2.08, wide: 2.05 }, contact: [0.44, 0.44],
  },

  croissant: {
    textures: { tostado: { file: 'croissant.webp' }, hojas: { file: 'croissant-relieve.webp', data: true } },
    materials: {
      loza: porcelain, oro: gold,
      hojaldre: ({ textures }) => sugared({ map: textures.tostado, normalMap: textures.hojas, roughness: 0.52, clearcoat: 0.18, clearcoatRoughness: 0.4 }),
      almendra: () => physical({ color: '#e0c598', roughness: 0.6 }),
    },
    arrange(live) {
      live.springs.hop = new Spring(0, 210, 0.2);
      live.springs.flakes = new Spring(0, 150, 0.24);
      live.springs.turn = new Spring(0, 60, 0.4);
      live.springs.dust = new Spring(1, 0, 1);
      live.pieces.azucar = sugar(150);
      live.group.add(live.pieces.azucar);
    },
    // Cae en el plato, las almendras saltan y le llueve azúcar
    pose(live, act, dt) {
      const { hop, flakes, turn, dust } = live.springs;
      if (act.since === 0) { hop.v += 1.5; flakes.v += 2.1; turn.v += 1.2; }
      const [a, b, c] = [hop.step(0, dt), flakes.step(0, dt), turn.step(0, dt, act.push.x * -0.6)];
      for (const [name, up] of [['croissant', a], ['almendras', Math.max(a, b)]] as const) {
        const p = live.pieces[name];
        p.position.y = live.home[name].y + Math.max(0, up) * 0.9;
        p.rotation.set(-Math.max(0, a) * 0.5, c * 0.12, a * 0.35);
      }
      // Mientras no está delante se sacude el azúcar; delante, le va cayendo
      const sweet = act.here > 0.3 && act.since > 0.9;
      dust.x = clamp(dust.x + (sweet ? dt / 2.2 : -dt / 0.25));
      live.materials.hojaldre.userData.dust.value = dust.x;
      const snow = (live.pieces.azucar as Points).material as ShaderMaterial;
      snow.uniforms.uTime.value = act.since;
      snow.uniforms.uShow.value = act.here;
      live.pieces.azucar.visible = act.since < 4.4 && act.here > 0.05;
      return hop.busy(0) || flakes.busy(0) || turn.busy(0) || live.pieces.azucar.visible;
    },
    scale: 0.92, yaw: 0.15, view: { y: 0.3, tall: 1.5, wide: 2.05 }, contact: [0.95, 0.9],
  },

  huevo: {
    textures: { cascara: { file: 'huevo-cascara.webp' }, pan: { file: 'pan.webp' }, panRelieve: { file: 'pan-relieve.webp', data: true }, palta: { file: 'palta.webp' }, madera: { file: 'madera.webp' } },
    materials: {
      loza: porcelain, oro: gold,
      cascara: ({ textures }) => physical({ map: textures.cascara, roughness: 0.55 }),
      clara: () => physical({ color: '#f2ebdc', roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.2 }),
      yema: () => physical({ color: '#d9820f', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 }),
      miga: ({ textures }) => physical({ map: textures.pan, normalMap: textures.panRelieve, normalScale: new Vector2(0.9, 0.9), roughness: 0.9 }),
      corteza: () => physical({ color: '#6b3d21', roughness: 0.75 }),
      palta: ({ textures }) => physical({ map: textures.palta, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
      madera: ({ textures }) => physical({ map: textures.madera, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.35 }),
    },
    arrange(live) { live.springs.cap = new Spring(1, 22, 0.62); },
    // La tapa se levanta, da la vuelta en el aire y se queda sobre la tabla
    pose(live, act, dt) {
      const { cap } = live.springs;
      const target = act.here > 0.5 && (act.since > 0.4 || cap.x > 0.5) ? 1 : 0;
      if (act.since === 0 && cap.x > 0.5) cap.v -= 1.6;
      const k = cap.step(target, dt);
      const lid = live.pieces.tapa;
      const [from, q] = [live.home.tapa, clamp(k, 0, 1.08)];
      lid.position.set(lerp(from.x, 0.335, smooth(0.12, 1, q)), lerp(from.y, 0.247, q * q * q) + Math.sin(clamp(q) * Math.PI) * 0.24, lerp(from.z, 0.365, smooth(0.12, 1, q)));
      lid.rotation.set(0.25 * q, 0.4 * q, q * (Math.PI - 0.32));
      return cap.busy(target) || act.since < 0.5;
    },
    scale: 0.9, yaw: -0.2, view: { y: 0.36, tall: 1.5, wide: 2.05 }, contact: [1, 0.72],
  },

  mazorca: {
    textures: { piel: { file: 'mazorca.webp' }, rugosa: { file: 'mazorca-relieve.webp', data: true } },
    materials: {
      cascara: ({ textures }) => physical({ map: textures.piel, normalMap: textures.rugosa, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.35 }),
      pulpa: () => fibrous({ color: '#e0c79b', roughness: 0.62 }),
      mucilago: () => physical({ color: '#ece0cd', roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.16, sheen: 0.5, sheenColor: new Color('#f6dcc6'), sheenRoughness: 0.5 }),
      grano: () => physical({ color: '#5a3421', roughness: 0.62 }),
    },
    arrange(live) {
      const at = [[-0.42, 0.72, 0.3], [-0.1, 0.86, 1.4], [0.24, 0.7, -0.5], [0.52, 0.86, 0.6], [0.8, 0.62, 2.2], [-0.72, 0.9, -0.9], [1.02, 0.86, 1.1]];
      copies(live, 'grano', at.length).forEach((slot, i) => {
        const [x, z, turn] = at[i];
        live.home[`grano${i}`].set(x, 0.042, z);
        slot.userData.turn = turn;
        live.springs[`g${i}`] = new Spring(0, 30, 1);
      });
      live.springs.lid = new Spring(0, 18, 0.6);
      live.springs.pulp = new Spring(0, 80, 0.25);
    },
    // Se abre con `open` (en la mesa, al llegar delante); los granos secos caen de uno en uno y rebotan
    pose(live, act, dt) {
      const { lid, pulp } = live.springs;
      const target = smooth(0.08, 0.72, act.open) * smooth(0.35, 0.95, act.here);
      const k = lid.step(target, dt);
      live.pieces.arriba.rotation.x = -clamp(k, 0, 1.15) * 2;
      live.pieces.granos.position.y = live.home.granos.y + clamp(pulp.step(0, dt, lid.v * 1.4), -0.03, 0.06);
      let busy = lid.busy(target) || pulp.busy(0);
      for (let i = 0; i < 7; i++) {
        const s = live.springs[`g${i}`];
        const goal = act.open > 0.36 + i * 0.075 ? 1 : 0;
        s.x = clamp(s.x + (goal ? dt / 0.85 : -dt / 0.3));
        busy ||= s.x !== goal;
        const [p, home, t] = [live.pieces[`grano${i}`], live.home[`grano${i}`], s.x];
        p.visible = t > 0;
        // Caída y dos rebotes cada vez más cortos
        const y = t < 0.4 ? 1 - (t / 0.4) ** 2 : t < 0.74 ? 0.16 * (1 - ((t - 0.57) / 0.17) ** 2) : 0.035 * (1 - ((clamp(t, 0.74, 1) - 0.87) / 0.13) ** 2);
        p.position.set(home.x - (1 - t) * 0.12, home.y + Math.max(0, y) * 0.95, home.z);
        p.rotation.set((1 - t) * 5, p.userData.turn + (1 - t) * 2.5, (1 - t) * (i % 2 ? 4 : -4));
      }
      return busy;
    },
    scale: 0.86, yaw: -0.3, view: { y: 0.44, tall: 1.8, wide: 2.5 }, contact: [0.95, 0.5],
  },

  bombonera: {
    textures: { relieve: { file: 'tableta-relieve.webp', data: true }, mascara: { file: 'tableta-oro.webp', data: true } },
    materials: {
      carton: ({ ink }) => physical({ color: ink, roughness: 0.72 }),
      // La mazorca dorada, estampada por fuera y por dentro de la tapa
      tapa: ({ ink, textures }) => gilded({ color: ink, roughness: 0.72, normalMap: textures.relieve, normalScale: new Vector2(0.45, 0.45) }, textures.mascara),
      oro: gold,
      raso: () => physical({ color: '#b08d50', roughness: 0.42, metalness: 0.35, sheen: 0.6, sheenColor: new Color('#f3dca8'), sheenRoughness: 0.4 }),
      'choco-negro': () => physical({ color: '#2a150c', roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
      'choco-leche': () => physical({ color: '#5f3520', roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
      trufa: () => physical({ color: '#4d2d1e', roughness: 0.95 }),
      'choco-blanco': () => physical({ color: '#e3d2ac', roughness: 0.45 }),
      capsula: () => physical({ color: '#241710', roughness: 0.9 }),
    },
    arrange(live) { live.springs.lid = new Spring(0, 12, 0.46); live.springs.lift = new Spring(0, 70, 0.3); },
    // La tapa se levanta con su lazo y los bombones dan un saltito
    pose(live, act, dt) {
      const { lid, lift } = live.springs;
      const k = lid.step(act.open, dt);
      live.pieces.tapa.rotation.x = -clamp(k, 0, 1.12) * 1.9;
      live.pieces.tapa.position.y = live.home.tapa.y + smooth(0, 0.16, k) * 0.03;
      live.pieces.bombones.position.y = live.home.bombones.y + clamp(lift.step(0, dt, lid.v * 1.6), 0, 0.09);
      return lid.busy(act.open) || lift.busy(0);
    },
    scale: 0.88, yaw: -0.4, view: { y: 0.47, tall: 1.7, wide: 2.2 }, contact: [0.8, 0.8],
  },
};

/** Azúcar que cae despacio sobre el plato */
function sugar(count: number) {
  const g = new BufferGeometry();
  const at = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const [a, r] = [i * 2.39996, Math.sqrt((i + 0.5) / count) * 0.72];
    at.set([Math.cos(a) * r, 0, Math.sin(a) * r - 0.02], i * 3);
    seed[i] = (i * 0.61803) % 1;
  }
  g.setAttribute('position', new BufferAttribute(at, 3));
  g.setAttribute('seed', new BufferAttribute(seed, 1));
  const p = new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: { value: 9 }, uShow: { value: 1 }, uSize: { value: 1 } },
    vertexShader: `
      attribute float seed; uniform float uTime, uSize; varying float vOn;
      void main() {
        float t = (uTime - 0.5 - seed * 1.7) / 1.7;
        vec3 p = position; p.y = mix(1.15, 0.16, clamp(t, 0.0, 1.0)); p.x += sin(t * 5.0 + seed * 40.0) * 0.03;
        vOn = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.8, 1.0, t));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv; gl_PointSize = uSize * (0.6 + seed) / -mv.z;
      }`,
    fragmentShader: 'varying float vOn; uniform float uShow; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.985, 0.95), vOn * uShow * (1.0 - smoothstep(0.25, 0.5, d))); }',
  }));
  p.renderOrder = 4;
  p.frustumCulled = false;
  return p;
}
