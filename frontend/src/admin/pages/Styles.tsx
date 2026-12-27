// Estilos de la web: catálogo con todos los diseños, cuál se usa hoy y las épocas en que se cambia solo.
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { StyleOverview, StylePeriod } from '../../types';
import * as content from '../../services/contentService';
import { errorMessage } from '../../services/api';
import { useConfig } from '../../context/ConfigContext';
import { useToast } from '../../context/ToastContext';
import { ConfirmModal } from '../../components/Modal';
import { THEME_IDS, THEMES, type ThemeId } from '../../themes/registry';
import { PageHeader } from '../ui';
import { StyleCalendar } from '../components/StyleCalendar';
import { StylePeriodForm, type PeriodStart } from '../components/StylePeriodForm';
import { dayText, daysBetween, IDEAS, whenText } from '../stylePeriods';

const SHOTS = ['inicio', 'carta', 'promos', 'local', 'acceso'] as const;
type Saved = StyleOverview['schedule'][number];
const PAUSE = 'pausa-'; // id de las épocas que tapan a otra
const suggest = (id: ThemeId, always: ThemeId) => (id !== always ? id : THEME_IDS.find((x) => x !== always) ?? always);

export function StylesPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { notify } = useToast();
  const { reload } = useConfig();
  const [data, setData] = useState<StyleOverview | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<PeriodStart | null>(null);
  const [removing, setRemoving] = useState<Saved | null>(null);
  const [override, setOverride] = useState<ThemeId | null>(null);

  const load = useCallback(() => content.getStyles().then(setData).catch((e) => notify(errorMessage(e), 'error')), [notify]);
  useEffect(() => { load(); }, [load]);

  async function save(change: { always?: ThemeId; schedule?: StylePeriod[] }, done: string) {
    setBusy(true);
    try {
      await content.saveStyles(change);
      await Promise.all([load(), reload()]);
      notify(done, 'success');
      setForm(null); setRemoving(null); setOverride(null);
    } catch (e) { notify(errorMessage(e), 'error'); } finally { setBusy(false); }
  }

  const styleName = (id: ThemeId) => t(`admin.styles.themes.${id}.name`);
  if (!data) return <div className="max-w-6xl"><PageHeader title={t('admin.nav.styles')} subtitle={t('admin.styles.subtitle')} /><div className="skeleton h-96" aria-busy="true" /></div>;

  const running = data.schedule.find((p) => p.id === data.period);
  // Lo que se propone al programar: el estilo de campañas o el de esa idea, salvo que ya sea el de siempre
  const other = suggest('ochenta', data.always);
  const upcoming = data.schedule.filter((p) => p.start).sort((a, b) => a.start!.localeCompare(b.start!));
  const past = data.schedule.filter((p) => !p.start);
  const ideas = IDEAS.filter((i) => !data.schedule.some((p) => p.repeat === i.repeat && p.from === i.from && p.to === i.to));

  const applyNow = (id: ThemeId) => {
    if (running && running.theme !== id) setOverride(id); // hoy manda una época: se pregunta antes
    else save({ always: id }, t('admin.styles.used', { name: styleName(id) }));
  };
  // La época en curso no se borra: se tapa con otra que empieza hoy y termina con ella. Las pausas ya pasadas se quitan.
  const applyDespite = (id: ThemeId, period: Saved) => save({
    always: id,
    schedule: [
      ...data.schedule.filter((p) => p.start || !p.id.startsWith(PAUSE)),
      { id: `${PAUSE}${Date.now().toString(36)}`, name: t('admin.styles.pause', { name: period.name }).slice(0, 60), theme: id, repeat: 'once', from: data.today, to: period.end! },
    ],
  }, t('admin.styles.used', { name: styleName(id) }));

  const savePeriod = (period: StylePeriod) => {
    const known = data.schedule.some((p) => p.id === period.id);
    save({ schedule: known ? data.schedule.map((p) => (p.id === period.id ? period : p)) : [...data.schedule, period] }, t('admin.styles.saved'));
  };

  const change = data.next && (data.next.period
    ? t('admin.styles.nextPeriod', { date: dayText(data.next.day, lang, data.today), name: styleName(data.next.theme), period: data.schedule.find((p) => p.id === data.next!.period)?.name })
    : t('admin.styles.nextBack', { date: dayText(data.next.day, lang, data.today), name: styleName(data.next.theme) }));

  return (
    <div className="max-w-6xl">
      <PageHeader title={t('admin.nav.styles')} subtitle={t('admin.styles.subtitle')} />

      <div className="card flex flex-wrap items-center gap-x-6 gap-y-4 p-5 sm:p-6" role="status">
        <span aria-hidden className="w-2 self-stretch rounded-full" style={{ background: THEMES[data.theme].colour }} />
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-display text-xl sm:text-2xl">{t('admin.styles.today', { name: styleName(data.theme) })}</p>
          <p className="mt-1 text-sm text-charcoal/80">{running ? t('admin.styles.byPeriod', { name: running.name }) : t('admin.styles.byDefault')} {change || t('admin.styles.noNext')}</p>
        </div>
        <a href="/" target="_blank" rel="noopener" className="btn-outline btn-sm">{t('admin.styles.seeSite')}</a>
      </div>

      <h2 className="mt-10 text-2xl">{t('admin.styles.catalog')}</h2>
      <div className="mt-4 grid gap-6 md:grid-cols-2 min-[1400px]:grid-cols-3">
        {THEME_IDS.map((id) => (
          <StyleCard key={id} id={id} inUse={data.theme === id} always={data.always === id} busy={busy}
            onUse={() => applyNow(id)} onKeep={() => save({ always: id }, t('admin.styles.kept', { name: styleName(id) }))} onSchedule={() => setForm({ theme: id })} />
        ))}
      </div>

      <div className="mt-12 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="text-2xl">{t('admin.styles.periods')}</h2>
          <p className="mt-1 text-sm text-charcoal/80">{t('admin.styles.periodsHint')}</p>
        </div>
        <button className="btn-primary" onClick={() => setForm({ theme: other })}>{t('admin.styles.add')}</button>
      </div>

      {upcoming.length + past.length > 0 && (
        <ul className="card mt-4 divide-y divide-espresso/10">
          {[...upcoming, ...past].map((p) => (
            <PeriodRow key={p.id} period={p} data={data} onEdit={() => setForm(p)} onRemove={() => setRemoving(p)} />
          ))}
        </ul>
      )}
      {ideas.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-sm text-charcoal/80">{t('admin.styles.ideas')}</span>
          {ideas.map((i) => (
            <button key={i.key} type="button" className="chip chip-off !py-1.5" onClick={() => setForm({ theme: suggest(i.theme, data.always), name: t(`admin.styles.idea.${i.key}`), repeat: i.repeat, from: i.from, to: i.to })}>{t(`admin.styles.idea.${i.key}`)}</button>
          ))}
        </div>
      )}

      <h2 className="mt-12 text-2xl">{t('admin.styles.calendar')}</h2>
      <p className="mt-1 text-sm text-charcoal/80">{t('admin.styles.calendarHint')}</p>
      <div className="card mt-4 p-5 sm:p-6">
        <StyleCalendar data={data} onDay={(d) => {
          const period = data.schedule.find((p) => p.id === d.period);
          setForm(period ?? { theme: other, repeat: 'once', from: d.day, to: d.day });
        }} />
      </div>

      {form && (
        <StylePeriodForm key={form.id ?? `${form.name}${form.from}`} start={form} today={data.today} busy={busy} onSave={savePeriod} onClose={() => setForm(null)}
          onRemove={form.id ? () => { setRemoving(data.schedule.find((p) => p.id === form.id) ?? null); setForm(null); } : undefined} />
      )}
      <ConfirmModal open={!!removing} danger title={t('admin.styles.remove.title', { name: removing?.name })} description={t('admin.styles.remove.text')} confirmLabel={t('admin.styles.remove.ok')}
        onCancel={() => setRemoving(null)} onConfirm={() => removing && save({ schedule: data.schedule.filter((p) => p.id !== removing.id) }, t('admin.styles.removed'))} />
      <ConfirmModal open={!!override && !!running} title={t('admin.styles.despite.title', { name: override && styleName(override) })} confirmLabel={t('admin.styles.despite.ok')}
        description={running?.end ? t('admin.styles.despite.text', { period: running.name, date: dayText(running.end, lang, data.today) }) : undefined}
        onCancel={() => setOverride(null)} onConfirm={() => override && running && applyDespite(override, running)} />
    </div>
  );
}

