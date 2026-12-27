// Piezas visuales del panel del gerente (SVG propio, sin librerías de gráficos).
// Cada gráfico tiene título accesible y su tabla de datos para lectores de pantalla.
import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { listOrders } from '../services/orderService';
import { listPayments } from '../services/paymentService';
import { formatDate, formatNumber } from '../lib/format';
import type { Order } from '../types';
import { useConfig } from '../context/ConfigContext';
import { useToast } from '../context/ToastContext';
import { updateSettings } from '../services/contentService';
import { errorMessage } from '../services/api';
import { orderingState } from '../lib/hours';

/** Línea mínima para tarjetas: solo la forma de la serie, sin ejes. */
export function Sparkline({ values, className = '', stroke = 'rgb(var(--c-gold-dark))', fill = 'rgb(var(--c-gold) / 0.18)' }: {
  values: number[]; className?: string; stroke?: string; fill?: string;
}) {
  if (values.length < 2) return null;
  const W = 120;
  const H = 32;
  const max = Math.max(...values, 1);
  const x = (i: number) => (i * W) / (values.length - 1);
  const y = (v: number) => H - 2 - (v / max) * (H - 4);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={className} aria-hidden>
      <path d={`${line} L${W},${H} L0,${H} Z`} fill={fill} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Anillo de avance: cuánto se lleva vendido frente a una referencia (100 % = igual que la referencia). */
export function Ring({ ratio, label, size = 132 }: { ratio: number | null; label: string; size?: number }) {
  const { i18n } = useTranslation();
  const r = 52;
  const c = 2 * Math.PI * r;
  const shown = ratio === null ? 0 : Math.min(ratio, 1.5) / 1.5; // el anillo completo = 150 %
  const ahead = ratio !== null && ratio >= 1;
  return (
    <figure className="flex flex-col items-center text-center" style={{ width: size }}>
      <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={`${label}: ${ratio === null ? '—' : `${Math.round(ratio * 100)} %`}`}>
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgb(var(--c-cream) / 0.12)" strokeWidth="10" />
        {/* marca del 100 % */}
        <line x1="60" y1="8" x2="60" y2="18" stroke="rgb(var(--c-cream) / 0.35)" strokeWidth="2" transform={`rotate(${(1 / 1.5) * 360} 60 60)`} />
        <circle cx="60" cy="60" r={r} fill="none" stroke={ahead ? 'rgb(var(--c-gold-light))' : 'rgb(var(--c-gold))'} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={`${c * shown} ${c}`} transform="rotate(-90 60 60)" className="transition-[stroke-dasharray] duration-700" />
        <text x="60" y="58" textAnchor="middle" fontSize="24" fontWeight="600" fill="rgb(var(--c-cream))" className="font-display">
          {ratio === null ? '—' : `${formatNumber(Math.round(ratio * 100), i18n.language)}%`}
        </text>
        <text x="60" y="78" textAnchor="middle" fontSize="9.5" fill="rgb(var(--c-cream) / 0.65)">{ahead ? '▲' : ratio === null ? '' : '▼'}</text>
      </svg>
      <figcaption className="text-[11px] text-cream/65 mt-1 leading-snug">{label}</figcaption>
    </figure>
  );
}

type Cell = { dow: number; hour: number; orders: number; revenue_cents: number };

/** Mapa de calor día × hora con totales al margen: dónde se concentra la demanda. */
export function Heatmap({ cells, dayNames, fromHour = 6, toHour = 23, title }: {
  cells: Cell[]; dayNames: string[]; fromHour?: number; toHour?: number; title: string;
}) {
  const id = useId();
  const [hover, setHover] = useState<Cell | null>(null);
  const { t, i18n } = useTranslation();
  const hours = Array.from({ length: toHour - fromHour + 1 }, (_, i) => fromHour + i);
  const get = (dow: number, hour: number) => cells.find((c) => c.dow === dow && c.hour === hour)?.orders ?? 0;
  const max = Math.max(1, ...cells.map((c) => c.orders));
  const byHour = hours.map((h) => cells.filter((c) => c.hour === h).reduce((s, c) => s + c.orders, 0));
  const byDay = [1, 2, 3, 4, 5, 6, 7].map((d) => cells.filter((c) => c.dow === d).reduce((s, c) => s + c.orders, 0));
  const maxHour = Math.max(1, ...byHour);
  const maxDay = Math.max(1, ...byDay);
  const CW = 30; const CH = 24; const L = 44; const T = 34;
  const W = L + hours.length * CW + 56;
  const H = T + 7 * CH + 22;
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-labelledby={`${id}-t`} onMouseLeave={() => setHover(null)}>
        <title id={`${id}-t`}>{title}</title>
        {/* totales por hora (arriba) */}
        {hours.map((h, i) => (
          <rect key={`h${h}`} x={L + i * CW + 4} y={T - 6 - (byHour[i] / maxHour) * 24} width={CW - 8} height={(byHour[i] / maxHour) * 24} rx="2" fill="rgb(var(--c-espresso) / 0.18)" />
        ))}
        {[1, 2, 3, 4, 5, 6, 7].map((d, row) => (
          <g key={d}>
            <text x={L - 8} y={T + row * CH + CH / 2 + 4} textAnchor="end" fontSize="10" fill="rgb(var(--c-charcoal) / 0.7)">{dayNames[d].slice(0, 3)}</text>
            {hours.map((h, col) => {
              const v = get(d, h);
              const a = v / max;
              return (
                <rect key={h} x={L + col * CW + 1.5} y={T + row * CH + 1.5} width={CW - 3} height={CH - 3} rx="4"
                  fill={v ? `rgb(var(--c-gold-dark) / ${(0.12 + a * 0.88).toFixed(3)})` : 'rgb(var(--c-espresso) / 0.04)'}
                  stroke={hover && hover.dow === d && hover.hour === h ? 'rgb(var(--c-espresso))' : 'none'} strokeWidth="1.5"
                  onMouseEnter={() => setHover({ dow: d, hour: h, orders: v, revenue_cents: 0 })}>
                  <title>{`${dayNames[d]} ${h}:00 — ${v}`}</title>
                </rect>
              );
            })}
            {/* total por día (derecha) */}
            <rect x={L + hours.length * CW + 8} y={T + row * CH + 6} width={(byDay[row] / maxDay) * 40} height={CH - 12} rx="2" fill="rgb(var(--c-espresso) / 0.18)" />
          </g>
        ))}
        {hours.map((h, i) => (i % 2 === 0 ? <text key={`l${h}`} x={L + i * CW + CW / 2} y={H - 6} textAnchor="middle" fontSize="9.5" fill="rgb(var(--c-charcoal) / 0.6)">{h}h</text> : null))}
      </svg>
      <figcaption className="text-xs text-charcoal/60 mt-1 min-h-[1rem]">
        {hover ? t('admin.dash.heatmap.cell', { day: dayNames[hover.dow], hour: hover.hour, count: hover.orders, orders: formatNumber(hover.orders, i18n.language) }) : t('admin.dash.heatmap.hint')}
      </figcaption>
      {/* La tabla va DENTRO de un div sr-only: una <table> ignora width:1px y desbordaba la página en el celular */}
      <div className="sr-only">
        <table>
          <caption>{title}</caption>
          <thead><tr><th>{t('admin.dash.heatmap.day')}</th>{hours.map((h) => <th key={h}>{h}h</th>)}</tr></thead>
          <tbody>{[1, 2, 3, 4, 5, 6, 7].map((d) => <tr key={d}><th scope="row">{dayNames[d]}</th>{hours.map((h) => <td key={h}>{get(d, h)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </figure>
  );
}

const DONUT = ['--c-espresso', '--c-gold-dark', '--c-gold', '--c-olive', '--c-gold-light', '--c-rose', '--c-almond'];

/** Participación de cada categoría en las ventas del periodo. */
export function Donut({ items, format, title }: { items: { label: string; value: number }[]; format: (v: number) => string; title: string }) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const total = items.reduce((s, i) => s + i.value, 0);
  const r = 46;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const shown = active !== null ? items[active] : null;
  return (
    <figure className="flex flex-col sm:flex-row items-center gap-5">
      <svg viewBox="0 0 120 120" className="w-40 h-40 shrink-0" role="img" aria-labelledby={`${id}-t`}>
        <title id={`${id}-t`}>{title}</title>
        {total > 0 ? items.map((it, i) => {
          const len = (it.value / total) * c;
          const el = (
            <circle key={i} cx="60" cy="60" r={r} fill="none" stroke={`rgb(var(${DONUT[i % DONUT.length]}))`} strokeWidth={active === i ? 18 : 14}
              strokeDasharray={`${Math.max(0, len - 1.5)} ${c}`} strokeDashoffset={-offset} transform="rotate(-90 60 60)"
              onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} className="transition-[stroke-width] duration-200 cursor-default" />
          );
          offset += len;
          return el;
        }) : <circle cx="60" cy="60" r={r} fill="none" stroke="rgb(var(--c-espresso) / 0.08)" strokeWidth="14" />}
        <text x="60" y="57" textAnchor="middle" fontSize="9" fill="rgb(var(--c-charcoal) / 0.6)">{shown ? shown.label.slice(0, 16) : 'Total'}</text>
        <text x="60" y="72" textAnchor="middle" fontSize="12" fontWeight="600" fill="rgb(var(--c-espresso))">{format(shown ? shown.value : total)}</text>
      </svg>
      <ul className="w-full space-y-1.5 text-sm">
        {items.map((it, i) => (
          <li key={i} className={`flex items-center gap-2 rounded-md px-1 ${active === i ? 'bg-almond/50' : ''}`} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}>
            <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: `rgb(var(${DONUT[i % DONUT.length]}))` }} aria-hidden />
            <span className="flex-1 truncate">{it.label}</span>
            <span className="text-charcoal/60 tabular-nums">{total ? Math.round((it.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** Lo que pasa en el local en este momento: pedidos esperando y pagos por revisar. Se actualiza cada 30 s. */
export function LiveNow() {
  const { t, i18n } = useTranslation();
  const { settings, reload } = useConfig();
  const { notify } = useToast();
  const ordering = orderingState(settings);
  const [switching, setSwitching] = useState(false);

  async function toggleOrders() {
    const pause = settings.orders_enabled !== 'false';
    setSwitching(true);
    try {
      await updateSettings({ orders_enabled: pause ? 'false' : 'true' });
      await reload();
      notify(t(pause ? 'admin.dash.live.pausedNow' : 'admin.dash.live.resumedNow'), 'success');
    } catch (e) { notify(errorMessage(e), 'error'); } finally { setSwitching(false); }
  }
  const [pending, setPending] = useState<{ total: number; latest: Order[] } | null>(null);
  const [toVerify, setToVerify] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (document.visibilityState !== 'visible') return;
      listOrders({ status: 'pendiente', limit: 3 }).then((r) => alive && setPending({ total: r.total, latest: r.orders })).catch(() => {});
      listPayments({ status: 'en_verificacion', limit: 1 }).then((r) => alive && setToVerify(r.total)).catch(() => {});
    };
    load();
    const id = setInterval(load, 30_000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  return (
    <section className="rounded-card bg-white/80 border border-espresso/5 shadow-soft p-5 flex flex-col" aria-labelledby="live-title">
      <div className="flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5" aria-hidden>
          <span className="absolute inline-flex h-full w-full rounded-full bg-olive/60 animate-ping motion-reduce:animate-none" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-olive" />
        </span>
        <h2 id="live-title" className="text-lg">{t('admin.dash.live.title')}</h2>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-espresso/10 px-3 py-2">
        <span className="text-sm">
          {t('admin.dash.live.online')}{' '}
          <strong className={ordering.accepting ? 'text-olive' : 'text-rose'}>
            {ordering.accepting ? t('admin.dash.live.accepting') : t(ordering.reason === 'paused' ? 'admin.dash.live.paused' : 'admin.dash.live.closed')}
          </strong>
        </span>
        <button type="button" className={settings.orders_enabled === 'false' ? 'btn-gold btn-sm' : 'btn-ghost btn-sm'} onClick={toggleOrders} disabled={switching}>
          {settings.orders_enabled === 'false' ? t('admin.dash.live.resume') : t('admin.dash.live.pause')}
        </button>
      </div>
      <dl className="grid grid-cols-2 gap-3 mt-4">
        <div className="rounded-xl bg-almond/40 p-3">
          <dt className="text-xs text-charcoal/60">{t('admin.dash.live.pending')}</dt>
          <dd className="font-display text-3xl text-espresso tabular-nums">{pending ? formatNumber(pending.total, i18n.language) : '…'}</dd>
        </div>
        <div className="rounded-xl bg-almond/40 p-3">
          <dt className="text-xs text-charcoal/60">{t('admin.dash.live.verify')}</dt>
          <dd className={`font-display text-3xl tabular-nums ${toVerify ? 'text-rose' : 'text-espresso'}`}>{toVerify === null ? '…' : formatNumber(toVerify, i18n.language)}</dd>
        </div>
      </dl>
      <ul className="mt-3 space-y-1.5 text-sm flex-1">
        {pending && pending.latest.length === 0 && <li className="text-charcoal/55">{t('admin.dash.live.none')}</li>}
        {pending?.latest.map((o) => (
          <li key={o.id} className="flex justify-between gap-2">
            <Link to={`/admin/pedidos/${o.id}`} className="truncate hover:underline">{o.order_number} · {o.customer_name}</Link>
            <span className="text-charcoal/55 shrink-0">{formatDate(o.created_at, i18n.language, { timeStyle: 'short' })}</span>
          </li>
        ))}
      </ul>
      <Link to="/admin/pedidos" className="btn-outline btn-sm mt-4 self-start">{t('admin.dash.live.viewOrders')}</Link>
    </section>
  );
}
