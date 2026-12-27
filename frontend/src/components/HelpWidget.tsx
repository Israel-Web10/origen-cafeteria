import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import type { ChatMessage, ChatOption, ChatState, FeedbackKind } from '../types';
import * as messages from '../services/messageService';
import { ApiError, errorMessage } from '../services/api';
import { useCalmMotion } from '../context/ConfigContext';
import { useAuth } from '../context/AuthContext';
import type { HelpTab } from '../lib/help';
import { useTheme } from '../themes/ThemeContext';
import { THEMES } from '../themes/registry';
import { LogoMark } from './Brand';
import { inline } from './Markdown';

// Ayuda flotante: chat (primero responde el asistente; si no basta, sigue una persona) y buzón de sugerencias.
const KEY = 'origen_chat';
const KINDS: FeedbackKind[] = ['sugerencia', 'queja', 'felicitacion'];
const readToken = () => { try { return localStorage.getItem(KEY) || undefined; } catch { return undefined; } };
const saveToken = (v?: string) => { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ } };

export function HelpWidget() {
  const { t } = useTranslation();
  const calm = useCalmMotion();
  const { isStaff } = useAuth();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<HelpTab>('chat');
  const [unread, setUnread] = useState(0);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const show = (e: Event) => { setTab((e as CustomEvent<HelpTab>).detail || 'chat'); setOpen(true); };
    window.addEventListener('origen:help', show);
    return () => window.removeEventListener('origen:help', show);
  }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);

  // El personal atiende desde el panel: no necesita la ayuda para clientes
  if (isStaff) return null;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog" aria-label={t('help.title')}
            initial={calm ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={calm ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.94 }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }} style={{ transformOrigin: '100% 100%' }}
            className="fixed z-[65] inset-x-2 bottom-2 top-16 sm:inset-auto sm:right-5 sm:bottom-24 sm:h-[min(620px,calc(100vh-8rem))] sm:w-[390px] flex flex-col overflow-hidden rounded-3xl bg-cream shadow-lift border border-espresso/10"
          >
            <header className="relative bg-espresso text-cream px-5 pt-4 pb-7">
              <div className="flex items-center gap-3">
                <Mascot className="w-9 h-9" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg leading-tight text-cream">{t('help.title')}</h2>
                  <p className="text-xs text-cream/65">{t('help.subtitle')}</p>
                </div>
                <button onClick={() => setOpen(false)} aria-label={t('common.close')} className="h-9 w-9 rounded-full text-xl leading-none hover:bg-cream/10">×</button>
              </div>
              <div className="mt-3 flex gap-1 rounded-full bg-cream/10 p-1 text-sm" role="tablist">
                {(['chat', 'mailbox'] as const).map((id) => (
                  <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`relative flex-1 rounded-full px-3 py-1.5 font-semibold ${tab === id ? 'text-espresso' : 'text-cream/75'}`}>
                    {tab === id && <motion.span layoutId="help-tab" className="absolute inset-0 rounded-full bg-gold-light" />}
                    <span className="relative">{t(id === 'chat' ? 'help.chat' : 'help.mailbox')}</span>
                  </button>
                ))}
              </div>
              <Drip />
            </header>
            {tab === 'chat' ? <Chat onUnread={setUnread} onMailbox={() => setTab('mailbox')} onLeave={() => setOpen(false)} /> : <Mailbox />}
          </motion.section>
        )}
      </AnimatePresence>
      {!open && <Watcher onUnread={setUnread} />}
      <motion.button
        ref={button} type="button" onClick={() => { setOpen((o) => !o); setUnread(0); }} aria-expanded={open} aria-label={open ? t('common.close') : t('help.open')}
        whileHover={calm ? undefined : { scale: 1.07, rotate: -4 }} whileTap={{ scale: 0.93 }}
        className={`ayuda-boton fixed right-4 bottom-4 sm:right-5 sm:bottom-5 z-[45] h-14 w-14 sm:h-16 sm:w-16 place-items-center rounded-full bg-espresso text-cream shadow-lift ring-2 ring-gold/70 ${open ? 'hidden sm:grid' : 'grid'}`}
      >
        <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {open ? <path d="M6 9l6 6 6-6" /> : <><path d="M4 5.5h16v11H11l-5 3.5v-3.5H4z" /><path d="M8.5 11h.01M12 11h.01M15.5 11h.01" strokeWidth="2.6" /></>}
        </svg>
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-6 min-w-6 place-items-center rounded-full bg-rose px-1 text-xs font-bold text-cream">{unread}</span>}
      </motion.button>
    </>
  );
}

