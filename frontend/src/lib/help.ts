/** Abre el chat de ayuda o el buzón desde cualquier parte (pie de página, preguntas frecuentes…). */
export type HelpTab = 'chat' | 'mailbox';
export const openHelp = (tab: HelpTab = 'chat') => window.dispatchEvent(new CustomEvent<HelpTab>('origen:help', { detail: tab }));
