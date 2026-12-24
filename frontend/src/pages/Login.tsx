// Acceso: un mundo de chocolate en 3D y un osito barista que responden a lo que hace la persona.
//   - El osito sigue con la mirada el correo, se tapa los ojos con la contraseña, celebra al entrar y se pone triste
//     si algo falla (estados en lib/bearMachine.ts).
//   - Al escribir la contraseña se levanta una pieza de la tableta por cada carácter.
//   - Si algo falla, la tableta tiembla; al entrar, se rompe en pedazos y abre paso a la siguiente pantalla.
// Sin WebGL o con "movimiento reducido" queda el mismo formulario sobre un fondo fijo.
import { lazy, Suspense, useEffect, useReducer, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import type { StageHandle } from '../components/ChocolateStage';
import { LoginBear } from '../components/LoginBear';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCalmMotion, useConfig } from '../context/ConfigContext';
import { ApiError, errorMessage } from '../services/api';
import * as authService from '../services/authService';
import { openStatus, parseHours } from '../lib/hours';
import { bearNext, textPosition } from '../lib/bearMachine';
import { FLAVOURS } from '../lib/flavours';
import { wants3D } from '../lib/wants3D';

const ChocolateStage = lazy(() => import('../components/ChocolateStage'));
const REMEMBER_KEY = 'origen_last_email';
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Login() {
  const { t } = useTranslation();
  const { settings } = useConfig();
  const [email, setEmail] = useState(() => { try { return localStorage.getItem(REMEMBER_KEY) || ''; } catch { return ''; } });
  const [remember, setRemember] = useState(() => { try { return !!localStorage.getItem(REMEMBER_KEY); } catch { return false; } });
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [askCode, setAskCode] = useState(false); // la cuenta tiene doble factor
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [look, setLook] = useState(0);
  const [loading, setLoading] = useState<'form' | 'demo' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [bear, tellBear] = useReducer(bearNext, 'mirar');
  const [gaze, setGaze] = useState<number | null>(null); // hacia dónde mira el osito: el final del correo escrito
  const [welcome, setWelcome] = useState(''); // nombre de quien acaba de entrar
  const [flavour, setFlavour] = useState(FLAVOURS[0]);
  const [can3D, setCan3D] = useState(wants3D);
  const [ready, setReady] = useState(false);
  const calm = useCalmMotion();
  const show3D = can3D && !calm;
  const stage = useRef<StageHandle>(null);
  const { login, loginDemo } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const status = openStatus(parseHours(settings.opening_hours), settings.timezone);

  useEffect(() => { authService.demoStatus().then(setDemo); }, []);

  const follow = (field: HTMLInputElement) => { tellBear('correo'); setGaze(textPosition(field)); };

  async function enter(kind: 'form' | 'demo') {
    setLoading(kind);
    setError(null);
    try {
      const user = kind === 'demo' ? await loginDemo() : await login(email, password, askCode ? code.trim() : undefined);
      try { if (kind === 'form' && remember) localStorage.setItem(REMEMBER_KEY, email); else if (kind === 'form') localStorage.removeItem(REMEMBER_KEY); } catch { /* sin almacenamiento */ }
      const name = user.name.split(' ')[0];
      setWelcome(name);
      tellBear('bien');
      const world = show3D && ready;
      await pause(calm ? 500 : world ? 520 : 1100); // un momento para ver celebrar al osito
      if (world) { // la tableta se rompe y deja pasar
        stage.current?.burst();
        await pause(620);
      }
      notify(t('auth.welcome', { name }), 'success');
      navigate(from || (user.role === 'client' ? '/' : '/admin'), { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'totp_required') {
        setAskCode(true);
      } else {
        setError(errorMessage(err));
        tellBear('mal');
        stage.current?.shake();
      }
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="relative min-h-[calc(100svh-var(--header-h))] overflow-hidden text-cream" style={{ background: 'radial-gradient(circle at 32% 40%, #5c3019 0%, #2a140b 48%, #140904 100%)' }}>
      {show3D ? (
        <Suspense fallback={null}>
          <ChocolateStage ref={stage} mode="world" flavour={flavour} title={t(`chocolate.words.${flavour.id}`)} lift={password.length} look={look}
            onReady={() => setReady(true)} onFail={() => setCan3D(false)}
            className={`absolute inset-x-0 top-0 h-[19rem] sm:h-[24rem] lg:h-full transition-opacity duration-1000 ${ready ? 'opacity-100' : 'opacity-0'}`} />
        </Suspense>
      ) : (
        <img src="/media/menu/tableta-cacao.webp" alt="" className="absolute left-0 top-0 h-60 w-full object-cover opacity-70 lg:h-full lg:w-[55%]" style={{ maskImage: 'linear-gradient(to bottom, #000 60%, transparent)' }} />
      )}
      <div className="absolute inset-0 pointer-events-none lg:hidden" style={{ background: 'linear-gradient(180deg, transparent 10rem, #1c0d07 21rem)' }} aria-hidden />

      <div className="relative section grid lg:grid-cols-[1.1fr_minmax(0,26rem)] gap-10 pt-[7.3rem] sm:pt-[10rem] lg:pt-6 pb-12 lg:min-h-[calc(100svh-var(--header-h))] items-center">
        {/* Bienvenida */}
        <div className="order-2 lg:order-1 lg:self-end lg:pb-6 max-w-md">
          <p className="font-display text-2xl lg:text-4xl leading-tight text-cream">{t('auth.hero.title')}</p>
          <p className="mt-2 text-sm lg:text-base text-cream/75">{t('auth.hero.text')}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <p className="inline-flex items-center gap-2 rounded-full border border-cream/20 bg-black/25 px-4 py-2 text-sm">
              <span className={`h-2 w-2 rounded-full ${status.open ? 'bg-emerald-400' : 'bg-cream/40'}`} aria-hidden />
              {status.open ? t('hours.openNow', { time: status.closesAt }) : status.opensAt ? t('hours.closedNow', { day: t(`days.${status.opensDay}`), time: status.opensAt }) : t('hours.closed')}
            </p>
            {show3D && (
              <div className="flex gap-1.5" role="group" aria-label={t('chocolate.choose')}>
                {FLAVOURS.map((f) => (
                  <button key={f.id} type="button" onClick={() => setFlavour(f)} aria-pressed={f.id === flavour.id} aria-label={t(`chocolate.words.${f.id}`)} title={t(`chocolate.words.${f.id}`)}
                    className={`h-9 w-9 rounded-[10px] border-2 transition-transform hover:-translate-y-0.5 ${f.id === flavour.id ? 'border-gold-light scale-110' : 'border-cream/25'}`} style={{ background: `linear-gradient(140deg, ${f.choc}, ${f.liquid})` }} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Formulario */}
        <motion.div className="order-1 lg:order-2 w-full max-w-md mx-auto" initial={calm ? false : { opacity: 0, y: 40, rotateX: -12 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.22, 0.8, 0.2, 1] }} style={{ transformPerspective: 1100 }}>
          <LoginBear state={bear} gaze={gaze} />
          <motion.form onSubmit={(e) => { e.preventDefault(); enter('form'); }} className="glass-dark relative rounded-[1.6rem] p-6 sm:p-8 pt-14 sm:pt-16 space-y-4 overflow-hidden"
            animate={error && !calm ? { x: [0, -9, 8, -5, 3, 0] } : { x: 0 }} transition={{ duration: 0.4 }}>
            <Drips />
            <div>
              <h1 className="text-3xl text-cream">{t(askCode ? 'auth.totp.title' : 'auth.loginTitle')}</h1>
              <p className="text-cream/65 text-sm mt-1">{t(askCode ? 'auth.totp.text' : 'auth.hero.subtitle')}</p>
            </div>
            {error && <p role="alert" className="text-sm text-[#ffd0cf] bg-rose/35 border border-rose/50 rounded-lg px-3 py-2">{error}</p>}
            <AnimatePresence mode="wait" initial={false}>
              {askCode ? (
                <motion.div key="codigo" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                  <label className="block"><span className="label">{t('auth.totp.code')}</span>
                    <input name="codigo" className="input text-center text-2xl tracking-[0.35em] font-mono" value={code} onChange={(e) => { setCode(e.target.value); tellBear('clave'); }} onFocus={() => tellBear('clave')} onBlur={() => tellBear('salir')} autoComplete="one-time-code" inputMode="text" maxLength={12} autoFocus required />
                  </label>
                  <p className="text-xs text-cream/60">{t('auth.totp.backup')}</p>
                  <button type="button" className="text-sm text-gold-light underline" onClick={() => { setAskCode(false); setCode(''); setError(null); }}>{t('auth.totp.back')}</button>
                </motion.div>
              ) : (
                <motion.div key="datos" exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.18 }} className="space-y-4">
                  <label className="block"><span className="label">{t('auth.email')}</span>
                    <input name="email" type="email" className="input" value={email} onChange={(e) => { setEmail(e.target.value); follow(e.target); }} onFocus={(e) => { setLook(0.7); follow(e.target); }} onBlur={() => { setLook(0); setGaze(null); }} autoComplete="email" required />
                  </label>
                  <label className="block"><span className="label">{t('auth.password')}</span>
                    <span className="relative block">
                      <input name="password" type={show ? 'text' : 'password'} className="input pr-20" value={password} onChange={(e) => { setPassword(e.target.value); tellBear('clave'); }} onFocus={() => { setLook(1); tellBear('clave'); }} onBlur={() => { setLook(0); tellBear('salir'); }}
                        onKeyUp={(e) => setCaps(e.getModifierState('CapsLock'))} autoComplete="current-password" required />
                      <button type="button" onClick={() => setShow((s) => !s)} aria-pressed={show} aria-label={t(show ? 'auth.hidePassword' : 'auth.showPassword')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-gold-light hover:bg-cream/10">
                        {t(show ? 'auth.hide' : 'auth.show')}
                      </button>
                    </span>
                    {caps && <span className="mt-1 block text-xs text-gold-light" role="status">{t('auth.capsLock')}</span>}
                  </label>
                  <label className="flex items-center gap-2 text-sm text-cream/75">
                    <input name="recordar-correo" type="checkbox" className="accent-gold" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> {t('auth.rememberEmail')}
                  </label>
                </motion.div>
              )}
            </AnimatePresence>
            <button type="submit" className={`btn-gold w-full ${welcome ? 'acceso-bien' : ''}`} disabled={!!loading}>{welcome ? `✓ ${t('auth.welcome', { name: welcome })}` : loading === 'form' ? t('common.loading') : t(askCode ? 'auth.totp.cta' : 'auth.loginCta')}</button>
            {demo && !askCode && (
              <div className="rounded-xl border border-gold/35 bg-gold/10 p-4">
                <p className="text-sm font-semibold text-cream">{t('auth.demo.title')}</p>
                <p className="text-xs text-cream/70 mt-1 mb-3">{t('auth.demo.text')}</p>
                <button type="button" className="btn-glass btn-sm w-full" disabled={!!loading} onClick={() => enter('demo')}>{loading === 'demo' ? t('common.loading') : t('auth.demo.cta')}</button>
              </div>
            )}
            <p className="text-center text-sm text-cream/70">{t('auth.noAccount')} <Link to="/registro" className="text-gold-light font-medium hover:underline">{t('auth.registerCta')}</Link></p>
            <p className="text-center text-xs text-cream/60">{t('auth.guestHint')} <Link to="/carta" className="underline">{t('nav.menu')}</Link></p>
          </motion.form>
          <p className="text-center text-[11px] text-cream/55 mt-4">{t('auth.securityNote')}</p>
        </motion.div>
      </div>
    </div>
  );
}

/** Chocolate que gotea desde el borde de la tarjeta. */
function Drips() {
  return (
    <svg className="drip absolute inset-x-0 top-0 h-14 w-full" viewBox="0 0 400 56" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="choc-drip" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#6b3a20" /><stop offset="1" stopColor="#3a1a0c" /></linearGradient></defs>
      <path fill="url(#choc-drip)" d="M0 0H400V14C388 14 386 30 376 30S364 16 352 16 340 44 328 44 316 18 304 18 292 26 282 26 270 14 258 14 246 52 234 52 222 18 210 18 198 34 188 34 176 15 164 15 152 28 142 28 130 14 118 14 106 47 94 47 82 17 70 17 58 32 48 32 36 13 24 13 12 22 0 22Z" />
    </svg>
  );
}
