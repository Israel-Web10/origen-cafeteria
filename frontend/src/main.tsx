import React from 'react';
import ReactDOM from 'react-dom/client';
import './i18n';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { initPwa } from './lib/pwa';
import { servedTheme } from './themes/ThemeContext';
import { loadTheme } from './themes/registry';
import './index.css';

initPwa();

// Tras publicar una versión nueva, una pestaña abierta antes puede pedir un archivo que ya no existe (p. ej. el
// panel o la taza 3D). En vez de mostrar el error, se recarga UNA vez para traer la versión nueva.
window.addEventListener('vite:preloadError', (event) => {
  try {
    if (sessionStorage.getItem('origen_reloaded_for_update')) return;
    sessionStorage.setItem('origen_reloaded_for_update', '1');
  } catch { /* sin almacenamiento: se recarga igual */ }
  event.preventDefault();
  window.location.reload();
});

// El estilo en uso empieza a descargarse ya, sin esperar a la configuración
if (servedTheme && !window.location.pathname.startsWith('/admin')) loadTheme(servedTheme).catch(() => {});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
