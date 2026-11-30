import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCalmMotion, useConfig } from '../context/ConfigContext';
import { errorMessage } from '../services/api';
import * as authService from '../services/authService';
import { LogoMark } from '../components/Brand';
import { openStatus, parseHours } from '../lib/hours';

// three.js solo se descarga en pantallas grandes y sin "movimiento reducido"
const Cup3D = lazy(() => import('../components/Cup3D'));
const REMEMBER_KEY = 'origen_last_email';
const wants3D = () => typeof window !== 'undefined'
  && window.matchMedia('(min-width: 1024px)').matches
  && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

export function Login() {
  const { t } = useTranslation();
  const { settings } = useConfig();
  const [email, setEmail] = useState(() => { try { return localStorage.getItem(REMEMBER_KEY) || ''; } catch { return ''; } });
  const [remember, setRemember] = useState(() => { try { return !!localStorage.getItem(REMEMBER_KEY); } catch { return false; } });
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [loading, setLoading] = useState<'form' | 'demo' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [wide3D] = useState(wants3D);
  const calm = useCalmMotion(); // modo ligero activado por el visitante
  const show3D = wide3D && !calm;
  const { login, loginDemo } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const status = openStatus(parseHours(settings.opening_hours), settings.timezone);

  useEffect(() => { authService.demoStatus().then(setDemo); }, []);

  async function enter(kind: 'form' | 'demo') {
    setLoading(kind);
    setError(null);
    try {
      const user = kind === 'demo' ? await loginDemo() : await login(email, password);
      try { if (kind === 'form' && remember) localStorage.setItem(REMEMBER_KEY, email); else if (kind === 'form') localStorage.removeItem(REMEMBER_KEY); } catch { /* sin almacenamiento */ }
      notify(t('auth.welcome', { name: user.name.split(' ')[0] }), 'success');
      navigate(from || (user.role === 'client' ? '/' : '/admin'), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="grid lg:grid-cols-[1.05fr_1fr] min-h-[calc(100vh-4rem)]">
      {/* Escena: la taza en 3D y datos reales del local */}
      <section className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-espresso text-cream px-12 py-12">
        <div className="absolute inset-0 grain opacity-60 pointer-events-none" aria-hidden />
        <div className="absolute -right-24 top-1/4 h-[28rem] w-[28rem] rounded-full bg-gold/20 blur-3xl pointer-events-none" aria-hidden />
        <div className="relative h-[24rem] -mx-6">
          {show3D && <Suspense fallback={null}><Cup3D className="absolute inset-0" /></Suspense>}
        </div>
        <div className="relative max-w-md">
          <h2 className="font-display text-4xl leading-tight text-cream">{t('auth.hero.title')}</h2>
          <p className="mt-3 text-cream/70">{t('auth.hero.text')}</p>
          <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-cream/20 bg-cream/5 px-4 py-2 text-sm">
            <span className={`h-2 w-2 rounded-full ${status.open ? 'bg-emerald-400' : 'bg-cream/40'}`} aria-hidden />
            {status.open
              ? t('hours.openNow', { time: status.closesAt })
              : status.opensAt ? t('hours.closedNow', { day: t(`days.${status.opensDay}`), time: status.opensAt }) : t('hours.closed')}
          </p>
        </div>
      </section>

      {/* Formulario */}
      <section className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <div className="lg:hidden text-center mb-6"><LogoMark className="w-14 h-14 mx-auto" /></div>
          <h1 className="text-3xl mb-1">{t('auth.loginTitle')}</h1>
          <p className="text-charcoal/60 mb-6">{t('auth.hero.subtitle')}</p>
          <form onSubmit={(e) => { e.preventDefault(); enter('form'); }} className="card p-6 space-y-4">
            {error && <p role="alert" className="text-sm text-rose bg-rose/10 rounded-lg px-3 py-2">{error}</p>}
            <label className="block"><span className="label">{t('auth.email')}</span>
              <input name="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </label>
            <label className="block"><span className="label">{t('auth.password')}</span>
              <span className="relative block">
                <input name="password" type={show ? 'text' : 'password'} className="input pr-12" value={password} onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={(e) => setCaps(e.getModifierState('CapsLock'))} autoComplete="current-password" required />
                <button type="button" onClick={() => setShow((s) => !s)} aria-pressed={show} aria-label={t(show ? 'auth.hidePassword' : 'auth.showPassword')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-espresso/70 hover:bg-espresso/5">
                  {t(show ? 'auth.hide' : 'auth.show')}
                </button>
              </span>
              {caps && <span className="mt-1 block text-xs text-gold-dark" role="status">{t('auth.capsLock')}</span>}
            </label>
            <label className="flex items-center gap-2 text-sm text-charcoal/70">
              <input name="recordar-correo" type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> {t('auth.rememberEmail')}
            </label>
            <button type="submit" className="btn-primary w-full" disabled={!!loading}>{loading === 'form' ? t('common.loading') : t('auth.loginCta')}</button>
          </form>

          {demo && (
            <div className="card mt-4 p-5 border-l-4 border-l-gold">
              <p className="text-sm font-semibold text-espresso">{t('auth.demo.title')}</p>
              <p className="text-xs text-charcoal/60 mt-1 mb-3">{t('auth.demo.text')}</p>
              <button type="button" className="btn-gold btn-sm w-full" disabled={!!loading} onClick={() => enter('demo')}>
                {loading === 'demo' ? t('common.loading') : t('auth.demo.cta')}
              </button>
            </div>
          )}

          <p className="text-center text-sm text-charcoal/60 mt-6">{t('auth.noAccount')} <Link to="/registro" className="text-gold-dark font-medium hover:underline">{t('auth.registerCta')}</Link></p>
          <p className="text-center text-xs text-charcoal/50 mt-3">{t('auth.guestHint')} <Link to="/carta" className="underline">{t('nav.menu')}</Link></p>
          <p className="text-center text-[11px] text-charcoal/45 mt-6">{t('auth.securityNote')}</p>
        </div>
      </section>
    </div>
  );
}
