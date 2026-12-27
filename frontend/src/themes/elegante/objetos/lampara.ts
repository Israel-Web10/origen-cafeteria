// Un solo motor 3D para todas las escenas de objetos de la página: cada una dibuja aquí y copia el resultado en su lienzo.
// Así hay una única conexión con la tarjeta gráfica, y las piezas y texturas ya preparadas sirven para todas.
import { NeutralToneMapping, VSMShadowMap, WebGLRenderer, type Camera, type Scene, type WebGLRenderTarget } from 'three';

export interface Lamp {
  renderer: WebGLRenderer;
  draw: (scene: Scene, camera: Camera, to: CanvasRenderingContext2D) => void;
  /** La primera vez que dibuja algo, la tarjeta gráfica prepara sus programas. Se hace en un rincón que no se ve, y no a mitad de un giro */
  warm: (scene: Scene, camera: Camera) => void;
  /** El reflejo del cuarto es el mismo en todas las escenas del mismo papel */
  keep: (key: string, make: () => WebGLRenderTarget) => WebGLRenderTarget;
  /** Lo que ya se cargó (formas, imágenes) no se vuelve a cargar mientras la lámpara siga encendida */
  once: <T>(key: string, make: () => Promise<T>) => Promise<T>;
  /** Se llama si la tarjeta gráfica se pierde: la página vuelve a la foto */
  onLost: (fn: () => void) => () => void;
  release: () => void;
}

let shared: { renderer: WebGLRenderer; users: number; w: number; h: number; lost: Set<() => void>; loaded: Map<string, Promise<unknown>>; kept: Map<string, WebGLRenderTarget>; timer: number } | null = null;

export function borrowLamp(): Lamp {
  if (!shared) {
    // Sin tarjeta gráfica de verdad (el 3D lo haría el procesador, a tirones) falla aquí y la página se queda con las fotos
    const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    renderer.toneMapping = NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = VSMShadowMap;
    renderer.setScissorTest(true);
    const lost = new Set<() => void>();
    renderer.domElement.addEventListener('webglcontextlost', () => { shared = null; lost.forEach((f) => f()); });
    shared = { renderer, users: 0, w: 0, h: 0, lost, loaded: new Map(), kept: new Map(), timer: 0 };
  }
  const own = shared;
  own.users++;
  clearTimeout(own.timer);
  let released = false;
  return {
    renderer: own.renderer,
    draw(scene, camera, to) {
      const { width, height } = to.canvas;
      if (width > own.w || height > own.h) own.renderer.setSize(own.w = Math.max(own.w, width), own.h = Math.max(own.h, height), false);
      own.renderer.setViewport(0, 0, width, height);
      own.renderer.setScissor(0, 0, width, height);
      own.renderer.render(scene, camera);
      to.globalCompositeOperation = 'copy';
      to.drawImage(own.renderer.domElement, 0, own.h - height, width, height, 0, 0, width, height);
    },
    warm(scene, camera) {
      if (!own.w) own.renderer.setSize(own.w = 300, own.h = 300, false);
      own.renderer.setViewport(0, 0, 16, 16);
      own.renderer.setScissor(0, 0, 16, 16);
      own.renderer.render(scene, camera);
    },
    keep(key, make) {
      const has = own.kept.get(key) ?? make();
      own.kept.set(key, has);
      return has;
    },
    once<T>(key: string, make: () => Promise<T>) {
      let p = own.loaded.get(key) as Promise<T> | undefined;
      if (!p) { p = make(); own.loaded.set(key, p); p.catch(() => own.loaded.delete(key)); }
      return p;
    },
    onLost(fn) { own.lost.add(fn); return () => own.lost.delete(fn); },
    release() {
      if (released) return;
      released = true;
      // Al pasar de una página a otra se reutiliza; si en unos segundos nadie la pide, se apaga
      if (--own.users === 0) own.timer = window.setTimeout(() => {
        if (own.users) return;
        if (shared === own) shared = null;
        own.renderer.dispose();
        own.renderer.forceContextLoss();
      }, 4000);
    },
  };
}