/** Un estilo del catálogo: cómo se ve en computadora y celular, y qué se puede hacer con él. */
function StyleCard({ id, inUse, always, busy, onUse, onKeep, onSchedule }: { id: ThemeId; inUse: boolean; always: boolean; busy: boolean; onUse: () => void; onKeep: () => void; onSchedule: () => void }) {
  const { t } = useTranslation();
  const [shot, setShot] = useState<(typeof SHOTS)[number]>('inicio');
  const name = t(`admin.styles.themes.${id}.name`);
  const page = t(`admin.styles.shots.${shot}`);
  return (
    <article className={`card overflow-hidden !bg-white ${inUse ? 'ring-2 ring-gold' : ''}`}>
      <div className="relative bg-espresso/5">
        <img src={`/media/estilos/${id}-${shot}-pc.webp`} width={1280} height={800} alt={t('admin.styles.shotPc', { name, page })} className="aspect-[16/10] w-full object-cover" />
        <img src={`/media/estilos/${id}-${shot}-movil.webp`} width={390} height={844} alt={t('admin.styles.shotPhone', { name, page })} className="absolute bottom-3 right-3 w-[19%] rounded-[0.7rem] shadow-lift ring-2 ring-white" />
      </div>
      <div className="flex gap-1 overflow-x-auto no-scrollbar border-b border-espresso/10 px-3" role="group" aria-label={t('admin.styles.pages')}>
        {SHOTS.map((s) => (
          <button key={s} type="button" aria-pressed={shot === s} onClick={() => setShot(s)} className={`-mb-px whitespace-nowrap border-b-2 px-2.5 py-2.5 text-sm font-medium transition-colors ${shot === s ? 'border-gold text-espresso' : 'border-transparent text-charcoal/70 hover:text-espresso'}`}>{t(`admin.styles.shots.${s}`)}</button>
        ))}
      </div>
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="text-xl">{name}</h3>
          {inUse && <span className="badge bg-gold text-espresso">{t('admin.styles.inUse')}</span>}
        </div>
        <p className="mt-2 text-sm leading-relaxed text-charcoal/90">{t(`admin.styles.themes.${id}.text`)}</p>
        <p className="mt-2 text-sm text-charcoal/90"><strong className="font-semibold">{t('admin.styles.best')}</strong> {t(`admin.styles.themes.${id}.best`)}</p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {!inUse && <button className="btn-primary btn-sm" disabled={busy} onClick={onUse}>{t('admin.styles.useNow')}</button>}
          {inUse && !always && <button className="btn-primary btn-sm" disabled={busy} onClick={onKeep}>{t('admin.styles.keep')}</button>}
          {!always && <button className="btn-outline btn-sm" disabled={busy} onClick={onSchedule}>{t('admin.styles.schedule')}</button>}
          <a href={`/?estilo=${id}`} target="_blank" rel="noopener" className="btn-outline btn-sm">{t('admin.styles.preview')}</a>
          {always && <span className="text-sm text-charcoal/80">{t('admin.styles.always')}</span>}
        </div>
      </div>
    </article>
  );
}

