// Ventana para crear o cambiar una época: nombre, estilo, si se repite y sus fechas.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { StylePeriod } from '../../types';
import { Modal } from '../../components/Modal';
import { THEME_IDS } from '../../themes/registry';
import { Field } from '../ui';
import { addDays, monthName, whenText, type Repeat } from '../stylePeriods';

const REPEATS: Repeat[] = ['once', 'yearly', 'monthly'];
type Range = [from: string, to: string];
const pad = (n: number | string) => String(n).padStart(2, '0');

export type PeriodStart = Partial<Omit<StylePeriod, 'theme'>> & Pick<StylePeriod, 'theme'>;

export function StylePeriodForm({ start, today, busy, onSave, onRemove, onClose }: {
  /** Con lo que se abre: una época guardada, una idea o solo el estilo */
  start: PeriodStart; today: string; busy: boolean;
  onSave: (period: StylePeriod) => void; onRemove?: () => void; onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [name, setName] = useState(start.name ?? '');
  const [theme, setTheme] = useState(start.theme);
  const [repeat, setRepeat] = useState<Repeat>(start.repeat ?? 'once');
  // Cada forma de repetir guarda sus fechas: al cambiar de una a otra no se pierde lo elegido
  const [ranges, setRanges] = useState<Record<Repeat, Range>>(() => {
    const [a, b] = start.repeat === 'once' && start.from && start.to ? [start.from, start.to] : [today, addDays(today, 6)];
    const base: Record<Repeat, Range> = { once: [a, b], yearly: [a.slice(5), b.slice(5)], monthly: [a.slice(8), b.slice(8)] };
    if (start.repeat && start.from && start.to) base[start.repeat] = [start.from, start.to];
    return base;
  });
  const [tried, setTried] = useState(false);
  const [from, to] = ranges[repeat];
  const set = (i: 0 | 1, value: string) => setRanges((r) => {
    const next: Range = [...r[repeat]];
    next[i] = value;
    if (repeat === 'once' && i === 0 && value && next[1] < value) next[1] = value; // el último día acompaña al primero
    return { ...r, [repeat]: next };
  });

  const problem = !name.trim() ? t('admin.styles.form.needName') : !from || !to ? t('admin.styles.form.needDates') : repeat === 'once' && to < from ? t('admin.styles.form.order') : '';
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!problem) onSave({ id: start.id ?? `e${Date.now().toString(36)}`, name: name.trim(), theme, repeat, from, to });
  };

  const dayPick = (i: 0 | 1, label: string) => {
    const value = ranges[repeat][i];
    if (repeat === 'once') return <Field key={i} label={label}><input type="date" className="input" required min={i === 1 ? from : undefined} value={value} onChange={(e) => set(i, e.target.value)} /></Field>;
    const [month, day] = repeat === 'yearly' ? value.split('-') : ['', value];
    const last = repeat === 'yearly' ? new Date(Date.UTC(2028, +month, 0)).getUTCDate() : 31;
    return (
      <fieldset key={i}>
        <legend className="label">{label}</legend>
        <div className="flex gap-2">
          <select className="input !w-auto" value={day} aria-label={t('admin.styles.form.day')} onChange={(e) => set(i, repeat === 'yearly' ? `${month}-${e.target.value}` : e.target.value)}>
            {Array.from({ length: last }, (_, k) => pad(k + 1)).map((d) => <option key={d} value={d}>{+d}</option>)}
          </select>
          {repeat === 'yearly' && (
            <select className="input" value={month} aria-label={t('admin.styles.form.month')} onChange={(e) => set(i, `${e.target.value}-${pad(Math.min(+day, new Date(Date.UTC(2028, +e.target.value, 0)).getUTCDate()))}`)}>
              {Array.from({ length: 12 }, (_, k) => k + 1).map((m) => <option key={m} value={pad(m)}>{monthName(m, lang)}</option>)}
            </select>
          )}
        </div>
      </fieldset>
    );
  };

  return (
    <Modal open onClose={onClose} title={t(start.id ? 'admin.styles.form.edit' : 'admin.styles.form.new')}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Field label={t('admin.fields.name')}><input className="input" maxLength={60} value={name} placeholder={t('admin.styles.form.example')} onChange={(e) => setName(e.target.value)} /></Field>
        <fieldset>
          <legend className="label">{t('admin.styles.form.style')}</legend>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {THEME_IDS.map((id) => (
              <label key={id} className={`cursor-pointer overflow-hidden rounded-xl border-2 bg-white transition-colors focus-within:ring-2 focus-within:ring-gold ${theme === id ? 'border-gold' : 'border-espresso/10 hover:border-espresso/30'}`}>
                <input type="radio" name="estilo" className="sr-only" checked={theme === id} onChange={() => setTheme(id)} />
                <img src={`/media/estilos/${id}-inicio-pc.webp`} alt="" className="aspect-[16/10] w-full object-cover" />
                <span className="block px-2 py-2 text-xs font-semibold sm:px-3 sm:text-sm">{t(`admin.styles.themes.${id}.name`)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">{t('admin.styles.form.repeat')}</legend>
          <div className="flex flex-wrap gap-2">
            {REPEATS.map((r) => <button type="button" key={r} aria-pressed={repeat === r} onClick={() => setRepeat(r)} className={`chip !py-1.5 ${repeat === r ? 'chip-on' : 'chip-off'}`}>{t(`admin.styles.form.${r}`)}</button>)}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">{dayPick(0, t('admin.styles.form.from'))}{dayPick(1, t('admin.styles.form.to'))}</div>
        <p aria-live="polite" className={`text-sm ${tried && problem ? 'text-rose' : 'text-charcoal/80'}`}>
          {tried && problem ? problem : from && to && `${t(`admin.styles.themes.${theme}.name`)}: ${whenText({ repeat, from, to }, lang, t, today).replace(/^./, (c) => c.toLocaleLowerCase(lang))}.`}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          {onRemove && <button type="button" className="btn-ghost mr-auto text-rose" onClick={onRemove}>{t('admin.styles.remove.ok')}</button>}
          <button type="button" className="btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
          <button className="btn-primary" disabled={busy}>{busy ? t('common.saving') : t('common.save')}</button>
        </div>
      </form>
    </Modal>
  );
}
