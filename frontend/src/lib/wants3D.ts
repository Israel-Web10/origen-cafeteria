/** three.js solo se descarga con WebGL y sin "movimiento reducido" ni "ahorro de datos" (también en el celular). */
export function wants3D(): boolean {
  if (typeof window === 'undefined' || !('WebGLRenderingContext' in window)) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
}
