// Inicio de sesión: correo y contraseña, código de dos pasos y demostración del panel. La seguridad está en el servidor;
// aquí va lo que comparten todos los estilos de la web (themes/). Cada uno decide cómo se ve y cómo reacciona.
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ApiError, errorMessage } from '../services/api';
import * as authService from '../services/authService';

const REMEMBER_KEY = 'origen_last_email';

interface Reactions {
  /** Al entrar, antes de cambiar de página: espera a que termine */
  onWelcome?: () => Promise<void> | void;
  onFail?: () => void;
}

export function useLogin({ onWelcome, onFail }: Reactions = {}) {
  const { t } = useTranslation();
  const [email, setEmail] = useState(() => { try { return localStorage.getItem(REMEMBER_KEY) || ''; } catch { return ''; } });
  const [remember, setRemember] = useState(() => { try { return !!localStorage.getItem(REMEMBER_KEY); } catch { return false; } });
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [askCode, setAskCode] = useState(false); // la cuenta tiene doble factor
  const [loading, setLoading] = useState<'form' | 'demo' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [welcome, setWelcome] = useState(''); // nombre de quien acaba de entrar
  const { login, loginDemo } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;

  useEffect(() => { authService.demoStatus().then(setDemo); }, []);

  async function enter(kind: 'form' | 'demo') {
    setLoading(kind);
    setError(null);
    try {
      const user = kind === 'demo' ? await loginDemo() : await login(email, password, askCode ? code.trim() : undefined);
      try { if (kind === 'form' && remember) localStorage.setItem(REMEMBER_KEY, email); else if (kind === 'form') localStorage.removeItem(REMEMBER_KEY); } catch { /* sin almacenamiento */ }
      const name = user.name.split(' ')[0];
      setWelcome(name);
      await onWelcome?.();
      notify(t('auth.welcome', { name }), 'success');
      navigate(from || (user.role === 'client' ? '/' : '/admin'), { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'totp_required') {
        setAskCode(true);
      } else {
        setError(errorMessage(err));
        onFail?.();
      }
    } finally {
      setLoading(null);
    }
  }

  return {
    email, setEmail, password, setPassword, code, setCode, remember, setRemember,
    askCode, loading, error, demo, welcome, enter,
    /** Vuelve del código de dos pasos al correo y la contraseña */
    backToPassword: () => { setAskCode(false); setCode(''); setError(null); },
  };
}
