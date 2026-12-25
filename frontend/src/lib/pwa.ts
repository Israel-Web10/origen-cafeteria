// PWA: registro del service worker y captura del aviso de instalación.
// `beforeinstallprompt` puede llegar antes de que se monte el panel, así que se
// escucha desde el arranque (main.tsx) y se guarda hasta que alguien lo pida.

/** Evento no estándar de Chrome/Edge/Android (aún no está en lib.dom). */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function initPwa() {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // sin el mini-aviso del navegador: lo ofrece el botón del panel
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => { deferred = null; notify(); });

  // Solo en producción: en desarrollo un SW guardaría módulos de Vite y confundiría la recarga en caliente.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => { /* la web sigue funcionando sin SW */ });
    });
  }
}

export function getInstallPrompt() { return deferred; }

export function subscribeInstallPrompt(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Muestra el diálogo nativo de instalación. Devuelve true si el usuario aceptó. */
export async function promptInstall() {
  const e = deferred;
  if (!e) return false;
  deferred = null; // el evento solo puede usarse una vez
  notify();
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === 'accepted';
}

/** Abierta como app instalada (pantalla de inicio / escritorio). */
export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** iPhone/iPad: no existe beforeinstallprompt, se instala desde Compartir → Agregar a inicio. */
export function isIos() {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
