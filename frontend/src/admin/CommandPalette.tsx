import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import type { Order, Product } from '../types';
import { listOrders } from '../services/orderService';
import { listProducts } from '../services/catalogService';
import { formatMoney } from '../lib/format';
import { Icon } from './icons';

interface Item { id: string; label: string; hint?: string; icon: string; to: string }
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Buscador rápido (Ctrl + K): páginas del panel, pedidos y productos. */
export function CommandPalette({ pages, onClose }: { pages: Item[]; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => { listProducts({ include_inactive: true, limit: 200 }).then(setProducts).catch(() => {}); }, []);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setOrders([]); return; }
    let alive = true;
    const id = setTimeout(() => listOrders({ search: term, limit: 5 }).then((r) => alive && setOrders(r.orders)).catch(() => {}), 250);
    return () => { alive = false; clearTimeout(id); };
  }, [q]);

  const items = useMemo<Item[]>(() => {
    const term = plain(q.trim());
    const hit = (s: string) => plain(s).includes(term);
    return [
      ...pages.filter((p) => !term || hit(p.label)),
      ...orders.map((o) => ({ id: `o${o.id}`, label: `${o.order_number} · ${o.customer_name}`, hint: formatMoney(o.total_cents, o.currency_code, i18n.language), icon: 'orders', to: `/admin/pedidos/${o.id}` })),
      ...(term.length > 1 ? products.filter((p) => hit(p.name)).slice(0, 5).map((p) => ({ id: `p${p.id}`, label: p.name, hint: p.category_name, icon: 'products', to: `/admin/productos?buscar=${encodeURIComponent(p.name)}` })) : []),
    ];
  }, [q, pages, orders, products, i18n.language]);
  useEffect(() => setAt(0), [q]);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [at]);

  const go = (item?: Item) => { if (!item) return; onClose(); navigate(item.to); };
  function keys(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(i + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); go(items[at]); }
    else if (e.key === 'Escape') onClose();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[85] bg-espresso/50 backdrop-blur-sm p-4 pt-[12vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div role="dialog" aria-modal="true" aria-label={t('admin.palette.title')} initial={{ y: -16, scale: 0.97 }} animate={{ y: 0, scale: 1 }} className="mx-auto max-w-xl overflow-hidden rounded-2xl bg-cream shadow-lift">
        <div className="flex items-center gap-3 border-b border-espresso/10 px-4">
          <Icon name="search" className="h-5 w-5 text-charcoal/50" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={keys} role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={items[at] ? `pal-${items[at].id}` : undefined}
            placeholder={t('admin.palette.placeholder')} className="w-full bg-transparent py-4 text-base outline-none" />
          <kbd className="rounded border border-espresso/15 px-1.5 text-[11px] text-charcoal/50">Esc</kbd>
        </div>
        <ul id="palette-list" ref={list} role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {items.length === 0 && <li className="px-3 py-8 text-center text-sm text-charcoal/55">{t('admin.palette.empty')}</li>}
          {items.map((it, i) => (
            <li key={it.id} id={`pal-${it.id}`} role="option" aria-selected={i === at} onMouseMove={() => setAt(i)} onClick={() => go(it)}
              className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${i === at ? 'bg-gold/20 text-espresso' : ''}`}>
              <Icon name={it.icon} className="h-5 w-5 text-gold-dark" /><span className="flex-1 truncate">{it.label}</span>{it.hint && <span className="text-xs text-charcoal/55">{it.hint}</span>}
            </li>
          ))}
        </ul>
      </motion.div>
    </motion.div>
  );
}
