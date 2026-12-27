import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import type { Feedback, FeedbackKind, FeedbackStatus } from '../../types';
import * as messages from '../../services/messageService';
import { errorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfig } from '../../context/ConfigContext';
import { formatDate } from '../../lib/format';
import { KindIcon } from '../../components/HelpWidget';
import { PageHeader } from '../ui';
import { useAlerts } from '../alerts';

const KINDS: FeedbackKind[] = ['queja', 'sugerencia', 'felicitacion'];
const STATUSES: FeedbackStatus[] = ['nuevo', 'en_proceso', 'resuelto'];
const EDGE: Record<FeedbackKind, string> = { queja: 'border-l-rose', sugerencia: 'border-l-gold', felicitacion: 'border-l-olive' };

export function MailboxAdmin() {
  const { t } = useTranslation();
  const [search] = useSearchParams();
  const focus = Number(search.get('ver')) || null;
  const [kind, setKind] = useState<FeedbackKind | undefined>();
  const [status, setStatus] = useState<FeedbackStatus | undefined>(focus ? undefined : 'nuevo');
  const [items, setItems] = useState<Feedback[] | null>(null);
  const load = useCallback(() => { messages.listFeedback({ kind, status }).then((r) => setItems(r.feedback)).catch(() => setItems([])); }, [kind, status]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="max-w-4xl">
      <PageHeader title={t('admin.nav.mailbox')} subtitle={t('admin.mailbox.subtitle')} />
      <div className="mb-5 flex flex-wrap gap-2">
        {[undefined, ...STATUSES].map((s) => <button key={s ?? 'all'} onClick={() => setStatus(s)} className={`chip ${status === s ? 'chip-on' : 'chip-off'}`}>{s ? t(`admin.mailbox.status.${s}`) : t('menu.all')}</button>)}
        <span className="mx-1 hidden w-px bg-espresso/15 sm:block" />
        {KINDS.map((k) => <button key={k} onClick={() => setKind(kind === k ? undefined : k)} aria-pressed={kind === k} className={`chip inline-flex items-center gap-1.5 ${kind === k ? 'chip-on' : 'chip-off'}`}><KindIcon kind={k} className="h-4 w-4" />{t(`mailbox.kinds.${k}`)}</button>)}
      </div>
      {items?.length === 0 && <p className="card p-10 text-center text-charcoal/60">{t('admin.mailbox.empty')}</p>}
      <ul className="space-y-3"><AnimatePresence initial={false}>{items?.map((f) => <Note key={f.id} item={f} focus={focus === f.id} onSaved={load} />)}</AnimatePresence></ul>
    </div>
  );
}

function Note({ item, focus, onSaved }: { item: Feedback; focus: boolean; onSaved: () => void }) {
  const { t, i18n } = useTranslation();
  const { notify } = useToast();
  const { settings } = useConfig();
  const { refresh } = useAlerts();
  const [note, setNote] = useState(item.staff_note || '');
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => { if (focus) ref.current?.scrollIntoView({ block: 'center' }); }, [focus]);
  const save = async (status: FeedbackStatus) => {
    try { await messages.updateFeedback(item.id, { status, staff_note: note.trim() }); notify(t('common.saved'), 'success'); onSaved(); refresh(); }
    catch (e) { notify(errorMessage(e), 'error'); }
  };
  const link = item.contact ? (item.contact.includes('@') ? `mailto:${item.contact}` : `https://wa.me/${item.contact.replace(/\D/g, '')}`) : null;

  return (
    <motion.li ref={ref} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 60 }} className={`card border-l-4 p-5 ${EDGE[item.kind]} ${focus ? 'ring-2 ring-gold' : ''}`}>
      <div className="flex flex-wrap items-center gap-2 text-xs text-charcoal/60">
        <span className="badge inline-flex items-center gap-1 bg-almond text-espresso"><KindIcon kind={item.kind} className="h-3.5 w-3.5" />{t(`mailbox.kinds.${item.kind}`)}</span>
        <span>{formatDate(item.created_at, i18n.language, { dateStyle: 'medium', timeStyle: 'short' }, settings.timezone)}</span>
        {item.order_number && <span className="font-mono">{item.order_number}</span>}
        <span className="ml-auto font-semibold">{t(`admin.mailbox.status.${item.status}`)}</span>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-espresso">{item.message}</p>
      <p className="mt-2 text-sm text-charcoal/65">— {item.name || t('admin.mailbox.anonymous')}{link && <> · <a href={link} className="underline" target="_blank" rel="noopener noreferrer">{item.contact}</a></>}</p>
      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label className="min-w-[220px] flex-1"><span className="label">{t('admin.mailbox.note')}</span><input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder={t('admin.mailbox.notePlaceholder')} /></label>
        {item.status !== 'en_proceso' && <button className="btn-outline btn-sm" onClick={() => save('en_proceso')}>{t('admin.mailbox.start')}</button>}
        {item.status !== 'resuelto' && <button className="btn-primary btn-sm" onClick={() => save('resuelto')}>{t('admin.mailbox.solve')}</button>}
        {item.status !== 'nuevo' && note.trim() !== (item.staff_note || '') && <button className="btn-ghost btn-sm" onClick={() => save(item.status)}>{t('common.save')}</button>}
      </div>
      {item.handled_by_name && <p className="mt-2 text-xs text-charcoal/50">{t('admin.mailbox.by', { name: item.handled_by_name })}</p>}
    </motion.li>
  );
}
