// El estudio donde se ven los objetos del estilo elegante: la misma luz para todos.
//   - Un ventanal a la izquierda, del suelo al techo, que se refleja con sus travesaños en la loza, el oro y el chocolate.
//   - Una sombra real sobre el papel de la página y otra corta justo donde el objeto se apoya.
//   - Los rincones van más oscuros: esa sombra propia la calcula Blender y viaja en cada punto (atributo «ao»).
//   - Cada objeto puede desvanecerse entero (uShow) para entrar y salir de la mesa sin cortes.
import {
  BackSide, BoxGeometry, Color, DirectionalLight, DoubleSide, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PlaneGeometry, PMREMGenerator, RingGeometry, Scene,
  ShaderMaterial, ShadowMaterial, SRGBColorSpace, Texture, TextureLoader, Vector2, type MeshPhysicalMaterialParameters,
} from 'three';
import type { Lamp } from './lampara';

export const FOLDER = '/media/elegante/objetos/';

/** Lo que reflejan los objetos: un cuarto tranquilo con su ventana. */
function room(paper: Color) {
  const s = new Scene();
  const flat = (r: number, g: number, b: number) => new MeshBasicMaterial({ color: new Color(r, g, b), side: DoubleSide });
  const wall = (c: Color, k: number) => new MeshBasicMaterial({ color: c.clone().multiplyScalar(k), side: BackSide });
  const warm = new Color(0.74, 0.73, 0.7);
  // Costados, techo, suelo (el papel de la página, que rebota la luz), fondo y frente
  s.add(new Mesh(new BoxGeometry(24, 16, 24), [wall(warm, 0.55), wall(warm, 0.75), wall(warm, 0.95), wall(paper, 0.6), wall(warm, 0.5), wall(warm, 0.42)]));
  const panel = (w: number, h: number, light: MeshBasicMaterial, at: [number, number, number]) => { const m = new Mesh(new PlaneGeometry(w, h), light); m.position.set(...at); m.lookAt(0, 0, 0); s.add(m); return m; };
  const panes = (frame: Mesh, w: number, h: number, rows: number, light: (row: number) => number) => {
    for (let i = 0; i < rows * 2; i++) {
      const [x, y] = [i % 2 ? 1 : -1, Math.floor(i / 2) - (rows - 1) / 2];
      const k = light(Math.floor(i / 2));
      const p = new Mesh(new PlaneGeometry(w, h), flat(k, k * 0.965, k * 0.9));
      p.position.set((x * (w + 0.3)) / 2, y * (h + 0.3), 0.05);
      frame.add(p);
    }
  };
  // El ventanal (abajo entra menos luz: el jardín) y la mancha de sol que deja en el suelo: es la que
  // dibuja el brillo alargado en las paredes de la taza
  panes(panel(6.6, 15.4, flat(0.5, 0.48, 0.44), [-9.5, 0.4, 5.4]), 2.9, 2.7, 5, (row) => (row < 2 ? 8 : 15));
  panes(panel(0.1, 0.1, flat(0.5, 0.48, 0.44), [-6.6, -7.7, 4.4]), 2.5, 2.3, 3, () => 8);
  panel(5, 7, flat(1.5, 1.6, 1.75), [10, 2.5, 5]); // la pared de enfrente devuelve un poco
  panel(11, 1.6, flat(5.5, 5.4, 5.2), [1, 7, -8]); // luz rasante por detrás: separa el objeto del fondo
  return s;
}

/** `dark`: el papel es oscuro (la franja verde de la historia) y no el claro de la página. */
export function makeStudio(lamp: Lamp, { paper, dark, small }: { paper: Color; dark: boolean; small: boolean }) {
  const scene = new Scene();
  scene.environment = lamp.keep(paper.getHexString(), () => {
    const pmrem = new PMREMGenerator(lamp.renderer);
    const box = room(paper);
    const env = pmrem.fromScene(box, 0, 0.1, 60);
    pmrem.dispose();
    box.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); for (const x of [m.material].flat()) x.dispose(); } });
    return env;
  }).texture;
  scene.environmentIntensity = dark ? 0.8 : 0.9;

  const sun = new DirectionalLight('#fff4e4', dark ? 2.3 : 1.9);
  sun.position.set(-4.6, 6.4, 4.4);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 768 : 1024);
  sun.shadow.radius = small ? 6 : 8;
  sun.shadow.blurSamples = small ? 10 : 14;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.01;
  Object.assign(sun.shadow.camera, { left: -2.3, right: 2.3, top: 2.3, bottom: -2.3, near: 1, far: 16 });
  scene.add(sun, sun.target);

  // La sombra se pierde al alejarse del centro: los objetos que se van no arrastran un borde cortado
  const shade = new ShadowMaterial({ color: dark ? '#020403' : '#22281f', opacity: dark ? 0.5 : 0.3 });
  shade.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt;')
      .replace('opacity * ( 1.0 - getShadowMask() )', 'opacity * ( 1.0 - getShadowMask() ) * ( 1.0 - smoothstep( 1.25, 2.15, length( vAt - vec2( 0.25, -0.2 ) ) ) )');
  };
  const ground = new Mesh(new PlaneGeometry(12, 12), shade);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  return { scene, sun, dispose: () => { sun.shadow.map?.dispose(); ground.geometry.dispose(); shade.dispose(); } };
}