function PeriodRow({ period, data, onEdit, onRemove }: { period: Saved; data: StyleOverview; onEdit: () => void; onRemove: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { start, end } = period;
  const now = !!start && start <= data.today;
  const winner = data.schedule.find((p) => p.id === data.period);
  const state = !start || !end ? t('admin.styles.state.past')
    : now ? (winner && winner.id !== period.id ? t('admin.styles.state.paused', { name: winner.name }) : t('admin.styles.state.now', { date: dayText(end, lang, data.today) }))
      : t('admin.styles.state.soon', { count: daysBetween(data.today, start) });
  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:px-6 ${start ? '' : 'opacity-70'}`}>
      <span aria-hidden className="h-11 w-1.5 shrink-0 rounded-full" style={{ background: THEMES[period.theme].colour }} />
      <div className="min-w-0 flex-1 basis-52">
        <p className="font-semibold">{period.name}</p>
        <p className="text-sm text-charcoal/80">{t(`admin.styles.themes.${period.theme}.name`)}. {whenText(period, lang, t, data.today)}.</p>
      </div>
      <p className={`text-sm ${now && winner?.id === period.id ? 'font-semibold text-olive' : 'text-charcoal/80'}`}>{state}</p>
      <div className="flex gap-1">
        <button className="btn-ghost btn-sm" onClick={onEdit} aria-label={`${t('common.edit')}: ${period.name}`}>{t('common.edit')}</button>
        <button className="btn-ghost btn-sm" onClick={onRemove} aria-label={`${t('admin.styles.remove.ok')}: ${period.name}`}>{t('admin.styles.remove.ok')}</button>
      </div>
    </li>
  );
}
