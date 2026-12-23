import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import * as authService from '../services/authService';
import { errorMessage } from '../services/api';

/** Verificación en dos pasos con una app de códigos (Google Authenticator, Microsoft Authenticator, Authy…). */
export function TwoFactor() {
  const { t } = useTranslation();
  const { user, refresh, isStaff } = useAuth();
  const { notify } = useToast();
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = useState('');
  const [backup, setBackup] = useState<string[] | null>(null);
  const [password, setPassword] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!user || user.demo) return null;

  const run = async (task: () => Promise<void>) => { setBusy(true); try { await task(); } catch (e) { notify(errorMessage(e), 'error'); } finally { setBusy(false); } };
  const start = () => run(async () => {
    const [{ secret, uri }, { toDataURL }] = await Promise.all([authService.totpStart(), import('qrcode')]);
    setSetup({ secret, qr: await toDataURL(uri, { margin: 1, width: 220, color: { dark: '#2a1a12', light: '#ffffff' } }) });
  });
  const enable = () => run(async () => { setBackup(await authService.totpEnable(code.trim())); setSetup(null); setCode(''); await refresh(); notify(t('profile.twoFactor.on'), 'success'); });
  const disable = () => run(async () => { await authService.totpDisable(password || ''); setPassword(null); setBackup(null); await refresh(); notify(t('profile.twoFactor.off'), 'success'); });

  return (
    <section className="card p-6 space-y-4" aria-labelledby="totp-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="totp-title" className="text-xl">{t('profile.twoFactor.title')}</h2>
        <span className={`badge ${user.totp_enabled ? 'bg-olive/15 text-olive' : 'bg-almond text-espresso/70'}`}>{t(user.totp_enabled ? 'profile.twoFactor.active' : 'profile.twoFactor.inactive')}</span>
      </div>
      <p className="text-sm text-charcoal/65">{t(isStaff ? 'profile.twoFactor.staffText' : 'profile.twoFactor.text')}</p>

      {backup && (
        <div className="rounded-xl border border-gold/50 bg-gold/10 p-4">
          <p className="text-sm font-semibold">{t('profile.twoFactor.backupTitle')}</p>
          <p className="mt-1 text-xs text-charcoal/65">{t('profile.twoFactor.backupText')}</p>
          <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm">{backup.map((c) => <li key={c} className="rounded bg-white px-2 py-1 text-center">{c}</li>)}</ul>
          <button className="btn-outline btn-sm mt-3" onClick={() => navigator.clipboard?.writeText(backup.join('\n')).then(() => notify(t('profile.twoFactor.copied'), 'success')).catch(() => {})}>{t('payment.copy')}</button>
        </div>
      )}

      {!user.totp_enabled && !setup && <button className="btn-primary" disabled={busy} onClick={start}>{t('profile.twoFactor.start')}</button>}
      {setup && (
        <form className="grid gap-5 sm:grid-cols-[200px_1fr]" onSubmit={(e) => { e.preventDefault(); enable(); }}>
          <img src={setup.qr} alt={t('profile.twoFactor.qrAlt')} className="w-full max-w-[200px] rounded-xl border border-espresso/10 bg-white" />
          <div className="space-y-3 text-sm">
            <p>{t('profile.twoFactor.scan')}</p>
            <p className="break-all rounded-lg bg-almond/50 p-2 font-mono text-xs">{setup.secret}</p>
            <label className="block"><span className="label">{t('auth.totp.code')}</span><input className="input font-mono tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required /></label>
            <div className="flex gap-2"><button className="btn-gold" disabled={busy || code.length !== 6}>{t('profile.twoFactor.confirm')}</button><button type="button" className="btn-ghost" onClick={() => setSetup(null)}>{t('common.cancel')}</button></div>
          </div>
        </form>
      )}

      {user.totp_enabled && (password === null
        ? <button className="btn-outline btn-sm" onClick={() => setPassword('')}>{t('profile.twoFactor.disable')}</button>
        : (
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); disable(); }}>
            <label className="min-w-[200px] flex-1"><span className="label">{t('profile.currentPassword')}</span><input type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
            <button className="btn-danger btn-sm" disabled={busy}>{t('profile.twoFactor.disable')}</button><button type="button" className="btn-ghost btn-sm" onClick={() => setPassword(null)}>{t('common.cancel')}</button>
          </form>
        ))}
    </section>
  );
}