/** Sombra corta y densa donde el objeto toca el papel. */
export function contact(rx: number, rz: number, dark: boolean, show: { value: number }) {
  const m = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uInk: { value: new Color(dark ? '#010302' : '#23291f') }, uForce: { value: dark ? 0.55 : 0.42 }, uShow: show },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vAt; uniform vec3 uInk; uniform float uForce; uniform float uShow;
      void main() {
        gl_FragColor = vec4(uInk, uForce * uShow * pow(1.0 - smoothstep(0.0, 1.0, length(vAt)), 1.6));
        #include <colorspace_fragment>
      }`,
  }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  m.scale.set(rx, rz, 1);
  m.renderOrder = 1;
  return m;
}

/** El hilo dorado de la marca, tendido en redondo sobre la mesa: por él viajan los objetos. */
export function thread(radius: number) {
  const m = new Mesh(new RingGeometry(radius - 0.0045, radius + 0.0045, 220), new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uInk: { value: new Color('#c9a35c') }, uDrawn: { value: 0 } },
    vertexShader: 'varying vec3 vAt; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      varying vec3 vAt; uniform vec3 uInk; uniform float uDrawn;
      void main() {
        float reach = length(vAt.xz); // se va tendiendo desde el objeto hacia los lados
        gl_FragColor = vec4(uInk, 0.95 * (1.0 - smoothstep(0.9, 3.1, reach)) * (1.0 - smoothstep(uDrawn * 3.6 - 0.4, uDrawn * 3.6, reach)));
        #include <colorspace_fragment>
      }`,
  }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, 0.0015, -radius);
  return m as Mesh<RingGeometry, ShaderMaterial>;
}

// ---------- Materiales ----------
export type Shader = Parameters<MeshPhysicalMaterial['onBeforeCompile']>[0];
/** Usa la sombra propia que trae cada punto, en la luz de ambiente y en los reflejos, y deja desvanecer el objeto.
 *  `more` añade algo propio a un material; `key` lo distingue: three.js reutiliza el programa si la clave coincide. */
export function shaded<T extends MeshPhysicalMaterial>(m: T, key = '', more?: (shader: Shader) => void): T {
  m.customProgramCacheKey = () => `objeto-${key}`;
  m.onBeforeCompile = (s) => {
    s.uniforms.uShow = m.userData.show ??= { value: 1 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying float vAo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo = ao;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo; uniform float uShow;').replace('#include <aomap_fragment>', `
      reflectedLight.indirectDiffuse *= vAo;
      #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect *= vAo;
      #endif
      #ifdef USE_SHEEN
        sheenSpecularIndirect *= vAo;
      #endif
      reflectedLight.indirectSpecular *= computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), vAo, material.roughness);`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor *= uShow;');
    more?.(s);
  };
  return m;
}
export const physical = (p: MeshPhysicalMaterialParameters) => shaded(new MeshPhysicalMaterial(p));

/** Vidrio y hielo. El lienzo es transparente y deja ver la página, así que no se puede refractar lo de atrás: se dibuja lo
 *  que de verdad delata al vidrio, el brillo del ventanal y el borde más denso que el centro. `clear` y `edge`: cuánto tapa. */
export const glassy = (clear: number, edge: number, shine: number, p: MeshPhysicalMaterialParameters) => shaded(
  new MeshPhysicalMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, ...p }), `vidrio-${clear}-${edge}-${shine}`, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.4);
      float cover = mix(${clear.toFixed(3)}, ${edge.toFixed(3)}, rim);
      gl_FragColor = vec4(totalDiffuse * cover + totalSpecular * ${shine.toFixed(3)}, cover);`).replace('#include <premultiplied_alpha_fragment>', '');
  });

