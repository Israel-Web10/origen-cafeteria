import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import type { Pending } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCalmMotion } from '../context/ConfigContext';
import { errorMessage } from '../services/api';
import { disablePush, enablePush, pushState, PushState } from '../lib/push';
import { LogoMark } from '../components/Brand';
import { LanguageSwitcher } from '../components/Switchers';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { InstallAppButton } from '../components/InstallApp';
import { AlertsProvider, useAlerts } from './alerts';
import { CommandPalette } from './CommandPalette';
import { Icon } from './icons';
import { Dashboard } from './pages/Dashboard';
import { Orders, OrderDetail } from './pages/Orders';
import { Payments } from './pages/Payments';
import { Taxes } from './pages/Taxes';
import { Messages } from './pages/Messages';
import { MailboxAdmin } from './pages/Mailbox';
import { Products } from './pages/Products';
import { Categories } from './pages/Categories';
import { PromotionsAdmin } from './pages/Promotions';
import { Inventory } from './pages/Inventory';
import { Reports } from './pages/Reports';
import { Customers } from './pages/Customers';
import { Users } from './pages/Users';
import { Images } from './pages/Images';
import { Content } from './pages/Content';
import { SettingsPage } from './pages/Settings';
import { StylesPage } from './pages/Styles';
import { Currencies } from './pages/Currencies';
import { Audit } from './pages/Audit';
import { Architecture } from './pages/Architecture';
import { Presentation } from './pages/Presentation';

type Badge = Exclude<keyof Pending, 'last_order_id'>;
interface Item { to: string; key: string; icon: string; admin?: boolean; end?: boolean; badge?: Badge }
const GROUPS: { key: string; items: Item[] }[] = [
  { key: 'day', items: [
    { to: '/admin', key: 'admin.nav.dashboard', icon: 'dashboard', end: true },
    { to: '/admin/pedidos', key: 'admin.nav.orders', icon: 'orders', badge: 'orders' },
    { to: '/admin/pagos', key: 'admin.nav.payments', icon: 'payments', badge: 'payments' },
    { to: '/admin/mensajes', key: 'admin.nav.messages', icon: 'messages', badge: 'chats' },
    { to: '/admin/buzon', key: 'admin.nav.mailbox', icon: 'mailbox', badge: 'feedback' },
  ] },
  { key: 'shop', items: [
    { to: '/admin/productos', key: 'admin.nav.products', icon: 'products' },
    { to: '/admin/categorias', key: 'admin.nav.categories', icon: 'categories' },
    { to: '/admin/promociones', key: 'admin.nav.promotions', icon: 'promotions' },
    { to: '/admin/inventario', key: 'admin.nav.inventory', icon: 'inventory' },
  ] },
  { key: 'numbers', items: [
    { to: '/admin/impuestos', key: 'admin.nav.taxes', icon: 'taxes' },
    { to: '/admin/reportes', key: 'admin.nav.reports', icon: 'reports' },
    { to: '/admin/clientes', key: 'admin.nav.customers', icon: 'customers' },
    { to: '/admin/monedas', key: 'admin.nav.currencies', icon: 'currencies' },
  ] },
  { key: 'site', items: [
    { to: '/admin/estilos', key: 'admin.nav.styles', icon: 'styles' },
    { to: '/admin/imagenes', key: 'admin.nav.images', icon: 'images' },
    { to: '/admin/contenido', key: 'admin.nav.content', icon: 'content' },
    { to: '/admin/configuracion', key: 'admin.nav.settings', icon: 'settings' },
    { to: '/admin/usuarios', key: 'admin.nav.users', icon: 'users', admin: true },
    { to: '/admin/auditoria', key: 'admin.nav.audit', icon: 'audit', admin: true },
    { to: '/admin/presentacion', key: 'admin.nav.presentation', icon: 'presentation' },
    { to: '/admin/arquitectura', key: 'admin.nav.architecture', icon: 'architecture' },
  ] },
];
const SLIM = 'origen_panel_slim';

