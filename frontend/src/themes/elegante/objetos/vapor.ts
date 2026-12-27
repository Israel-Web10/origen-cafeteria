// El vapor de lo caliente: tres hebras que suben, se mecen y se deshacen. Sobre papel claro se ve como una veladura gris;
// sobre papel oscuro, clara.
import { Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

export function steam(width: number, height: number, dark: boolean) {
  const uniforms = { uTime: { value: 0 }, uForce: { value: 0 }, uInk: { value: new Color(dark ? '#e9e4d8' : '#5d665c') } };
  const m = new Mesh(new PlaneGeometry(width, height, 1, 1), new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float uTime, uForce; uniform vec3 uInk;
      float h(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float y = vUv.y, s = 0.0;
        for (int k = 0; k < 3; k++) {
          float a = float(k) * 7.3;
          float sway = (n(vec2(y * 2.1 - uTime * 0.42 + a, uTime * 0.13 + a)) - 0.5) * 0.62 * y + sin(y * 5.0 - uTime * 0.9 + a) * 0.05 * y;
          float x = (vUv.x - 0.5) - (float(k) - 1.0) * 0.13 - sway;
          float w = 0.022 + 0.085 * y;
          s += exp(-x * x / (w * w)) * (0.35 + 0.65 * n(vec2(x * 9.0 + a, y * 3.4 - uTime * 0.8)));
        }
        float fade = smoothstep(0.0, 0.16, y) * (1.0 - smoothstep(0.42, 0.98, y));
        gl_FragColor = vec4(uInk, clamp(s * fade * uForce, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = 5;
  m.geometry.translate(0, height / 2, 0);
  return { mesh: m, uniforms };
}
