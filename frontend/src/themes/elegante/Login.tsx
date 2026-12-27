// Acceso: a un lado, el papel de la funda con el oso de la casa grabado en oro; al otro, el formulario.
// El oso acompaña lo que se escribe: sigue el correo, se tapa los ojos con la contraseña, celebra al entrar y baja la cabeza
// si algo falla (hooks/useLoginBear.ts).
import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCalmMotion } from '../../context/ConfigContext';
import { useLogin } from '../../hooks/useLogin';
import { useLoginBear } from '../../hooks/useLoginBear';
import { useOpenText } from './parts';

const EngravedBear = lazy(() => import('./EngravedBear'));
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Login() {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const openText = useOpenText();
  const bear = useLoginBear();
  const calm = useCalmMotion();
  const { email, setEmail, password, setPassword, code, setCode, remember, setRemember, askCode, backToPassword, loading, error, demo, welcome, enter } = useLogin({
    onWelcome: async () => { bear.tell('bien'); await pause(calm ? 500 : 1300); }, // un momento para verlo celebrar
    onFail: () => bear.tell('mal'),
  });

  return (
    <div className="acceso-e">
      <div className="acceso-papel">
        <div className="marco" aria-hidden />
        <Suspense fallback={null}><EngravedBear state={bear.state} gaze={bear.gaze} /></Suspense>
        <div className="acceso-lema">
          <p className="t2">{t('auth.hero.title')}</p>
          <p className="mt-3 text-cream/80">{openText}</p>
        </div>
      </div>
      <div className="acceso-datos">
        <form onSubmit={(e) => { e.preventDefault(); enter('form'); }}>
          <h1 className="t2">{t(askCode ? 'auth.totp.title' : 'auth.loginTitle')}</h1>
          <p className="mt-2 mb-8">{t(askCode ? 'auth.totp.text' : 'auth.hero.subtitle')}</p>
          {error && <p role="alert" className="aviso-e">{error}</p>}
          {askCode ? (
            <>
              <label><span className="label">{t('auth.totp.code')}</span>
                <input name="codigo" className="input cifra text-center text-2xl tracking-[0.3em]" value={code} onChange={(e) => { setCode(e.target.value); bear.hide(); }} onFocus={bear.hide} onBlur={bear.peek} autoComplete="one-time-code" inputMode="text" maxLength={12} autoFocus required />
              </label>
              <p className="mt-2 text-sm">{t('auth.totp.backup')}</p>
              <button type="button" className="enlace mt-2" onClick={backToPassword}>{t('auth.totp.back')}</button>
            </>
          ) : (
            <>
              <label><span className="label">{t('auth.email')}</span>
                <input name="email" type="email" className="input" value={email} onChange={(e) => { setEmail(e.target.value); bear.follow(e.target); }} onFocus={(e) => bear.follow(e.target)} onBlur={bear.lookAhead} autoComplete="email" required />
              </label>
              <label className="mt-5"><span className="label">{t('auth.password')}</span>
                <span className="relative block">
                  <input name="password" type={show ? 'text' : 'password'} className="input !pr-24" value={password} onChange={(e) => { setPassword(e.target.value); bear.hide(); }} onFocus={bear.hide} onBlur={bear.peek} onKeyUp={(e) => setCaps(e.getModifierState('CapsLock'))} autoComplete="current-password" required />
                  <button type="button" onClick={() => setShow((s) => !s)} aria-pressed={show} aria-label={t(show ? 'auth.hidePassword' : 'auth.showPassword')} className="absolute right-0 inset-y-0 px-4 text-sm font-medium">{t(show ? 'auth.hide' : 'auth.show')}</button>
                </span>
                {caps && <span className="mt-1 block text-sm" role="status">{t('auth.capsLock')}</span>}
              </label>
              <label className="mt-4 !flex items-center gap-2.5 text-[0.95rem]">
                <input name="recordar-correo" type="checkbox" className="h-4 w-4 accent-espresso" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> {t('auth.rememberEmail')}
              </label>
            </>
          )}
          <button type="submit" className="boton w-full mt-7" disabled={!!loading}>{welcome ? t('auth.welcome', { name: welcome }) : loading === 'form' ? t('common.loading') : t(askCode ? 'auth.totp.cta' : 'auth.loginCta')}</button>
          {demo && !askCode && (
            <div className="acceso-demo">
              <h2 className="t3">{t('auth.demo.title')}</h2>
              <p className="mt-1.5 text-[0.95rem]">{t('auth.demo.text')}</p>
              <button type="button" className="enlace mt-2" disabled={!!loading} onClick={() => enter('demo')}>{loading === 'demo' ? t('common.loading') : t('auth.demo.cta')}</button>
            </div>
          )}
          <p className="mt-7 text-[0.95rem]">{t('auth.noAccount')} <Link to="/registro" className="enlace">{t('auth.registerCta')}</Link></p>
          <p className="text-[0.95rem]">{t('auth.guestHint')} <Link to="/carta" className="enlace">{t('nav.menu')}</Link></p>
          <p className="mt-5 text-sm text-charcoal/80">{t('auth.securityNote')}</p>
        </form>
      </div>
    </div>
  );
}
