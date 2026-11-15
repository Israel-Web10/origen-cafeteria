import { useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from './Modal';
import { getInstallPrompt, isIos, isStandalone, promptInstall, subscribeInstallPrompt } from '../lib/pwa';

/**
 * "Instalar app" del panel. Aparece solo si el navegador ofrece la instalación
 * (Chrome/Edge/Android) o en iPhone/iPad, donde muestra los pasos de Safari.
 * Ya instalada (modo standalone) no se muestra.
 */
export function InstallAppButton({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const prompt = useSyncExternalStore(subscribeInstallPrompt, getInstallPrompt, () => null);
  const [iosHelp, setIosHelp] = useState(false);
  const [httpsHelp, setHttpsHelp] = useState(false);
  const ios = isIos();
  // Sin HTTPS (p. ej. el celular entrando por la IP de la PC con http://) el navegador no permite instalar
  const insecure = typeof window !== 'undefined' && !window.isSecureContext;

  if (isStandalone() || (!prompt && !ios && !insecure)) return null;

  return (
    <>
      <button type="button" className={className} onClick={() => (insecure ? setHttpsHelp(true) : prompt ? promptInstall() : setIosHelp(true))}>
        <span aria-hidden>📲</span> {t('pwa.install')}
      </button>
      <Modal open={iosHelp} onClose={() => setIosHelp(false)} title={t('pwa.iosTitle')} maxWidth="max-w-sm">
        <ol className="list-decimal pl-5 space-y-2 text-sm text-charcoal/80">
          <li>{t('pwa.iosStep1')}</li>
          <li>{t('pwa.iosStep2')}</li>
          <li>{t('pwa.iosStep3')}</li>
        </ol>
        <p className="mt-4 text-xs text-charcoal/60">{t('pwa.iosHint')}</p>
        <div className="flex justify-end mt-4">
          <button className="btn-primary" onClick={() => setIosHelp(false)}>{t('common.done')}</button>
        </div>
      </Modal>
      <Modal open={httpsHelp} onClose={() => setHttpsHelp(false)} title={t('pwa.httpsTitle')} maxWidth="max-w-sm">
        <p className="text-sm text-charcoal/80">{t('pwa.httpsText')}</p>
        <p className="mt-3 text-xs text-charcoal/60">{t('pwa.httpsHint')}</p>
        <div className="flex justify-end mt-4">
          <button className="btn-primary" onClick={() => setHttpsHelp(false)}>{t('common.done')}</button>
        </div>
      </Modal>
    </>
  );
}