/** Pan de oro sobre el relieve: donde la máscara es blanca, el material pasa a ser metal */
export const gilded = (p: MeshPhysicalMaterialParameters, mask: Texture) => shaded(new MeshPhysicalMaterial(p), 'oro', (s) => {
  s.uniforms.uMask = { value: mask };
  s.fragmentShader = s.fragmentShader.replace('varying float vAo;', 'varying float vAo; uniform sampler2D uMask;')
    .replace('#include <color_fragment>', `#include <color_fragment>
      float gilt = texture2D(uMask, vNormalMapUv).r;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.768, 0.554, 0.279), gilt);`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.26, gilt);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(metalness, 1.0, gilt);');
});

/** Un líquido en un vaso alto: su superficie se inclina (uTilt) y las paredes la siguen. `top`: altura de la superficie. */
export const liquid = (p: MeshPhysicalMaterialParameters, top: number) => {
  const m = new MeshPhysicalMaterial(p);
  const tilt = { value: new Vector2() };
  m.userData.tilt = tilt;
  return shaded(m, `liquido-${top}`, (s) => {
    s.uniforms.uTilt = tilt;
    s.vertexShader = s.vertexShader.replace('varying float vAo;', 'varying float vAo; uniform vec2 uTilt;')
      .replace('vAo = ao;', `vAo = ao; transformed.y += dot(position.xz, uTilt) * smoothstep(${(top - 0.3).toFixed(3)}, ${top.toFixed(3)}, position.y);`);
  });
};

const NOISE = `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;
/** Añade algo al color que depende del punto del objeto (vSpot) y no de una imagen */
const painted = (p: MeshPhysicalMaterialParameters, key: string, code: string, uniforms: Record<string, { value: number }> = {}) => shaded(new MeshPhysicalMaterial(p), key, (s) => {
  Object.assign(s.uniforms, uniforms);
  s.vertexShader = s.vertexShader.replace('varying float vAo;', 'varying float vAo; varying vec3 vSpot, vUp;').replace('vAo = ao;', 'vAo = ao; vSpot = position; vUp = normal;');
  s.fragmentShader = s.fragmentShader.replace('varying float vAo;', `varying float vAo; varying vec3 vSpot, vUp;\n${Object.keys(uniforms).map((u) => `uniform float ${u};`).join('')}\n${NOISE}`)
    .replace('#include <color_fragment>', `#include <color_fragment>\n${code}`);
});
/** Azúcar glas: se queda en lo que mira hacia arriba (userData.dust, de 0 a 1) */
export function sugared(p: MeshPhysicalMaterialParameters) {
  const dust = { value: 1 };
  const m = painted(p, 'azucar', `
    float grain = noise(vSpot * 26.0) * 0.6 + noise(vSpot * 90.0) * 0.55;
    float sugar = smoothstep(0.35, 0.95, normalize(vUp).y) * smoothstep(1.02 - uDust * 0.78, 1.12 - uDust * 0.52, grain) * uDust;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.83, 0.77), sugar * 0.82);`, { uDust: dust });
  m.userData.dust = dust;
  return m;
}
/** La pulpa de la mazorca: vetas a lo largo y huellas donde iban los granos */
export const fibrous = (p: MeshPhysicalMaterialParameters) => painted(p, 'pulpa', `
    float vein = noise(vec3(vSpot.x * 3.0, vSpot.y * 34.0, vSpot.z * 34.0));
    float print = noise(vec3(vSpot.x * 5.0, vSpot.y * 4.0, vSpot.z * 6.0));
    diffuseColor.rgb *= (0.88 + 0.15 * vein) * mix(vec3(0.95, 0.9, 0.83), vec3(1.02), smoothstep(0.1, 0.9, print));`);

/** Safari prepara bien estas imágenes desde la versión 17 (el Chrome del iPhone es Safari por dentro y no dice cuál): en las demás, la forma de siempre */
const apple = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
const ahead = 'createImageBitmap' in window && !(apple && Number(/Version\/(\d+)/.exec(navigator.userAgent)?.[1] ?? 0) < 17);
async function decode(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return new Texture(await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
}
/** Imagen de la carpeta de objetos. Los mapas de relieve y de acabado no son colores: `data`.
 *  Si se puede, se descodifica fuera del hilo de la página, para no frenar a quien está bajando. */
export async function loadTexture(name: string, { data = false } = {}) {
  const t = await (ahead ? decode(FOLDER + name) : new TextureLoader().loadAsync(FOLDER + name));
  if (!data) t.colorSpace = SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