/** Con la ventana cerrada, avisa si una persona del equipo respondió. */
function Watcher({ onUnread }: { onUnread: (n: number) => void }) {
  const last = useRef<number | null>(null);
  useEffect(() => {
    const check = async () => {
      const token = readToken();
      if (!token || document.visibilityState !== 'visible') return;
      try {
        const s = await messages.syncChat(token, last.current ?? 0);
        const id = s.messages[s.messages.length - 1]?.id;
        if (last.current !== null) { const n = s.messages.filter((m) => m.sender === 'staff').length; if (n) onUnread(n); }
        if (last.current === null && id) last.current = id;
        if (last.current === null) last.current = 0;
      } catch (e) { if ((e as ApiError).status === 404) saveToken(); }
    };
    check();
    const id = setInterval(check, 20000);
    return () => clearInterval(id);
  }, [onUnread]);
  return null;
}

function Chat({ onUnread, onMailbox, onLeave }: { onUnread: (n: number) => void; onMailbox: () => void; onLeave: () => void }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [list, setList] = useState<ChatMessage[]>([]);
  const [state, setState] = useState<ChatState['chat'] | null>(null);
  const [text, setText] = useState('');
  const [trap, setTrap] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<{ name: string; contact: string } | null>(null);
  const token = useRef(readToken());
  const last = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  const apply = useCallback((s: ChatState) => {
    token.current = s.token;
    saveToken(s.token);
    setState(s.chat);
    last.current = Math.max(last.current, ...s.messages.map((m) => m.id));
    // Dos consultas a la vez podrían traer el mismo mensaje: se guarda una sola vez y en orden
    setList((prev) => [...prev.filter((m) => m.id > 0 && !s.messages.some((n) => n.id === m.id)), ...s.messages].sort((a, b) => a.id - b.id));
  }, []);

  useEffect(() => {
    onUnread(0);
    field.current?.focus({ preventScroll: true });
    let alive = true;
    const sync = async () => {
      if (!token.current || document.visibilityState !== 'visible') return;
      try { const s = await messages.syncChat(token.current, last.current); if (alive) apply(s); }
      catch (e) { if ((e as ApiError).status === 404) { token.current = undefined; saveToken(); } }
    };
    sync();
    const id = setInterval(sync, 4000);
    return () => { alive = false; clearInterval(id); };
  }, [apply, onUnread]);

  useEffect(() => { end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [list.length, busy, form]);

  const base = () => ({ token: token.current, locale: i18n.language, after: last.current, website: trap });
  async function run(task: () => Promise<ChatState>) {
    setBusy(true); setError(null);
    try { apply(await task()); }
    catch (e) {
      // Conversación cerrada o vencida: se empieza otra
      if (['chat_closed', 'chat_not_found'].includes((e as ApiError).code || '')) { token.current = undefined; last.current = 0; saveToken(); }
      setError(errorMessage(e));
    } finally { setBusy(false); }
  }
  async function send(message: string) {
    const body = message.trim();
    if (!body || busy) return;
    setText('');
    // El mensaje se ve al instante; al llegar la respuesta se reemplaza por el guardado
    setList((prev) => [...prev, { id: -Date.now(), sender: 'client', body, options: [], created_at: new Date().toISOString() }]);
    await run(() => messages.sendChat({ ...base(), message: body }));
  }
  function choose(o: ChatOption) {
    if (o.action === 'human') { if (user || state?.has_contact) run(() => messages.askHuman({ ...base(), name: user?.name, contact: user?.email })); else setForm({ name: '', contact: '' }); }
    else if (o.action === 'mailbox') onMailbox();
    else if (o.href?.startsWith('/')) { if (window.innerWidth < 640) onLeave(); navigate(o.href); }
    else if (o.href) window.open(o.href, '_blank', 'noopener');
    else if (o.send) send(o.send);
  }
  const starters: ChatOption[] = (['menu', 'delivery', 'payment', 'order'] as const).map((k) => ({ label: t(`help.starters.${k}`), send: t(`help.starters.${k}`) }));
  const lastBot = [...list].reverse().find((m) => m.sender !== 'client');

  return (
    <>
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-6 pb-3 space-y-3" aria-live="polite">
        <Bubble who="bot"><p>{t('help.hello')}</p></Bubble>
        {list.length === 0 && <Options items={[...starters, { label: t('help.person'), action: 'human' }]} onPick={choose} disabled={busy} />}
        {list.map((m) => (
          <div key={m.id}>
            <Bubble who={m.sender} name={m.staff_name}>{m.body.split('\n').map((line, i) => <p key={i} className={line ? '' : 'h-2'}>{inline(line, `${m.id}-${i}`)}</p>)}</Bubble>
            {m === lastBot && m.options?.length > 0 && !form && <Options items={m.options} onPick={choose} disabled={busy} />}
          </div>
        ))}
        {busy && <Bubble who="bot"><span className="inline-flex gap-1.5 py-1.5" aria-label={t('help.typing')}>{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 rounded-full bg-espresso/50 animate-bounce" style={{ animationDelay: `${i * 0.14}s` }} />)}</span></Bubble>}
        {form && (
          <form className="card p-4 space-y-3" onSubmit={(e) => { e.preventDefault(); const f = form; setForm(null); run(() => messages.askHuman({ ...base(), name: f.name.trim() || undefined, contact: f.contact.trim() || undefined })); }}>
            <p className="text-sm">{t('help.humanText')}</p>
            <input className="input" autoFocus name="nombre" autoComplete="given-name" placeholder={t('checkout.name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} />
            <input className="input" name="contacto" placeholder={t('help.contact')} value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} maxLength={120} />
            <div className="flex gap-2"><button className="btn-gold btn-sm flex-1">{t('help.callPerson')}</button><button type="button" className="btn-ghost btn-sm" onClick={() => setForm(null)}>{t('common.cancel')}</button></div>
            <p className="text-[11px] text-charcoal/55">{t('help.privacy')}</p>
          </form>
        )}
        {error && <p role="alert" className="text-sm text-rose">{error}</p>}
        <div ref={end} />
      </div>
      {state && state.status !== 'bot' && <p className="border-t border-espresso/10 bg-almond/40 px-4 py-2 text-xs text-charcoal/75" role="status">{t(`help.status.${state.status}`)}</p>}
      <form className="flex gap-2 border-t border-espresso/10 p-3" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input ref={field} className="input !rounded-full" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('help.placeholder')} aria-label={t('help.placeholder')} maxLength={800} />
        <Trap value={trap} onChange={setTrap} />
        <button className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold text-espresso disabled:opacity-40" disabled={!text.trim() || busy} aria-label={t('help.send')}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M4 12l16-7-6 15-3-6z" /></svg>
        </button>
      </form>
    </>
  );
}

function Options({ items, onPick, disabled }: { items: ChatOption[]; onPick: (o: ChatOption) => void; disabled: boolean }) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {items.map((o) => (
        <button key={o.label} type="button" disabled={disabled} onClick={() => onPick(o)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${o.action === 'human' ? 'border-gold bg-gold/15 text-espresso hover:bg-gold/30' : 'border-espresso/20 bg-white text-espresso hover:border-gold'}`}>{o.label}</button>
      ))}
    </div>
  );
}

function Bubble({ who, name, children }: { who: ChatMessage['sender']; name?: string | null; children: React.ReactNode }) {
  const { t } = useTranslation();
  const mine = who === 'client';
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-sm break-words [&_a]:underline [&_a]:font-semibold ${mine ? 'rounded-br-md bg-espresso text-cream' : who === 'staff' ? 'rounded-bl-md bg-gold/25 text-espresso' : 'rounded-bl-md bg-white text-charcoal shadow-soft'}`}>
        {who === 'staff' && <p className="mb-0.5 text-[11px] font-bold text-gold-dark">{name || t('help.team')}</p>}
        {children}
      </div>
    </motion.div>
  );
}

function Mailbox() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [f, setF] = useState({ kind: 'sugerencia' as FeedbackKind, message: '', name: user?.name || '', contact: user?.email || '', order: '' });
  const [trap, setTrap] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (f.message.trim().length < 5) { setError(t('mailbox.tooShort')); return; }
    setState('busy'); setError(null);
    try {
      await messages.sendFeedback({ kind: f.kind, message: f.message.trim(), name: f.name.trim() || undefined, contact: f.contact.trim() || undefined, order_number: f.order.trim() || undefined, locale: i18n.language, website: trap });
      setState('sent');
    } catch (err) { setError(errorMessage(err)); setState('idle'); }
  }

  if (state === 'sent') {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center" role="status">
        <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', damping: 11 }}><Mascot className="h-20 w-20" /></motion.div>
        <p className="mt-4 font-display text-2xl">{t('mailbox.thanks')}</p>
        <p className="mt-1 text-sm text-charcoal/65">{t(f.contact ? 'mailbox.thanksContact' : 'mailbox.thanksText')}</p>
        <button className="btn-outline btn-sm mt-6" onClick={() => { setF({ ...f, message: '' }); setState('idle'); }}>{t('mailbox.another')}</button>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-5 pt-7">
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('mailbox.kind')}>
        {KINDS.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={f.kind === k} onClick={() => setF({ ...f, kind: k })} className={`rounded-xl border-2 px-1 py-3 text-xs font-semibold transition-colors ${f.kind === k ? 'border-gold bg-gold/15' : 'border-espresso/10 bg-white'}`}>
            <KindIcon kind={k} className="mx-auto mb-1 h-6 w-6 text-gold-dark" />{t(`mailbox.kinds.${k}`)}
          </button>
        ))}
      </div>
      <label className="block"><span className="label">{t('mailbox.message')} *</span>
        <textarea className="input min-h-[110px]" value={f.message} onChange={set('message')} maxLength={2000} placeholder={t(`mailbox.placeholder.${f.kind}`)} required /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className="label">{t('checkout.name')}</span><input className="input" value={f.name} onChange={set('name')} autoComplete="name" maxLength={80} /></label>
        <label className="block"><span className="label">{t('mailbox.order')}</span><input className="input" value={f.order} onChange={set('order')} placeholder="ORD-…" maxLength={30} /></label>
      </div>
      <label className="block"><span className="label">{t('help.contact')}</span><input className="input" value={f.contact} onChange={set('contact')} maxLength={120} /><span className="mt-1 block text-xs text-charcoal/55">{t('mailbox.contactHint')}</span></label>
      <Trap value={trap} onChange={setTrap} />
      {error && <p role="alert" className="text-sm text-rose">{error}</p>}
      <button className="btn-gold w-full" disabled={state === 'busy'}>{state === 'busy' ? t('common.sending') : t('mailbox.send')}</button>
    </form>
  );
}

