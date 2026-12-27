// Al abrir la app instalada (modo standalone) en la portada, el personal pasa directo al panel.
// Los clientes se quedan en la tienda. Solo una vez por sesión, para poder volver a la tienda.
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isStandalone } from '../lib/pwa';

export function StaffAppRedirect() {
  const { isStaff, loading } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (loading || !isStaff || pathname !== '/' || !isStandalone()) return;
    if (new URLSearchParams(window.location.search).has('estilo')) return; // viene del panel a ver un estilo
    try {
      if (sessionStorage.getItem('origen_app_redirect')) return;
      sessionStorage.setItem('origen_app_redirect', '1');
    } catch { /* sin almacenamiento: redirige igual */ }
    navigate('/admin', { replace: true });
  }, [loading, isStaff, pathname, navigate]);
  return null;
}