export default function AdminApp() {
  return <AlertsProvider><Shell /></AlertsProvider>;
}

function Shell() {
  const { t } = useTranslation();
  const { user, isAdmin, logout } = useAuth();
  const { pending, total } = useAlerts();
  const calm = useCalmMotion();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [slim, setSlim] = useState(() => { try { return localStorage.getItem(SLIM) === '1'; } catch { return false; } });

  const groups = useMemo(() => GROUPS.map((g) => ({ ...g, items: g.items.filter((l) => !l.admin || isAdmin) })), [isAdmin]);
  const pages = useMemo(() => groups.flatMap((g) => g.items.map((l) => ({ id: l.to, label: t(l.key), hint: t(`admin.groups.${g.key}`), icon: l.icon, to: l.to }))), [groups, t]);
  const here = pages.filter((p) => location.pathname === p.to || (p.to !== '/admin' && location.pathname.startsWith(`${p.to}/`)))[0];

  useEffect(() => {
    const keys = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); } };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, []);
  useEffect(() => { setOpen(false); window.scrollTo({ top: 0 }); }, [location.pathname]);

  const toggleSlim = () => setSlim((s) => { try { localStorage.setItem(SLIM, s ? '0' : '1'); } catch { /* sin almacenamiento */ } return !s; });
  const signOut = () => { logout(); navigate('/'); };

  const nav = (id: string, small: boolean) => (
    <nav className="flex flex-col gap-4 p-3" aria-label={t('admin.title')}>
      {groups.map((g) => (
        <div key={g.key}>
          <p className={`px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-gold-light/70 ${small ? 'sr-only' : ''}`}>{t(`admin.groups.${g.key}`)}</p>
          {g.items.map((l) => {
            const count = l.badge ? pending[l.badge] : 0;
            return (
              <NavLink key={l.to} to={l.to} end={l.end} title={small ? t(l.key) : undefined}
                className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${small ? 'justify-center' : ''} ${isActive ? 'text-espresso' : 'text-cream/75 hover:text-cream'}`}>
                {({ isActive }) => (
                  <>
                    {isActive
                      ? <motion.span layoutId={calm ? undefined : `admin-active-${id}`} transition={{ type: 'spring', damping: 30, stiffness: 380 }} className="absolute inset-0 rounded-xl bg-gradient-to-r from-gold to-gold-light" />
                      : <span className="absolute inset-0 rounded-xl bg-cream/0 transition-colors group-hover:bg-cream/10" />}
                    <Icon name={l.icon} className="relative h-5 w-5 transition-transform group-hover:scale-110" />
                    <span className={small ? 'sr-only' : 'relative flex-1 truncate'}>{t(l.key)}</span>
                    {count > 0 && (
                      <motion.span key={count} initial={{ scale: 0.4 }} animate={{ scale: 1 }} className={`${small ? 'absolute right-1 top-0.5' : 'relative'} grid h-5 min-w-5 place-items-center rounded-full bg-rose px-1 text-[11px] font-bold text-cream`}>{count > 99 ? '99+' : count}</motion.span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-cream">
      <aside className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-espresso transition-[width] duration-300 ${slim ? 'w-[76px]' : 'w-64'}`}>
        <Link to="/" title={t('admin.backToShop')} className={`flex items-center gap-2 border-b border-cream/10 py-4 ${slim ? 'justify-center' : 'px-5'}`}>
          <LogoMark className="w-8 h-8" />{!slim && <span className="font-display text-xl text-cream tracking-widest">ORIGEN</span>}
        </Link>
        <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar">{nav('side', slim)}</div>
        <button type="button" onClick={toggleSlim} aria-pressed={slim} className={`flex items-center gap-3 border-t border-cream/10 px-6 py-3.5 text-xs text-cream/60 hover:text-cream ${slim ? 'justify-center' : ''}`}>
          <Icon name="collapse" className={`h-5 w-5 transition-transform ${slim ? 'rotate-180' : ''}`} /><span className={slim ? 'sr-only' : ''}>{t('admin.collapse')}</span>
        </button>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-40 flex h-14 items-center gap-1.5 border-b border-espresso/10 bg-espresso px-3 text-cream lg:h-16 lg:gap-3 lg:bg-cream/90 lg:px-8 lg:text-espresso lg:backdrop-blur-md">
          <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')} className="relative p-2 text-xl lg:hidden">{open ? '×' : '☰'}{!open && total > 0 && <span className="absolute right-0.5 top-1 h-2.5 w-2.5 rounded-full bg-rose" />}</button>
          <p className="min-w-0 flex-1 truncate font-display text-lg">{here?.label ?? t('admin.title')}</p>
          <button type="button" onClick={() => setPalette(true)} className="flex items-center gap-2 rounded-full border border-cream/30 px-2.5 py-2 text-sm lg:border-espresso/15 lg:bg-white lg:px-4" aria-label={t('admin.palette.title')}>
            <Icon name="search" className="h-[18px] w-[18px]" /><span className="hidden text-charcoal/60 lg:inline">{t('admin.palette.short')}</span><kbd className="hidden rounded border border-espresso/15 px-1.5 text-[11px] text-charcoal/50 lg:inline">Ctrl K</kbd>
          </button>
          <Bell />
          <UserMenu onLogout={signOut} />
        </header>

        <AnimatePresence>
          {open && (
            <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.18 }} className="lg:hidden fixed inset-0 top-14 z-30 bg-espresso overflow-y-auto pb-10">
              {nav('phone', false)}
              <div className="px-4 pt-2"><InstallAppButton className="w-full rounded-lg bg-cream/10 px-3 py-3 text-left text-sm font-medium text-cream" /></div>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="p-4 sm:p-6 lg:p-8">
          {user?.demo && <p role="status" className="mb-6 rounded-card border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-espresso">{t('admin.demoBanner')}</p>}
          <motion.div key={location.pathname} initial={calm ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
            <Routes>
              <Route index element={<Dashboard />} />
              <Route path="pedidos" element={<Orders />} />
              <Route path="pedidos/:id" element={<OrderDetail />} />
              <Route path="pagos" element={<Payments />} />
              <Route path="mensajes" element={<Messages />} />
              <Route path="buzon" element={<MailboxAdmin />} />
              <Route path="impuestos" element={<Taxes />} />
              <Route path="productos" element={<Products />} />
              <Route path="categorias" element={<Categories />} />
              <Route path="promociones" element={<PromotionsAdmin />} />
              <Route path="inventario" element={<Inventory />} />
              <Route path="reportes" element={<Reports />} />
              <Route path="clientes" element={<Customers />} />
              <Route path="imagenes" element={<Images />} />
              <Route path="contenido" element={<Content />} />
              <Route path="monedas" element={<Currencies />} />
              <Route path="configuracion" element={<SettingsPage />} />
              <Route path="estilos" element={<StylesPage />} />
              <Route path="presentacion" element={<Presentation />} />
              <Route path="arquitectura" element={<Architecture />} />
              <Route path="usuarios" element={<ProtectedRoute roles={['admin']}><Users /></ProtectedRoute>} />
              <Route path="auditoria" element={<ProtectedRoute roles={['admin']}><Audit /></ProtectedRoute>} />
              <Route path="*" element={<p>{t('notFound.text')}</p>} />
            </Routes>
          </motion.div>
        </main>
      </div>
      <AnimatePresence>{palette && <CommandPalette pages={pages} onClose={() => setPalette(false)} />}</AnimatePresence>
    </div>
  );
}

/** Cierra un menú al pulsar fuera o Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('pointerdown', out);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', out); window.removeEventListener('keydown', esc); };
  }, [open, close]);
  return ref;
}

const pop = { initial: { opacity: 0, y: -8, scale: 0.97 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: -6, scale: 0.98 }, transition: { duration: 0.16 } };

function Bell() {
  const { t } = useTranslation();
  const { notify } = useToast();
  const { pending, total, sound, setSound } = useAlerts();
  const calm = useCalmMotion();
  const [open, setOpen] = useState(false);
  const [push, setPush] = useState<PushState>('off');
  const [busy, setBusy] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  useEffect(() => { if (open) pushState().then(setPush).catch(() => {}); }, [open]);

  async function togglePush() {
    setBusy(true);
    try {
      const next = await (push === 'on' ? disablePush() : enablePush());
      setPush(next);
      notify(t(`admin.alerts.push.${next}`), next === 'on' ? 'success' : 'info');
    } catch (e) { notify(errorMessage(e), 'error'); } finally { setBusy(false); }
  }
  const rows = ([['orders', '/admin/pedidos', 'orders'], ['payments', '/admin/pagos', 'payments'], ['chats', '/admin/mensajes', 'messages'], ['feedback', '/admin/buzon', 'mailbox']] as const).filter(([k]) => pending[k] > 0);

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t('admin.alerts.open', { count: total })} className="relative grid h-10 w-10 place-items-center rounded-full hover:bg-gold/20">
        <motion.span key={total} animate={calm || !total ? undefined : { rotate: [0, -16, 13, -9, 5, 0] }} transition={{ duration: 0.7 }} style={{ transformOrigin: '50% 10%' }}><Icon name="bell" className="h-6 w-6" /></motion.span>
        {total > 0 && <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-rose px-1 text-[11px] font-bold text-cream">{total > 99 ? '99+' : total}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div {...pop} className="absolute right-0 top-12 z-50 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-espresso/10 bg-white p-3 text-espresso shadow-lift">
            <p className="px-2 pb-2 font-display text-lg">{t('admin.alerts.title')}</p>
            {rows.length === 0 && <p className="px-2 pb-3 text-sm text-charcoal/60">{t('admin.alerts.none')}</p>}
            {rows.map(([k, to, icon]) => (
              <Link key={k} to={to} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm hover:bg-almond/50"><Icon name={icon} className="h-5 w-5 text-gold-dark" /><span className="flex-1">{t(`admin.alerts.${k}`, { count: pending[k] })}</span>→</Link>
            ))}
            <div className="mt-2 grid gap-1 border-t border-espresso/10 pt-2 text-sm">
              <button type="button" onClick={() => setSound(!sound)} aria-pressed={sound} className="flex items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-almond/50"><Icon name={sound ? 'sound' : 'mute'} className="h-5 w-5" />{t(sound ? 'admin.alerts.soundOn' : 'admin.alerts.soundOff')}</button>
              <button type="button" disabled={busy || push === 'unsupported' || push === 'blocked'} onClick={togglePush} aria-pressed={push === 'on'} className="flex items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-almond/50 disabled:opacity-60"><Icon name="phone" className="h-5 w-5" /><span>{t(`admin.alerts.pushLabel.${push}`)}</span></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function UserMenu({ onLogout }: { onLogout: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t('nav.profile')} className="grid h-9 w-9 place-items-center rounded-full bg-gold font-display text-base font-semibold text-espresso">{user?.name?.[0]?.toUpperCase()}</button>
      <AnimatePresence>
        {open && (
          <motion.div {...pop} className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-espresso/10 bg-white p-3 text-sm text-espresso shadow-lift">
            <p className="truncate px-2 font-semibold">{user?.name}</p>
            <p className="px-2 pb-2 text-xs text-charcoal/60">{t(`roles.${user?.role}`)}</p>
            <Link to="/perfil" className="block rounded-lg px-2 py-2 hover:bg-almond/50">{t('admin.profileSecurity')}</Link>
            <Link to="/" className="block rounded-lg px-2 py-2 hover:bg-almond/50">{t('admin.backToShop')}</Link>
            <InstallAppButton className="w-full rounded-lg px-2 py-2 text-left hover:bg-almond/50" />
            <div className="mt-2 flex items-center justify-between border-t border-espresso/10 pt-3"><LanguageSwitcher /><button className="btn-ghost btn-sm" onClick={onLogout}>{t('nav.logout')}</button></div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