/** Campo invisible para personas: si llega con texto, lo escribió un robot y el servidor lo ignora. */
function Trap({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={value} onChange={(e) => onChange(e.target.value)} className="absolute -left-[9999px] h-px w-px opacity-0" />;
}

export function KindIcon({ kind, className }: { kind: FeedbackKind; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === 'sugerencia' && <><path d="M9 17h6M10 20h4M12 3a6 6 0 0 0-3.5 10.9c.4.3.5.7.5 1.1h6c0-.4.1-.8.5-1.1A6 6 0 0 0 12 3z" /></>}
      {kind === 'queja' && <><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17h.01" /></>}
      {kind === 'felicitacion' && <path d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.5 4.2 4.2 0 0 1 19.5 10c0 5.600-7.500 10-7.500 10z" />}
    </svg>
  );
}

/** Quien saluda es el granito; en los estilos discretos, el sello de la marca. */
function Mascot({ className }: { className?: string }) {
  const { id } = useTheme();
  return id && THEMES[id].quiet ? <LogoMark className={className} /> : <Bean className={className} />;
}

/** Mascota: un grano de cacao con cara. */
function Bean({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <ellipse cx="24" cy="25" rx="15" ry="19" transform="rotate(18 24 25)" fill="#8a4d29" /><ellipse cx="20" cy="18" rx="5" ry="8" transform="rotate(28 20 18)" fill="#fff" opacity=".18" />
      <circle cx="19" cy="25" r="2.1" fill="#fff6e3" /><circle cx="29" cy="25" r="2.1" fill="#fff6e3" /><path d="M20 31c2 2.600 6 2.600 8 0" fill="none" stroke="#fff6e3" strokeWidth="1.900" strokeLinecap="round" />
    </svg>
  );
}

function Drip() {
  return <svg className="goteo absolute inset-x-0 top-full -mt-3 h-5 w-full text-cream" viewBox="0 0 390 20" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M0 20V9C20 2 34 3 52 9s30 7 52 0 34-6 56 1 34 7 58-1 36-6 56 1 34 6 54-1 38-5 62 2v9z" /></svg>;
}
