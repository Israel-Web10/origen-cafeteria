// Aviso de "no estamos recibiendo pedidos" (pausa del gerente o fuera de horario) y el hook que lo calcula.
// Se recalcula cada minuto para que el aviso desaparezca solo cuando el local abre.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useConfig } from '../context/ConfigContext';
import { orderingState, type OrderingState } from '../lib/hours';

export function useOrdering(): OrderingState {
  const { settings } = useConfig();
  const [, setTick] = useState(0);
  const watchHours = settings.orders_within_hours === 'true';
  useEffect(() => {
    if (!watchHours) return;
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, [watchHours]);
  return orderingState(settings);
}

/** Texto del aviso en el idioma actual, o null si se aceptan pedidos. */
export function useOrderingMessage(): string | null {
  const { t, i18n } = useTranslation();
  const { settings } = useConfig();
  const state = useOrdering();
  if (state.accepting) return null;
  if (state.reason === 'paused') {
    const custom = settings[`orders_paused_message_${i18n.language}`] || settings.orders_paused_message_es;
    return custom ? `${t('ordering.paused')} ${custom}` : t('ordering.paused');
  }
  return state.opensAt && state.opensDay
    ? t('ordering.closedUntil', { day: t(`days.${state.opensDay}`), time: state.opensAt })
    : t('ordering.closed');
}

/** Recuadro para el carrito y el pago. */
export function OrderingNotice({ className = '' }: { className?: string }) {
  const message = useOrderingMessage();
  if (!message) return null;
  return (
    <p role="status" className={`rounded-card border border-gold/50 bg-gold/10 px-4 py-3 text-sm text-espresso ${className}`}>
      <span aria-hidden="true">⏸️ </span>{message}
    </p>
  );
}
