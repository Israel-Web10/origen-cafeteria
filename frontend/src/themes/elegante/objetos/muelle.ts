/** Un muelle con masa: persigue un valor, se pasa un poco y se asienta. `stiff`: fuerza; `calm`: 1 no rebota, 0,2 rebota mucho. */
export class Spring {
  v = 0;
  constructor(public x: number, private stiff: number, private calm: number) {}
  step(target: number, dt: number, push = 0) {
    const c = 2 * this.calm * Math.sqrt(this.stiff);
    for (let left = dt; left > 1e-5;) { // pasos cortos: no se dispara aunque el equipo vaya lento
      const h = Math.min(left, 1 / 120);
      this.v += (this.stiff * (target - this.x) - c * this.v + push) * h;
      this.x += this.v * h;
      left -= h;
    }
    return this.x;
  }
  /** ¿Sigue en movimiento? */
  busy(target: number, tiny = 0.0008) { return Math.abs(target - this.x) > tiny || Math.abs(this.v) > tiny * 6; }
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
