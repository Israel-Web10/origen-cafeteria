// Aviso de la VISTA PREVIA pública (el servidor corre con DEMO_MODE=true): los datos son de ejemplo y nada de lo
// que se haga aquí llega a la cafetería. Se puede cerrar; vuelve a aparecer en la siguiente visita.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useConfig } from '../context/ConfigContext';
import { useTheme } from '../themes/ThemeContext';

const KEY = 'origen_preview_banner_closed';

export function PreviewBanner() {
  const { t } = useTranslation();
  const { config } = useConfig();
  const { previewing } = useTheme();
  const [closed, setClosed] = useState(() => {
    try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; }
  });
  if (!config?.demo || closed || previewing) return null; // al probar un estilo ese sitio es de StylePreviewBar

  const close = () => {
    setClosed(true);
    try { sessionStorage.setItem(KEY, '1'); } catch { /* sin almacenamiento: solo se oculta ahora */ }
  };

  return (
    <div
      role="note"
      className="fixed bottom-3 left-3 z-50 max-w-[calc(100vw-1.5rem)] sm:max-w-sm flex items-start gap-3 rounded-card border border-gold/50 bg-espresso/95 text-cream px-4 py-3 text-sm shadow-lift backdrop-blur"
    >
      <span aria-hidden="true" className="mt-0.5">🧪</span>
      <p className="flex-1">
        <strong className="block text-gold">{t('preview.title')}</strong>
        {t('preview.text')}
      </p>
      <button type="button" onClick={close} className="shrink-0 rounded px-1 text-cream/80 hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold" aria-label={t('preview.close')}>
        ✕
      </button>
    </div>
  );
}
