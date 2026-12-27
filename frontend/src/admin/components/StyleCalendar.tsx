// Calendario de estilos: qué usa la web cada día de los próximos meses. Los días sin color llevan el estilo de siempre.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { StyleDay, StyleOverview } from '../../types';
import { formatDate } from '../../lib/format';
import { THEME_IDS, THEMES } from '../../themes/registry';
import { dayText } from '../stylePeriods';

const DAYS_IN = (month: string) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();

export function StyleCalendar({ data, onDay }: { data: StyleOverview; onDay: (day: StyleDay) => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [at, setAt] = useState(0);
  const monday = lang !== 'en'; // en inglés la semana empieza el domingo
  const months = useMemo(() => {
    const map = new Map<string, Map<number, StyleDay>>();
    for (const d of data.days) {
      const month = d.day.slice(0, 7);
      if (!map.has(month)) map.set(month, new Map());
      map.get(month)!.set(+d.day.slice(8), d);
    }
    return [...map].filter(([month, days]) => days.has(DAYS_IN(month))); // el último puede venir incompleto
  }, [data.days]);
  const names = new Map(data.schedule.map((p) => [p.id, p.name]));
  const week = Array.from({ length: 7 }, (_, i) => formatDate(new Date(Date.UTC(2028, 0, i + (monday ? 3 : 2))), lang, { weekday: 'narrow' }, 'UTC')); // el 3 de enero de 2028 es lunes

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {THEME_IDS.map((id) => (
            <li key={id} className="flex items-center gap-2">
              <span aria-hidden className="h-4 w-4 rounded" style={id === data.always ? { boxShadow: 'inset 0 0 0 1px rgb(var(--c-espresso) / 0.25)' } : { background: THEMES[id].colour }} />
              {t(`admin.styles.themes.${id}.name`)}
              {id === data.always && <span className="text-charcoal/70">({t('admin.styles.always').toLowerCase()})</span>}
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <button type="button" className="btn-outline btn-sm" disabled={at === 0} onClick={() => setAt(at - 1)} aria-label={t('common.previous')}>←</button>
          <button type="button" className="btn-outline btn-sm" disabled={at >= months.length - 1} onClick={() => setAt(at + 1)} aria-label={t('common.next')}>→</button>
        </div>
      </div>
      <div className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
        {months.slice(at, at + 3).map(([month, days], i) => {
          const first = new Date(`${month}-01T12:00:00Z`).getUTCDay(); // 0 = domingo
          return (
            <section key={month} className={i === 1 ? 'max-sm:hidden' : i === 2 ? 'max-xl:hidden' : ''} aria-label={formatDate(`${month}-15T12:00:00Z`, lang, { month: 'long', year: 'numeric' }, 'UTC')}>
              <h3 className="font-display text-lg first-letter:uppercase" aria-hidden>{formatDate(`${month}-15T12:00:00Z`, lang, { month: 'long', year: 'numeric' }, 'UTC')}</h3>
              <div className="mt-2 grid grid-cols-7 gap-1 text-center text-sm">
                {week.map((d, k) => <span key={k} aria-hidden className="pb-1 text-xs text-charcoal/70">{d}</span>)}
                {Array.from({ length: DAYS_IN(month) }, (_, k) => k + 1).map((n) => {
                  const it = days.get(n);
                  const style = n === 1 ? { gridColumnStart: ((first + (monday ? 6 : 0)) % 7) + 1 } : undefined;
                  if (!it) return <span key={n} style={style} className="grid h-9 place-items-center text-charcoal/40">{n}</span>;
                  const special = it.theme !== data.always;
                  const name = t(`admin.styles.themes.${it.theme}.name`);
                  const period = it.period && names.get(it.period);
                  return (
                    <button key={n} type="button" onClick={() => onDay(it)} title={period ? `${name}: ${period}` : name} aria-label={`${dayText(it.day, lang)}: ${name}${period ? ` (${period})` : ''}`}
                      className={`grid h-9 place-items-center rounded-lg tabular-nums transition-colors ${special ? 'font-semibold text-white hover:brightness-110' : 'hover:bg-espresso/10'} ${it.day === data.today ? 'ring-2 ring-gold ring-offset-1 ring-offset-white' : ''} ${it.period && !special ? 'underline underline-offset-4' : ''}`}
                      style={{ ...style, background: special ? THEMES[it.theme].colour : undefined }}>
                      {n}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
