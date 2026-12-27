// Épocas de los estilos de la web (Panel → Estilos): fechas en palabras e ideas para empezar.
// Qué estilo toca cada día lo decide siempre el servidor (backend/src/services/themeService.js).
import type { StylePeriod } from '../types';
import type { ThemeId } from '../themes/registry';
import { formatDate } from '../lib/format';

export type Repeat = StylePeriod['repeat'];
type T = (key: string, options?: Record<string, unknown>) => string;

/** AAAA-MM-DD en palabras: "14 de febrero". El año solo se dice si no es el de hoy. */
export function dayText(day: string, lang: string, today?: string) {
  const year = today && day.slice(0, 4) !== today.slice(0, 4) ? 'numeric' : undefined;
  return formatDate(`${day}T12:00:00Z`, lang, { day: 'numeric', month: 'long', year }, 'UTC');
}
export const monthName = (month: number, lang: string, style: 'long' | 'short' = 'long') => formatDate(new Date(Date.UTC(2028, month - 1, 15)), lang, { month: style }, 'UTC');
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** "Del 8 al 14 de febrero, cada año" */
export function whenText(p: Pick<StylePeriod, 'repeat' | 'from' | 'to'>, lang: string, t: T, today?: string) {
  const say = (v: string) => (p.repeat === 'monthly' ? String(+v) : dayText(p.repeat === 'yearly' ? `2028-${v}` : v, lang, p.repeat === 'once' ? today : undefined));
  return t(`admin.styles.when.${p.repeat}${p.from === p.to ? 'Day' : ''}`, { from: say(p.from), to: say(p.to) });
}

/** Fechas de venta habituales de una cafetería en Canadá, con el estilo que mejor les va. El gerente lo cambia todo antes de guardar. */
export const IDEAS: { key: string; theme: ThemeId; repeat: Repeat; from: string; to: string }[] = [
  { key: 'monthStart', theme: 'ochenta', repeat: 'monthly', from: '01', to: '05' },
  { key: 'monthEnd', theme: 'ochenta', repeat: 'monthly', from: '27', to: '31' },
  { key: 'valentine', theme: 'original', repeat: 'yearly', from: '02-08', to: '02-14' },
  { key: 'canada', theme: 'ochenta', repeat: 'yearly', from: '06-28', to: '07-01' },
  { key: 'chocolate', theme: 'original', repeat: 'yearly', from: '07-04', to: '07-10' },
  { key: 'coffee', theme: 'ochenta', repeat: 'yearly', from: '09-28', to: '10-04' },
  { key: 'halloween', theme: 'ochenta', repeat: 'yearly', from: '10-25', to: '10-31' },
  { key: 'christmas', theme: 'original', repeat: 'yearly', from: '12-12', to: '12-31' },
];
