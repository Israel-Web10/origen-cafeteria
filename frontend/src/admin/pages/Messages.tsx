import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import type { ChatMessage, ChatStatus, ChatThread } from '../../types';
import * as messages from '../../services/messageService';
import { errorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { timeAgo } from '../../lib/format';
import { inline } from '../../components/Markdown';
import { PageHeader } from '../ui';
import { useAlerts } from '../alerts';

const FILTERS = ['open', 'waiting', 'staff', 'bot', 'closed'] as const;
const TONE: Record<ChatStatus, string> = { bot: 'bg-espresso/10 text-espresso', waiting: 'bg-rose text-cream', staff: 'bg-olive/15 text-olive', closed: 'bg-espresso/5 text-charcoal/50' };

export function Messages() {
  const { t, i18n } = useTranslation();
  const { notify } = useToast();
  const { refresh } = useAlerts();
  const [search, setSearch] = useSearchParams();
  const selected = Number(search.get('chat')) || null;
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('open');
  const [chats, setChats] = useState<ChatThread[] | null>(null);

  const load = useCallback(() => {
    if (document.visibilityState !== 'visible') return;
    messages.listChats({ status: filter, limit: 50 }).then((r) => setChats(r.chats)).catch(() => setChats((c) => c ?? []));
  }, [filter]);
  useEffect(() => { load(); const id = setInterval(load, 6000); return () => clearInterval(id); }, [load]);
  const pick = (id: number | null) => setSearch(id ? { chat: String(id) } : {}, { replace: true });

  return (
    <div>
      <PageHeader title={t('admin.nav.messages')} subtitle={t('admin.messages.subtitle')} />
      <div className="grid gap-4 lg:grid-cols-[340px_1fr] lg:h-[calc(100vh-15rem)] lg:min-h-[480px]">
        <section className={`card flex flex-col overflow-hidden ${selected ? 'hidden lg:flex' : ''}`} aria-label={t('admin.messages.list')}>
          <div className="flex gap-1.5 overflow-x-auto border-b border-espresso/10 p-3 no-scrollbar">
            {FILTERS.map((f) => <button key={f} onClick={() => setFilter(f)} className={`chip !px-3 !py-1 text-xs whitespace-nowrap ${filter === f ? 'chip-on' : 'chip-off'}`}>{t(`admin.messages.filters.${f}`)}</button>)}
          </div>
          <ul className="flex-1 divide-y divide-espresso/5 overflow-y-auto">
            {chats === null && <li className="p-4"><div className="skeleton h-14" /></li>}
            {chats?.length === 0 && <li className="p-8 text-center text-sm text-charcoal/55">{t('admin.messages.empty')}</li>}
            {chats?.map((c) => (
              <li key={c.id}>
                <button onClick={() => pick(c.id)} className={`w-full px-4 py-3 text-left transition-colors ${selected === c.id ? 'bg-gold/15' : 'hover:bg-almond/40'}`}>
                  <span className="flex items-center gap-2">
                    <strong className="flex-1 truncate text-sm">{c.name || t('admin.messages.visitor', { id: c.id })}</strong>
                    <span className="text-[11px] text-charcoal/50">{timeAgo(c.last_message_at, i18n.language)}</span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-2">
                    <span className="flex-1 truncate text-xs text-charcoal/65">{c.last_sender === 'staff' ? '↩ ' : ''}{c.last_body}</span>
                    {c.staff_unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-rose px-1 text-[11px] font-bold text-cream">{c.staff_unread}</span>}
                  </span>
                  <span className={`badge mt-1.5 ${TONE[c.status]}`}>{t(`admin.messages.status.${c.status}`)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        {selected
          ? <Thread key={selected} id={selected} onBack={() => pick(null)} onChange={() => { load(); refresh(); }} onError={(e) => { notify(errorMessage(e), 'error'); }} />
          : <section className="card hidden place-items-center p-10 text-center text-sm text-charcoal/55 lg:grid">{t('admin.messages.pick')}</section>}
      </div>
    </div>
  );
}

function Thread({ id, onBack, onChange, onError }: { id: number; onBack: () => void; onChange: () => void; onError: (e: unknown) => void }) {
  const { t, i18n } = useTranslation();
  const [chat, setChat] = useState<ChatThread | null>(null);
  const [list, setList] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const last = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  const change = useRef(onChange);
  change.current = onChange;

  const add = useCallback((items: ChatMessage[]) => {
    if (!items.length) return;
    last.current = Math.max(last.current, ...items.map((m) => m.id));
    setList((prev) => [...prev.filter((m) => !items.some((n) => n.id === m.id)), ...items].sort((a, b) => a.id - b.id));
  }, []);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.visibilityState !== 'visible') return;
      const first = last.current === 0;
      try {
        const r = await messages.openChat(id, last.current);
        if (!alive) return;
        setChat(r.chat);
        add(r.messages);
        if (first || r.messages.some((m) => m.sender === 'client')) change.current(); // al abrirlo queda leído
      } catch { /* se reintenta solo */ }
    };
    load();
    const timer = setInterval(load, 3500);
    return () => { alive = false; clearInterval(timer); };
  }, [id, add]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [list.length]);

  async function reply(body: string) {
    if (!body.trim() || busy) return;
    setBusy(true);
    try { add([await messages.replyChat(id, body.trim())]); setText(''); setChat((c) => (c ? { ...c, status: 'staff' } : c)); onChange(); }
    catch (e) { onError(e); } finally { setBusy(false); }
  }
  async function status(s: 'bot' | 'closed') {
    try { setChat(await messages.setChatStatus(id, s)); onChange(); } catch (e) { onError(e); }
  }
  const contact = chat?.contact;
  const link = contact ? (contact.includes('@') ? `mailto:${contact}` : `https://wa.me/${contact.replace(/\D/g, '')}`) : null;

  return (
    <section className="card flex h-[75vh] flex-col overflow-hidden lg:h-auto" aria-label={t('admin.messages.conversation')}>
      <header className="flex flex-wrap items-center gap-3 border-b border-espresso/10 px-4 py-3">
        <button onClick={onBack} className="p-1 text-lg lg:hidden" aria-label={t('common.back')}>←</button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{chat?.name || t('admin.messages.visitor', { id })}</p>
          <p className="text-xs text-charcoal/60">{chat && t(`admin.messages.status.${chat.status}`)}{chat && ` · ${chat.locale.toUpperCase()}`}{link && <> · <a className="underline" href={link} target="_blank" rel="noopener noreferrer">{contact}</a></>}</p>
        </div>
        {chat && chat.status !== 'closed' && <>
          {chat.status !== 'bot' && <button className="btn-outline btn-sm" onClick={() => status('bot')}>{t('admin.messages.toBot')}</button>}
          <button className="btn-ghost btn-sm" onClick={() => status('closed')}>{t('admin.messages.close')}</button>
        </>}
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto bg-almond/20 p-4">
        {list.map((m) => (
          <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex ${m.sender === 'client' ? 'justify-start' : 'justify-end'}`}>
            <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm break-words ${m.sender === 'client' ? 'rounded-bl-md bg-white shadow-soft' : m.sender === 'staff' ? 'rounded-br-md bg-espresso text-cream' : 'rounded-br-md bg-espresso/10 text-charcoal/80'}`}>
              {m.sender !== 'client' && <p className="mb-0.5 text-[11px] font-semibold opacity-70">{m.sender === 'bot' ? t('admin.messages.bot') : m.staff_name}</p>}
              {m.body.split('\n').map((l, i) => <p key={i} className={l ? '' : 'h-2'}>{inline(l, `${m.id}-${i}`)}</p>)}
              <p className="mt-1 text-right text-[10px] opacity-50">{new Date(m.created_at).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}</p>
            </div>
          </motion.div>
        ))}
        <div ref={end} />
      </div>
      {chat?.status !== 'closed' && (
        <div className="border-t border-espresso/10 p-3">
          <div className="mb-2 flex gap-2 overflow-x-auto no-scrollbar">
            {(['hello', 'checking', 'ready', 'bye'] as const).map((k) => <button key={k} type="button" onClick={() => setText(t(`admin.messages.quick.${k}`))} className="chip chip-off !px-3 !py-1 text-xs whitespace-nowrap">{t(`admin.messages.quick.${k}`)}</button>)}
          </div>
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); reply(text); }}>
            <textarea className="input max-h-32 min-h-[46px] flex-1" rows={1} value={text} maxLength={2000} placeholder={t('admin.messages.write')} aria-label={t('admin.messages.write')}
              onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); reply(text); } }} />
            <button className="btn-gold" disabled={!text.trim() || busy}>{t('help.send')}</button>
          </form>
        </div>
      )}
    </section>
  );
}
