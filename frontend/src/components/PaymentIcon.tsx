import type { PaymentType } from '../types';

const PATHS: Record<PaymentType, React.ReactNode> = {
  card: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3 10h18M7 15h4" /></>,
  interac: <><path d="M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4" /></>,
  terminal: <><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M9 6.5h6v3H9zM9.5 13h.01M12 13h.01M14.5 13h.01M9.5 16.5h.01M12 16.5h.01M14.5 16.5h.01" /></>,
  cash: <><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.8" /><path d="M6 12h.01M18 12h.01" /></>,
  qr: <><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6h-6" /></>,
};

export function PaymentIcon({ type, className = 'w-6 h-6 text-gold-dark' }: { type: PaymentType; className?: string }) {
  return <svg className={`shrink-0 ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[type]}</svg>;
}
