// Oso grabado en oro del acceso (EngravedBear.tsx). No es un video ni una imagen: son unos miles de trazos pegados a la piel de
// una figura en 3D, y en cada cuadro se calcula cuánta luz recibe cada uno, como el hilo dorado de la funda cuando se mueve.
// Los trazos y la figura salen de scripts/oso-grabado.py (public/media/elegante/oso.bin). WebGL 2 directo, sin three.js.
import type { BearState } from '../../lib/bearMachine';

type Mat = Float32Array;
type V3 = [number, number, number];

// ---------- Matrices (por columnas) ----------
const at = ([x, y, z]: V3): Mat => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const turn = (axis: 'x' | 'y' | 'z', a: number): Mat => {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array(axis === 'x' ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : axis === 'y' ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
};
const mul = (...m: Mat[]): Mat => m.reduce((a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
});
/** Gira alrededor de un punto. */
const about = (p: V3, ...m: Mat[]) => mul(at(p), ...m, at([-p[0], -p[1], -p[2]]));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- Dibujo ----------
const CAMERA = `
uniform mat4 uBone[5]; uniform vec4 uView; uniform float uTilt;
const float D = 9.0;
mat4 bone(float h, float weight) { float w = weight / 255.0; int i = int(h + 0.5); if (i == 9) i = 1; // 9 = hocico, va con la cabeza
  int up = i == 1 ? 0 : i == 4 ? 4 : 1; return uBone[i] * w + uBone[up] * (1.0 - w); }
vec4 project(vec3 p) { float w = (D - p.z) / D; return vec4(p.x * uView.x + uView.z * w, p.y * uView.y + uView.w * w, -p.z * 0.25 * w, w); }
`;
const STROKE = `#version 300 es
precision highp float;
in vec2 aAt; in vec3 aP; in vec3 aN; in vec3 aT; in vec2 aLook; in vec2 aBone;
uniform vec3 uLight; uniform float uGlow, uPen, uSweep; uniform vec2 uSize;
out vec4 vColour;
${CAMERA}
void main() {
  mat4 M = bone(aBone.x, aBone.y); mat3 R = mat3(M);
  vec3 p = (M * vec4(aP * 3.2767, 1.0)).xyz, n = normalize(R * aN), t = normalize(R * aT);
  float len = aLook.x * 0.425, s = aAt.x, tone = aLook.y * 1.5;
  // Pegado a la piel en la raíz y un poco levantado en la punta, como el pelo
  vec3 q = p + t * s * len + n * (0.010 + 0.10 * len * (s + 0.5) * (s + 0.5) - 0.5 * s * s * len * len);
  vec3 dq = t * len + n * (0.20 * len * (s + 0.5) - s * len * len);
  vec4 a = project(q), b = project(q + dq * 0.02);
  vec2 dir = normalize((b.xy / b.w - a.xy / a.w) * uSize + vec2(1e-5));
  float lit = max(dot(n, uLight), 0.0), rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.4);
  vec3 h = normalize(uLight + vec3(0.0, 0.0, 1.0)); float th = dot(t, h);
  float shine = pow(max(1.0 - th * th, 0.0), 34.0) * smoothstep(0.15, 0.7, lit); // brillo de hilo metálico
  float sweep = exp(-pow((q.x * 0.8 + q.y * 0.35 - uSweep) * 2.2, 2.0));
  float k = (0.10 + 0.92 * pow(lit, 1.2) + 0.26 * rim + 0.34 * shine + 0.9 * sweep) * tone * uGlow;
  k *= 1.0 - 0.62 * step(8.5, aBone.x) * smoothstep(0.42, 0.04, n.z); // el hocico, de canto, se apaga
  float fade = smoothstep(-2.4, -1.15, p.y) * smoothstep(-0.99, -0.62, a.y / a.w) * smoothstep(-0.22, 0.06, n.z); // el pecho se pierde en el papel
  float swell = pow(max(1.0 - 4.0 * s * s, 0.0), 0.55); // el buril entra y sale: fino en las puntas
  float wide = uPen * (0.24 + 0.66 * min(k, 1.35)) * swell;
  a.xy += vec2(-dir.y, dir.x) * aAt.y * max(wide, 0.5) / uSize * 2.0 * a.w;
  vec3 gold = mix(vec3(0.50, 0.37, 0.15), vec3(0.835, 0.675, 0.385), smoothstep(0.05, 0.62, k));
  gold = mix(gold, vec3(1.0, 0.925, 0.735), smoothstep(0.75, 1.45, k));
  float alpha = clamp(0.10 + k * 1.15, 0.0, 1.0) * fade * min(wide * 2.0, 1.0);
  vColour = vec4(gold * alpha, alpha);
  gl_Position = a;
}`;
const FLAT = `#version 300 es
precision mediump float; in vec4 vColour; out vec4 o; void main() { o = vColour; }`;
/** La figura no se ve: tapa los trazos de detrás y deja una sombra suave sobre el papel. */
const BODY = `#version 300 es
precision highp float; in vec3 aP; in vec3 aN; in vec2 aBone; uniform vec3 uLight; out float vShade;
${CAMERA}
void main() {
  mat4 M = bone(aBone.x, aBone.y); vec3 p = (M * vec4(aP * 3.2767, 1.0)).xyz;
  gl_Position = project(p);
  vShade = mix(0.36, 0.08, max(dot(normalize(mat3(M) * aN), uLight), 0.0)) * smoothstep(-2.4, -1.15, p.y) * smoothstep(-0.99, -0.62, gl_Position.y / gl_Position.w);
}`;
const SHADE = `#version 300 es
precision mediump float; in float vShade; out vec4 o; void main() { o = vec4(0.0, 0.0, 0.0, vShade); }`;
const EYE = `#version 300 es
precision highp float; in vec2 aAt; uniform vec3 uPlace; uniform float uMirror; out vec2 vE;
${CAMERA}
void main() { vE = aAt * 1.5; vec3 p = uPlace + vec3(aAt.x * 0.132 * uMirror, aAt.y * 0.132, 0.0); p.z -= abs(aAt.x) * 0.03; gl_Position = project((uBone[1] * vec4(p, 1.0)).xyz); gl_Position.z -= 0.03 * gl_Position.w; }`;
const IRIS = `#version 300 es
precision highp float; in vec2 vE; uniform vec2 uGaze; uniform vec3 uLid; uniform float uGlow, uMirror; uniform vec3 uPaper; out vec4 o;
void main() {
  vec2 e = vE; float w = fwidth(e.x) * 1.2, arc = max(1.0 - e.x * e.x, 0.0);
  float low = -0.62 * arc + 0.10 * e.x, high = 0.74 * pow(arc, 0.8) + 0.10 * e.x;       // el lagrimal, más bajo
  float lid = mix(low, high, uLid.x) + uLid.y * 0.95 * arc;                              // al celebrar, el ojo se cierra en arco
  float bottom = low + uLid.y * 0.80 * arc;
  float open = smoothstep(-w, w, lid - e.y) * smoothstep(-w, w, e.y - bottom) * step(abs(e.x), 1.0);
  vec2 g = e - vec2(uGaze.x * 0.26 * uMirror, uGaze.y * 0.20 + 0.04); float r = length(g);
  vec3 c = mix(uPaper * 0.22, vec3(0.62, 0.42, 0.16), smoothstep(0.66, 0.40, r) * smoothstep(0.45, -0.60, g.y) * 0.95);
  c = mix(c, uPaper * 0.12, smoothstep(0.36 + w, 0.36 - w, r));
  c = mix(c, vec3(1.0, 0.95, 0.82), smoothstep(0.15 + w, 0.15 - w, length(g - vec2(-0.20 * uMirror, 0.24))));
  c = mix(c, vec3(0.95, 0.80, 0.52), 0.8 * smoothstep(0.065 + w, 0.065 - w, length(g - vec2(0.20 * uMirror, -0.22))));
  float side = smoothstep(1.06, 0.90, abs(e.x));
  float line = max(smoothstep(0.085 + w, 0.085 - w, abs(e.y - lid)) * side, 0.55 * smoothstep(0.045 + w, 0.045 - w, abs(e.y - bottom)) * side);
  vec3 gold = vec3(0.93, 0.77, 0.47) * uGlow; float a = max(open, line);
  o = vec4(mix(c * mix(0.75, 1.0, uGlow), gold, line) * a, a);
}`;
/** Al entrar: láminas de oro que suben y caen girando. */
const LEAF = `#version 300 es
precision highp float; in vec2 aAt; uniform float uTime; uniform vec2 uSize; uniform float uPen; out vec4 vColour;
${CAMERA}
float rnd(float n) { return fract(sin(n * 91.345) * 47453.5453); }
void main() {
  float i = float(gl_InstanceID), a = mix(0.35, 2.79, rnd(i)), v = mix(1.6, 4.2, rnd(i + 0.3)), t = max(uTime - rnd(i + 0.7) * 0.22, 0.0);
  vec3 p = vec3(cos(a) * 0.4, 0.5, 0.2) + vec3(cos(a) * v * 0.75, sin(a) * v, mix(-0.5, 1.6, rnd(i + 0.5))) * (1.0 - exp(-2.2 * t)) / 2.2 * 1.6; p.y -= 0.85 * t * t; p.x += sin(t * 3.0 + i) * 0.10;
  float turn = t * mix(4.0, 11.0, rnd(i + 0.9)) + i, flip = cos(turn * 1.3), s = mix(0.004, 0.017, pow(rnd(i + 0.1), 2.2)); mat2 R = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
  vec4 c = project(p); c.xy += (R * vec2(aAt.x + 0.5 * aAt.y, aAt.y * flip * mix(0.5, 1.2, rnd(i + 0.6)))) * s * uView.xy; gl_Position = c;
  float alpha = smoothstep(0.0, 0.08, t) * smoothstep(2.1, 1.2, t); vec3 gold = mix(vec3(0.62, 0.45, 0.19), vec3(1.0, 0.92, 0.70), abs(flip)); vColour = vec4(gold * alpha, alpha);
}`;

const EYES: V3 = [0.335, 0.135, 0.786];
const EARS: V3 = [0.58, 0.55, -0.22];
const NECK: V3 = [0, -0.50, -0.50];
const LEAVES = 150;

/** Lo que cambia de un gesto a otro. Cada valor va hacia su destino como un muelle, así ningún gesto salta. */
const REST = { yaw: 0, pitch: 0, roll: 0, ears: 0, paws: 0, lid: 1, happy: 0, glow: 1, gx: 0, gy: 0, lx: 0, ly: 0 };
type Pose = typeof REST;
const PACE: Partial<Record<keyof Pose, number>> = { paws: 8.5, lid: 11, gx: 15, gy: 15, glow: 4.5, lx: 5, ly: 5 };

export interface Engraving {
  /** `look`: hacia dónde mira, en radianes (derecha y abajo); null = al frente */
  set(state: BearState, look: [number, number] | null): void;
  /** Luz que sigue al puntero, de -1 a 1 */
  light(x: number, y: number): void;
  dispose(): void;
}

export async function engraveBear(canvas: HTMLCanvasElement, { url, paper, still, onReady }: { url: string; paper: V3; still: boolean; onReady: () => void }): Promise<Engraving> {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) throw new Error('sin WebGL 2');
  const response = await fetch(url);
  if (!response.ok) throw new Error(`oso: ${response.status}`);
  const data = await response.arrayBuffer();
  const [bust, paw, points, bustFaces, pawFaces] = new Uint32Array(data, 0, 5);
  const strokes = 20, corners = strokes + (bust + paw) * 16, faces = corners + points * 8;

  const program = (vertex: string, fragment: string) => {
    const p = gl.createProgram()!;
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s);
    }
    ['aAt', 'aP', 'aN', 'aT', 'aLook', 'aBone'].forEach((name, i) => gl.bindAttribLocation(p, i, name));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'WebGL');
    const uniforms = new Map<string, WebGLUniformLocation | null>();
    return { use: () => gl.useProgram(p), u: (name: string) => { if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(p, name)); return uniforms.get(name)!; } };
  };
  const pen = program(STROKE, FLAT), body = program(BODY, SHADE), eye = program(EYE, IRIS), leaf = program(LEAF, FLAT);

  const buffer = (target: number, content: ArrayBufferView) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, content, gl.STATIC_DRAW); return b; };
  // Un trazo es una tira de seis tramos
  const strip = buffer(gl.ARRAY_BUFFER, new Float32Array(Array.from({ length: 14 }, (_, i) => [(i >> 1) / 6 - 0.5, i % 2 ? 1 : -1]).flat()));
  const square = buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  const strokeData = buffer(gl.ARRAY_BUFFER, new Uint8Array(data, strokes, (bust + paw) * 16));
  const cornerData = buffer(gl.ARRAY_BUFFER, new Uint8Array(data, corners, points * 8));
  const array = (fill: () => void) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); fill(); gl.bindVertexArray(null); return a; };
  const field = (i: number, size: number, type: number, normalized: boolean, stride: number, offset: number, each = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, normalized, stride, offset); gl.vertexAttribDivisor(i, each); };
  const strokesFrom = (first: number) => array(() => {
    gl.bindBuffer(gl.ARRAY_BUFFER, strip); field(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, strokeData); const o = first * 16;
    field(1, 3, gl.SHORT, true, 16, o, 1); field(2, 3, gl.BYTE, true, 16, o + 6, 1); field(3, 3, gl.BYTE, true, 16, o + 9, 1); field(4, 2, gl.UNSIGNED_BYTE, true, 16, o + 12, 1); field(5, 2, gl.UNSIGNED_BYTE, false, 16, o + 14, 1);
  });
  const bustStrokes = strokesFrom(0), pawStrokes = strokesFrom(bust);
  // Cada vértice de la figura mira a la media de sus caras: así la sombra sale suave
  const spots = new Int16Array(data, corners, points * 4), order = new Uint16Array(data, faces, bustFaces + pawFaces), normals = new Float32Array(points * 3);
  for (let i = 0; i < order.length; i += 3) {
    const [a, b, c] = [order[i], order[i + 1], order[i + 2]], u = [0, 1, 2].map((k) => spots[b * 4 + k] - spots[a * 4 + k]), v = [0, 1, 2].map((k) => spots[c * 4 + k] - spots[a * 4 + k]);
    for (const p of [a, b, c]) for (let k = 0; k < 3; k++) normals[p * 3 + k] += u[(k + 1) % 3] * v[(k + 2) % 3] - u[(k + 2) % 3] * v[(k + 1) % 3];
  }
  const normalData = buffer(gl.ARRAY_BUFFER, normals);
  const skin = array(() => {
    gl.bindBuffer(gl.ARRAY_BUFFER, cornerData); field(1, 3, gl.SHORT, true, 8, 0); field(5, 2, gl.UNSIGNED_BYTE, false, 8, 6);
    gl.bindBuffer(gl.ARRAY_BUFFER, normalData); field(2, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
  });
  const plane = array(() => { gl.bindBuffer(gl.ARRAY_BUFFER, square); field(0, 2, gl.FLOAT, false, 0, 0); });

  // ---------- Estado ----------
  const born = performance.now() / 1000;
  let state: BearState = 'mirar', since = -10, dead = false, frame = 0, last = 0, seen = true, blink = born + 3.4, ready = false, skip = false;
  const goal: Pose = { ...REST }, now: Pose = { ...REST }, speed: Pose = Object.fromEntries(Object.keys(REST).map((k) => [k, 0])) as Pose;
  if (!still) Object.assign(now, { yaw: -0.75, pitch: 0.16, glow: 0, lid: 0.2 }); // entra de lado, a oscuras, y se vuelve hacia quien llega

  const aim = (look: [number, number] | null) => {
    const [x, y] = look ?? [0.10, 0.02];
    Object.assign(goal, REST, { yaw: clamp(x, -0.62, 0.62), pitch: clamp(y, -0.24, 0.34), gx: look ? clamp(x * 1.6, -1, 1) : 0, gy: look ? clamp(-y * 2.4, -1, 1) : 0, roll: look ? x * -0.06 : 0 });
    if (state === 'taparse') Object.assign(goal, { yaw: goal.yaw * 0.35, pitch: 0.13, paws: 1, lid: 0.15, gx: 0, gy: 0, roll: 0.03 });
    if (state === 'triste') Object.assign(goal, { yaw: goal.yaw * 0.4, pitch: 0.40, roll: 0.09, ears: 1, lid: 0.52, glow: 0.62, gx: 0, gy: -1 });
    if (state === 'celebrar') Object.assign(goal, { yaw: 0, pitch: -0.17, lid: 0, happy: 1, glow: 1.12, ears: -0.35, gx: 0, gy: 0, roll: 0 });
  };
  aim(null);

  function draw(t: number) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const breath = still ? 0 : Math.sin(t * 1.35), party = t - since;
    // Encuadre: la cabeza y el pecho, con aire encima de las orejas; en la franja del celular, más cerca
    const unit = Math.min(w / 3.5, h / (h / ratio < 340 ? 3.05 : 3.75));
    const view = [2 * unit / w, 2 * unit / h, 0, 1 - 2 * unit * 1.52 / h];

    const nod = state === 'celebrar' && !still ? Math.sin(Math.min(party, 1.3) / 1.3 * Math.PI * 4) * 0.075 * (1 - smooth(0.9, 1.3, party)) : 0;
    const trunk = at([0, breath * 0.012, 0]);
    const head = mul(trunk, at([0, breath * 0.008, 0]), about(NECK, turn('y', now.yaw), turn('x', now.pitch + nod + breath * 0.008), turn('z', now.roll)));
    const ear = (side: 1 | -1) => mul(head, about([EARS[0] * side, EARS[1], EARS[2]], turn('z', -0.62 * now.ears * side), turn('x', -0.35 * Math.max(now.ears, 0))));
    // Las zarpas suben por delante del pecho, en arco, y se apoyan sobre los ojos
    const u = smooth(0, 1, now.paws), v = 1 - u;
    const hand = (side: 1 | -1) => mul(head, at([side * (v * v * 0.95 + 2 * v * u * 1.10 + u * u * 0.46), v * v * -3.2 + 2 * v * u * -1.35 + u * u * 0.05, v * v * 0.8 + 2 * v * u * 1.55 + u * u * 1.00]), turn('z', side * (0.62 * v + 0.30 * u)), turn('y', side * 0.30), turn('x', -0.30 * u), new Float32Array([side, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    const bones = (paw_?: Mat) => { const all = new Float32Array(80); [trunk, head, ear(-1), ear(1), paw_ ?? trunk].forEach((m, i) => all.set(m, i * 16)); return all; };
    const poses = now.paws > 0.01 ? [bones(hand(-1)), bones(hand(1))] : [bones()];
    const light: V3 = [-0.42 + now.lx * 0.45, 0.66 + now.ly * 0.25, 0.62], size = Math.hypot(...light);
    const lamp = light.map((c) => c / size) as V3;

    gl!.viewport(0, 0, w, h); gl!.clearColor(0, 0, 0, 0); gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    gl!.enable(gl!.DEPTH_TEST); gl!.enable(gl!.BLEND); gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    const common = (p: typeof pen, pose: Float32Array) => { p.use(); gl!.uniformMatrix4fv(p.u('uBone'), false, pose); gl!.uniform4fv(p.u('uView'), view); gl!.uniform3fv(p.u('uLight'), lamp); gl!.uniform1f(p.u('uGlow'), now.glow); gl!.uniform2f(p.u('uSize'), w, h); };

    // 1. La figura: primero solo la profundidad y después la sombra, para que cada punto se oscurezca una vez
    gl!.bindVertexArray(skin); gl!.depthMask(true); gl!.depthFunc(gl!.LEQUAL);
    for (const shade of [false, true]) {
      gl!.colorMask(shade, shade, shade, shade);
      common(body, poses[0]); gl!.drawElements(gl!.TRIANGLES, bustFaces, gl!.UNSIGNED_SHORT, 0);
      if (poses[1]) for (const pose of poses) { common(body, pose); gl!.drawElements(gl!.TRIANGLES, pawFaces, gl!.UNSIGNED_SHORT, bustFaces * 2); }
    }
    // 2. Los trazos: en pantallas pequeñas, menos y más finos
    gl!.depthMask(false);
    const share = clamp(unit / 175, 0.42, 1), thick = clamp(unit / 150, 0.72, 2.2);
    common(pen, poses[0]); gl!.uniform1f(pen.u('uPen'), thick); gl!.uniform1f(pen.u('uSweep'), state === 'celebrar' ? -2.4 + party * 3.6 : -9);
    gl!.bindVertexArray(bustStrokes); gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 14, Math.round(bust * share));
    // 3. Los ojos
    eye.use(); gl!.bindVertexArray(plane);
    common(eye, poses[0]); gl!.uniform3fv(eye.u('uPaper'), paper); gl!.uniform2f(eye.u('uGaze'), now.gx, now.gy);
    const wink = still ? 1 : 1 - Math.max(0, 1 - Math.abs(t - blink) / 0.09);
    gl!.uniform3f(eye.u('uLid'), now.lid * (state === 'celebrar' ? 1 : wink), now.happy, 0);
    for (const side of [1, -1]) { gl!.uniform1f(eye.u('uMirror'), side); gl!.uniform3f(eye.u('uPlace'), EYES[0] * side, EYES[1], EYES[2]); gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4); }
    if (t > blink + 0.2) blink = t + 2.6 + Math.random() * 3.4;
    // 4. Las zarpas, por delante de los ojos
    if (poses[1]) { gl!.bindVertexArray(pawStrokes); for (const pose of poses) { common(pen, pose); gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 14, Math.round(paw * Math.max(share, 0.6))); } }
    // 5. El oro que cae
    if (state === 'celebrar' && !still && party < 2.2) { gl!.disable(gl!.DEPTH_TEST); common(leaf, poses[0]); gl!.uniform1f(leaf.u('uTime'), party); gl!.bindVertexArray(plane); gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 4, LEAVES); }
    gl!.bindVertexArray(null);
    if (!ready) { ready = true; onReady(); }
  }

  function tick(ms: number) {
    frame = 0;
    if (dead) return;
    if (seen) frame = requestAnimationFrame(tick);
    if (skip) { skip = false; return; }
    const t = ms / 1000, dt = Math.min(t - (last || t), 0.05); last = t;
    let moving = state === 'celebrar' || Math.abs(t - blink) < 0.2;
    for (const key of Object.keys(REST) as (keyof Pose)[]) { // muelle sin rebote
      const w = key === 'yaw' && t - born < 1.8 ? 3.4 : PACE[key] ?? 6.5, x = now[key] - goal[key], j = speed[key] + w * x, e = Math.exp(-w * dt);
      now[key] = goal[key] + (x + j * dt) * e; speed[key] = (speed[key] - w * j * dt) * e;
      moving ||= Math.abs(x) > 0.003;
    }
    draw(t);
    skip = !moving; // en reposo solo respira: basta con la mitad de los cuadros
  }
  const wake = () => { if (dead) return; if (still) { Object.assign(now, goal); draw(performance.now() / 1000); } else if (!frame) { last = 0; frame = requestAnimationFrame(tick); } };
  const visible = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); });
  visible.observe(canvas);
  const resized = new ResizeObserver(() => { if (still) wake(); });
  resized.observe(canvas);

  return {
    set(next, look) { if (next === 'celebrar' && state !== next) since = performance.now() / 1000; state = next; const { lx, ly } = goal; aim(look); Object.assign(goal, { lx, ly }); wake(); },
    light(x, y) { goal.lx = x; goal.ly = y; },
    dispose() { dead = true; cancelAnimationFrame(frame); visible.disconnect(); resized.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
