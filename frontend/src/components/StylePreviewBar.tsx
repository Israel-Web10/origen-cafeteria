// Aviso para el personal que está probando un estilo (Panel → Estilos → Ver antes). Los clientes siguen viendo el activo.
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../themes/ThemeContext';

export function StylePreviewBar() {
  const { t } = useTranslation();
  const { id, previewing, exitPreview } = useTheme();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  if (!previewing || !id) return null;
  const exit = () => { exitPreview(); navigate(pathname, { replace: true }); }; // sin ?estilo= en la dirección
  return (
    <div role="status" className="fixed inset-x-3 bottom-3 z-[55] mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-xl bg-[#1d1a18] px-5 py-3 text-sm text-white shadow-lift ring-1 ring-white/25">
      <p>{t('admin.styles.previewing', { name: t(`admin.styles.themes.${id}.name`) })}</p>
      <span className="flex gap-4">
        <Link to="/admin/estilos" className="font-semibold underline underline-offset-4">{t('admin.styles.backToStyles')}</Link>
        <button type="button" onClick={exit} className="font-semibold underline underline-offset-4">{t('admin.styles.exit')}</button>
      </span>
    </div>
  );
}
