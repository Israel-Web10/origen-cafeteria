// Qué estilo usa la web en este momento.
//   - Manda el servidor: lo escribe en la página (<html data-theme>) para que salga bien desde el primer instante y lo
//     confirma con la configuración. Sin esa marca (desarrollo, alojamiento estático) se espera a la configuración.
//   - El personal puede ver otro estilo antes de activarlo: /?estilo=ochenta. Solo lo ve quien tiene sesión del panel.
import { createContext, ReactNode, useCallback, useContext, useEffect, useReducer, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useConfig } from '../context/ConfigContext';
import { TOKEN_KEY } from '../services/api';
import { PageLoading } from '../components/Loading';
import { asTheme, DEFAULT_THEME, loadTheme, themePages, type ThemeId, type ThemePage, type ThemePages } from './registry';

const PREVIEW_KEY = 'origen_theme_preview';
/** El estilo que escribió el servidor en la página */
export const servedTheme = asTheme(document.documentElement.dataset.theme);

interface ThemeValue {
  /** null = todavía no se sabe */
  id: ThemeId | null;
  pages?: ThemePages;
  /** No se pudo descargar (sin conexión) */
  failed: boolean;
  /** El personal está viendo un estilo que no es necesariamente el activo */
  previewing: boolean;
  exitPreview: () => void;
}
const ThemeContext = createContext<ThemeValue | undefined>(undefined);

function requestedPreview(): ThemeId | null {
  try {
    if (!localStorage.getItem(TOKEN_KEY)) return null;
    const asked = asTheme(new URLSearchParams(window.location.search).get('estilo'));
    if (asked) sessionStorage.setItem(PREVIEW_KEY, asked);
    return asked ?? asTheme(sessionStorage.getItem(PREVIEW_KEY));
  } catch { return null; }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { config, error } = useConfig();
  const { isStaff, loading: checkingUser } = useAuth();
  const inPanel = useLocation().pathname.startsWith('/admin');
  const [preview, setPreview] = useState(requestedPreview);
  const [failed, setFailed] = useState(false);
  const [, refresh] = useReducer((n: number) => n + 1, 0);

  const inUse = config ? asTheme(config.theme) ?? DEFAULT_THEME : servedTheme ?? (error ? DEFAULT_THEME : null);
  const previewing = !!preview && isStaff;
  const id = previewing ? preview : preview && checkingUser ? null : inUse;
  const pages = id ? themePages(id) : undefined;

  useEffect(() => {
    if (!id) return;
    document.documentElement.dataset.theme = id;
    if (inPanel || themePages(id)) return;
    let current = true;
    setFailed(false);
    loadTheme(id).then(() => current && refresh(), () => current && setFailed(true));
    return () => { current = false; };
  }, [id, inPanel]);

  const exitPreview = useCallback(() => {
    try { sessionStorage.removeItem(PREVIEW_KEY); } catch { /* sin almacenamiento */ }
    setPreview(null);
  }, []);

  return <ThemeContext.Provider value={{ id, pages, failed, previewing, exitPreview }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme debe usarse dentro de <ThemeProvider>');
  return value;
}

/** Una de las páginas principales, con el diseño del estilo en uso. */
export function Themed({ page }: { page: ThemePage }) {
  const { pages, failed } = useTheme();
  if (failed) throw new Error('No se pudo descargar el estilo de la web');
  if (!pages) return <PageLoading />;
  const Page = pages[page];
  return <Page />;
}
