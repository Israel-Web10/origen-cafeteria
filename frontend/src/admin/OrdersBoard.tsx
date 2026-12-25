import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import type { Order, OrderStatus } from '../types';
import { ORDER_TRANSITIONS } from '../types';
import { changeStatus, listOrders } from '../services/orderService';
import { errorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatMoney, timeAgo } from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import { PaymentIcon } from '../components/PaymentIcon';
import { useAlerts } from './alerts';
import { Icon } from './icons';

const COLUMNS: OrderStatus[] = ['pendiente', 'confirmado', 'en_preparacion', 'listo', 'en_camino'];
const LATE_MIN: Partial<Record<OrderStatus, number>> = { pendiente: 10, confirmado: 20, en_preparacion: 40, listo: 60 };
const nextOf = (o: Order) => ORDER_TRANSITIONS[o.status].filter((s) => s !== 'cancelado' && (s !== 'en_camino' || o.delivery_type === 'delivery') && !(o.status === 'listo' && o.delivery_type === 'delivery' && s === 'entregado'));

/** Tablero de pedidos: se arrastra la tarjeta a la columna siguiente (o se usa su botón, también en el celular). */
export function OrdersBoard() {
  const { t, i18n } = useTranslation();
  const { notify } = useToast();
  const { pending, refresh } = useAlerts();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [drag, setDrag] = useState<Order | null>(null);
  const [over, setOver] = useState<OrderStatus | null>(null);

  const load = useCallback(() => {
    if (document.visibilityState !== 'visible') return;
    Promise.all(COLUMNS.map((status) => listOrders({ status, limit: 40 }))).then((r) => setOrders(r.flatMap((x) => x.orders))).catch(() => setOrders((o) => o ?? []));
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(load, 20000);
    document.addEventListener('visibilitychange', load);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', load); };
  }, [load, pending.last_order_id]);

  const can = (o: Order | null, s: OrderStatus) => !!o && ORDER_TRANSITIONS[o.status].includes(s) && s !== 'cancelado' && (s !== 'en_camino' || o.delivery_type === 'delivery');
  async function move(o: Order, status: OrderStatus) {
    const before = orders;
    // Se mueve al instante; si el servidor no lo acepta, vuelve a su sitio
    setOrders((list) => (list ?? []).map((x) => (x.id === o.id ? { ...x, status } : x)));
    try { await changeStatus(o.id, status); notify(t('admin.board.moved', { number: o.order_number, status: t(`status.${status}`) }), 'success'); refresh(); load(); }
    catch (e) { setOrders(before); notify(errorMessage(e), 'error'); }
  }

  if (!orders) return <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-64" />)}</div>;
  const zones: OrderStatus[] = [...COLUMNS, 'entregado'];
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
      <div className="flex gap-3">
        {zones.map((col) => {
          const list = orders.filter((o) => o.status === col);
          const target = can(drag, col);
          return (
            <section key={col} aria-label={t(`status.${col}`)}
              onDragOver={(e) => { if (target) { e.preventDefault(); setOver(col); } }} onDragLeave={() => setOver((o) => (o === col ? null : o))}
              onDrop={(e) => { e.preventDefault(); const o = drag; setDrag(null); setOver(null); if (o && target) move(o, col); }}
              className={`flex w-[78vw] max-w-[270px] shrink-0 flex-col lg:w-auto lg:min-w-[205px] lg:max-w-none lg:flex-1 rounded-2xl border-2 p-3 transition-colors ${over === col ? 'border-gold bg-gold/20' : target ? 'border-dashed border-gold/60 bg-gold/5' : 'border-transparent bg-almond/40'} ${drag && !target && drag.status !== col ? 'opacity-50' : ''}`}>
              <h2 className="mb-3 flex items-center justify-between px-1 font-body text-sm font-bold">{t(`status.${col}`)}{col !== 'entregado' && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-white px-1.5 text-xs">{list.length}</span>}</h2>
              <div className="flex max-h-[62vh] min-h-[120px] flex-1 flex-col gap-2.5 overflow-y-auto">
                {col === 'entregado' && <p className="grid flex-1 place-items-center rounded-xl border border-dashed border-espresso/15 p-4 text-center text-xs text-charcoal/55">{t('admin.board.dropDone')}</p>}
                <AnimatePresence initial={false}>
                  {col !== 'entregado' && list.map((o) => {
                    const minutes = (Date.now() - new Date(o.created_at).getTime()) / 60000;
                    const late = minutes > (LATE_MIN[o.status] ?? Infinity);
                    return (
                      <motion.div key={o.id} layout layoutId={`order-${o.id}`} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
                        <article draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', o.order_number); setDrag(o); }} onDragEnd={() => { setDrag(null); setOver(null); }}
                          className={`cursor-grab rounded-xl border-l-4 bg-white p-3 text-sm shadow-soft active:cursor-grabbing ${late ? 'border-l-rose' : 'border-l-gold'} ${drag?.id === o.id ? 'opacity-40' : ''}`}>
                          <div className="flex items-center justify-between gap-2"><Link to={`/admin/pedidos/${o.id}`} className="font-mono text-xs font-semibold underline-offset-2 hover:underline">{o.order_number}</Link><span className={`text-[11px] ${late ? 'font-bold text-rose' : 'text-charcoal/50'}`}>{timeAgo(o.created_at, i18n.language)}</span></div>
                          <p className="mt-1.5 truncate font-semibold">{o.customer_name}</p>
                          <p className="mt-1 flex items-center gap-2 text-xs text-charcoal/65"><Icon name={o.delivery_type === 'delivery' ? 'inventory' : 'store'} className="h-4 w-4" />{t(o.delivery_type === 'delivery' ? 'checkout.deliveryOpt' : 'checkout.pickup')}</p>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5"><span className="flex items-center gap-1.5 font-mono font-semibold"><PaymentIcon type={o.payment_method_type} className="h-4 w-4 text-gold-dark" />{formatMoney(o.total_cents, o.currency_code, i18n.language)}</span><StatusBadge payment={o.payment_status} /></div>
                          {nextOf(o)[0] && <button type="button" onClick={() => move(o, nextOf(o)[0])} className="btn-primary btn-sm mt-3 w-full">{t(`status.${nextOf(o)[0]}`)} →</button>}
                        </article>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
