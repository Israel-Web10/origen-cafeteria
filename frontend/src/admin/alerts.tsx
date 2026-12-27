// Pendientes del panel: insignias del menú, campana con sonido y título de la pestaña. Se consulta cada 15 s
// solo con la pestaña a la vista; con el panel cerrado avisan las notificaciones al celular (lib/push.ts).
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Pending } from '../types';
import { pending as fetchPending } from '../services/messageService';
import { useToast } from '../context/ToastContext';

interface Alerts { pending: Pending; total: number; sound: boolean; setSound: (v: boolean) => void; refresh: () => void }
const EMPTY: Pending = { orders: 0, payments: 0, chats: 0, feedback: 0, last_order_id: null };
const Ctx = createContext<Alerts>({ pending: EMPTY, total: 0, sound: true, setSound: () => {}, refresh: () => {} });
const KEY = 'origen_panel_sound';

let audio: AudioContext | null = null;
/** Dos notas cortas generadas por el navegador: no hace falta ningún archivo de sonido. */
function chime() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    [784, 1175].forEach((f, i) => {
      const at = audio!.currentTime + i * 0.16;
      const osc = audio!.createOscillator();
      const gain = audio!.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.22, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
      osc.connect(gain).connect(audio!.destination);
      osc.start(at);
      osc.stop(at + 0.55);
    });
  } catch { /* el navegador no permite sonido todavía */ }
}

export function AlertsProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [pending, setPending] = useState<Pending>(EMPTY);
  const [sound, setSoundState] = useState(() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } });
  const before = useRef<Pending | null>(null);
  const soundRef = useRef(sound);
  soundRef.current = sound;

  const refresh = useCallback(() => {
    if (document.visibilityState !== 'visible') return;
    fetchPending().then((next) => {
      const prev = before.current;
      before.current = next;
      setPending(next);
      if (!prev) return;
      const news: [string, string][] = [];
      if ((next.last_order_id ?? 0) > (prev.last_order_id ?? 0)) news.push(['order', '/admin/pedidos']);
      if (next.payments > prev.payments) news.push(['payment', '/admin/pagos']);
      if (next.chats > prev.chats) news.push(['chat', '/admin/mensajes']);
      if (next.feedback > prev.feedback) news.push(['feedback', '/admin/buzon']);
      for (const [kind, to] of news) notify(t(`admin.alerts.new.${kind}`), 'info', { label: t('admin.alerts.see'), onClick: () => navigate(to) });
      if (news.length && soundRef.current) chime();
    }).catch(() => {});
  }, [navigate, notify, t]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', refresh); };
  }, [refresh]);

  const total = pending.orders + pending.payments + pending.chats + pending.feedback;
  useEffect(() => {
    const plain = document.title.replace(/^\(\d+\) /, '');
    document.title = total ? `(${total}) ${plain}` : plain;
    return () => { document.title = document.title.replace(/^\(\d+\) /, ''); };
  }, [total]);

  const value = useMemo<Alerts>(() => ({
    pending, total, sound, refresh,
    setSound: (v) => { setSoundState(v); try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch { /* sin almacenamiento */ } if (v) chime(); },
  }), [pending, total, sound, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAlerts = () => useContext(Ctx);
