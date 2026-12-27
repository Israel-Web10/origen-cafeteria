// Íconos de línea del panel (mismo trazo en todo el menú).
const P: Record<string, React.ReactNode> = {
  dashboard: <><path d="M4 13h6V4H4zM14 20h6V11h-6zM14 4v3h6V4zM4 20h6v-3H4z" /></>,
  orders: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>,
  payments: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3 10h18M7 15h4" /></>,
  taxes: <><path d="M6 18L18 6" /><circle cx="7.500" cy="7.500" r="2.500" /><circle cx="16.500" cy="16.500" r="2.500" /></>,
  messages: <><path d="M4 5.500h16v11H11l-5 3.500v-3.500H4z" /><path d="M8.500 11h7" /></>,
  mailbox: <><path d="M3 13l3-8h12l3 8v6H3z" /><path d="M3 13h5l1.500 3h5l1.500-3h5" /></>,
  products: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M4 9h16M4 15h16M12 3v18" /></>,
  categories: <><path d="M3 12V4h8l10 10-8 8z" /><path d="M7.500 8.500h.01" strokeWidth="2.600" /></>,
  promotions: <><path d="M4 10h16v11H4zM3 6h18v4H3zM12 6v15" /><path d="M12 6c-5 0-5-4-2.500-4S12 6 12 6s0-4 2.500-4S17 6 12 6z" /></>,
  inventory: <><path d="M3 7l9-4 9 4v10l-9 4-9-4z" /><path d="M3 7l9 4 9-4M12 11v10" /></>,
  reports: <><path d="M6 3h8l4 4v14H6z" /><path d="M9 17v-3M12 17v-6M15 17v-4" /></>,
  customers: <><circle cx="9" cy="8" r="3.500" /><path d="M2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2.200.7 3.500 2.500 3.500 5.500" /></>,
  images: <><rect x="3" y="4" width="18" height="16" rx="2.500" /><circle cx="8.500" cy="9.500" r="1.500" /><path d="M4 18l5.500-5 4 3.500 2.500-2 4 3.500" /></>,
  content: <><path d="M4 20l1-4L16 5l3 3L8 19z" /><path d="M14 7l3 3" /></>,
  currencies: <><circle cx="12" cy="12" r="9" /><path d="M15 9c-.6-1.200-1.700-1.700-3-1.700-1.600 0-2.900.8-2.900 2.200 0 3.200 6 1.500 6 4.800 0 1.500-1.400 2.400-3.100 2.400-1.500 0-2.700-.7-3.200-2M12 5.500v13" /></>,
  // Un rodillo de pintura
  styles: <><rect x="4" y="3.500" width="14" height="6" rx="1.500" /><path d="M18 6.500h2.500v5H11v3" /><rect x="9" y="14.500" width="4" height="6" rx="1" /></>,
  settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  presentation: <><path d="M3 4h18M5 4v11h14V4M12 15v3M8 21l4-3 4 3" /><path d="M10.500 7.500l4 2-4 2z" /></>,
  architecture: <><rect x="9" y="3" width="6" height="5" rx="1" /><rect x="3" y="16" width="6" height="5" rx="1" /><rect x="15" y="16" width="6" height="5" rx="1" /><path d="M12 8v4M6 16v-4h12v4" /></>,
  users: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></>,
  audit: <><circle cx="11" cy="11" r="6.500" /><path d="M16 16l5 5M8.500 11l2 2 3.500-4" /></>,
  bell: <><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 21h4" /></>,
  search: <><circle cx="11" cy="11" r="6.500" /><path d="M16 16l5 5" /></>,
  collapse: <><rect x="3" y="4" width="18" height="16" rx="2.500" /><path d="M9 4v16M15.500 9.500L13 12l2.500 2.500" /></>,
  sound: <><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z" /><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11" /></>,
  mute: <><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z" /><path d="M16 9.500l5 5M21 9.500l-5 5" /></>,
  phone: <><rect x="7" y="2.500" width="10" height="19" rx="2.500" /><path d="M11 18.500h2" /></>,
  store: <><path d="M4 9l1.500-5h13L20 9M4 9v11h16V9M4 9c0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0M10 20v-5h4v5" /></>,
  list: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  board: <><rect x="3" y="4" width="5" height="16" rx="1.500" /><rect x="9.500" y="4" width="5" height="10" rx="1.500" /><rect x="16" y="4" width="5" height="13" rx="1.500" /></>,
};

export function Icon({ name, className = 'h-5 w-5' }: { name: string; className?: string }) {
  return <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>;
}
