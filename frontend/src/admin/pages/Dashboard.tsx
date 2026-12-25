import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { AnalyticsSummary, Insight } from '../../types';
import * as admin from '../../services/adminService';
import type { PeriodParams } from '../../services/adminService';
import { errorMessage } from '../../services/api';
import { useConfig } from '../../context/ConfigContext';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatMoney, formatNumber, formatPercent } from '../../lib/format';
import { PeriodPicker, todayLocal } from '../PeriodPicker';
import { CountUp, KpiCard, PageHeader } from '../ui';
import { BarChart, LineChart } from '../charts';
import { Donut, Heatmap, LiveNow, Ring, Sparkline } from '../dashboardViz';
import { PageLoading } from '../../components/Loading';

export function Dashboard() {
  const { t, i18n } = useTranslation();
  const { settings } = useConfig();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useState<PeriodParams>({ period: 'monthly', date: todayLocal(settings.timezone) });
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const lang = i18n.language;

  useEffect(() => {
    if (params.period === 'custom' && (!params.from || !params.to)) return;
    let current = true; // al cambiar la fecha varias veces, solo cuenta la última respuesta
    setLoading(true);
    admin.analytics(params)
      .then((d) => { if (current) { setData(d); setError(null); } })
      .catch((e) => { if (current) setError(errorMessage(e)); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [params]);

  const money = (c: number) => formatMoney(c, data?.currency || 'CAD', lang);
  const compact = (c: number) => formatNumber(c / 100, lang, 0);
  const compactMoney = (c: number) => formatMoney(Math.round(c / 100) * 100, data?.currency || 'CAD', lang).replace(/[.,]00$/, '');

  // Los reportes se generan en la cola del servidor; la página de Reportes muestra el avance y descarga
  async function exportReport(type: string, format: 'pdf' | 'xlsx') {
    try {
      await admin.enqueueReport(type, format, { ...params, locale: lang });
      notify(t('admin.dash.reportQueued'), 'info', { label: t('admin.nav.reports'), onClick: () => navigate('/admin/reportes') });
    } catch (e) { notify(errorMessage(e), 'error'); }
  }

  if (!data && !error) return <PageLoading />;
  const k = data?.kpis;
  const days = ['', t('days.mon'), t('days.tue'), t('days.wed'), t('days.thu'), t('days.fri'), t('days.sat'), t('days.sun')];

  return (
    <div className={loading ? 'opacity-70 transition-opacity' : ''}>
      <PageHeader
        title={t('admin.dash.title')}
        subtitle={data ? t('admin.dash.range', { from: data.range.from, to: data.range.lastDay, tz: data.range.timezone }) : undefined}
        actions={<>
          <button className="btn-outline btn-sm" onClick={() => exportReport('sales', 'pdf')}>PDF</button>
          <button className="btn-outline btn-sm" onClick={() => exportReport('sales', 'xlsx')}>Excel</button>
          <Link to="/admin/reportes" className="btn-primary btn-sm">{t('admin.nav.reports')}</Link>
        </>}
      />
      <PeriodPicker value={params} onChange={setParams} />
      {error && <p role="alert" className="text-rose mb-4">{error}</p>}
      {data && k && (
        <>
          {data.data_quality.days_with_sales_total === 0 && (
            <div className="card p-4 mb-6 border-l-4 border-l-gold text-sm">{t('admin.dash.noData')}</div>
          )}
          {/* Hay historial, pero no en el periodo elegido (p. ej. un mes que recién empieza) */}
          {data.data_quality.days_with_sales_total > 0 && k.orders === 0 && (
            <div className="card p-4 mb-6 border-l-4 border-l-gold text-sm flex flex-wrap items-center gap-3 justify-between">
              <div>
                <p>{t('admin.dash.emptyPeriod')}</p>
                {import.meta.env.DEV && <p className="text-xs text-charcoal/60 mt-1">{t('admin.dash.emptyPeriodDev')}</p>}
              </div>
              {params.period !== 'custom' && (
                <button className="btn-outline btn-sm" onClick={() => setParams({ ...params, date: data.range.previous.from })}>{t('admin.dash.showPrevious')}</button>
              )}
            </div>
          )}
          {/* Lo central: cuánto se vendió en el periodo y a qué ritmo, junto a lo que pasa ahora en el local */}
          <div className="grid xl:grid-cols-[1fr_340px] gap-6 mb-6">
            <section className="relative overflow-hidden rounded-card bg-espresso text-cream p-6 lg:p-7" aria-labelledby="hero-revenue">
              <div className="absolute inset-0 grain opacity-50 pointer-events-none" aria-hidden />
              <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-gold/25 blur-3xl pointer-events-none" aria-hidden />
              <div className="relative flex flex-wrap items-start justify-between gap-6">
                <div className="min-w-0">
                  <p id="hero-revenue" className="text-sm text-cream/70">{t('admin.dash.hero.revenue')}</p>
                  <p className="font-display text-4xl sm:text-5xl tabular-nums mt-1"><CountUp value={k.revenue_cents} format={money} /></p>
                  <p className={`text-sm mt-2 ${data.comparison.previous.revenue_change === null ? 'text-cream/50' : data.comparison.previous.revenue_change >= 0 ? 'text-gold-light' : 'text-rose-200'}`}>
                    {data.comparison.previous.revenue_change === null ? t('admin.dash.noComparison')
                      : t('admin.dash.hero.vsPrev', { pct: formatPercent(data.comparison.previous.revenue_change, lang) })}
                  </p>
                  <p className="text-xs text-cream/55 mt-1">
                    {t('admin.dash.prevYear')}: {data.comparison.previous_year.kpis
                      ? `${money(data.comparison.previous_year.kpis.revenue_cents)} · ${formatPercent(data.comparison.previous_year.revenue_change ?? null, lang)}`
                      : t('admin.dash.noPrevYear')}
                  </p>
                </div>
                <Ring
                  ratio={data.comparison.previous.kpis.revenue_cents > 0 ? k.revenue_cents / data.comparison.previous.kpis.revenue_cents : null}
                  label={t('admin.dash.hero.ring', { from: (data.comparison.previous_range ?? data.range.previous).from, to: (data.comparison.previous_range ?? data.range.previous).to })}
                />
              </div>
              <Sparkline values={data.series.map((s) => s.revenue_cents)} className="relative mt-5 h-16 w-full" stroke="rgb(var(--c-gold-light))" fill="rgb(var(--c-gold) / 0.22)" />
              <div className="relative flex justify-between text-[11px] text-cream/50 mt-1"><span>{data.range.from}</span><span>{data.range.lastDay}</span></div>
            </section>
            <LiveNow />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
            <KpiCard label={t('admin.dash.orders')} value={formatNumber(k.orders, lang)} amount={k.orders} format={(n) => formatNumber(n, lang)} change={data.comparison.previous.orders_change} spark={data.series.map((s) => s.orders)} />
            <KpiCard label={t('admin.dash.avgTicket')} value={money(k.avg_ticket_cents)} amount={k.avg_ticket_cents} format={money} spark={data.series.map((s) => (s.orders ? s.revenue_cents / s.orders : 0))} />
            <KpiCard label={t('admin.dash.units')} value={formatNumber(k.units, lang)} amount={k.units} format={(n) => formatNumber(n, lang)} />
            <Link to="/admin/impuestos" className="block"><KpiCard label={t('admin.dash.taxes')} value={money(k.tax_paid_cents)} amount={k.tax_paid_cents} format={money} hint={t('admin.dash.taxesHint')} /></Link>
            <KpiCard
              label={t('admin.dash.margin')}
              value={k.margin.cents === null ? '—' : money(k.margin.cents)}
              hint={k.margin.cents === null ? t('admin.dash.marginMissing', { pct: Math.round(k.margin.coverage * 100) }) : t('admin.dash.marginEstimated')}
            />
          </div>

          <div className="grid lg:grid-cols-[2fr_1fr] gap-6 mb-6">
            <Insights items={data.insights} days={days} />
            <section className={`card p-5 ${k.cancelled.orders > 0 ? 'border-l-4 border-l-rose' : ''}`} aria-labelledby="adjustments-title">
              <h2 id="adjustments-title" className="text-xl">{t('admin.dash.adjustments')}</h2>
              <dl className="mt-3 divide-y divide-espresso/10 text-sm">
                <div className="flex justify-between py-2"><dt>{t('admin.dash.discounts')}</dt><dd className="tabular-nums">{money(k.discounts_cents)}</dd></div>
                <div className="flex justify-between py-2"><dt>{t('admin.dash.cancelled')}</dt><dd className="tabular-nums">{k.cancelled.orders} · {money(k.cancelled.value_cents)}</dd></div>
                <div className="flex justify-between py-2"><dt>{t('admin.dash.refunds')}</dt><dd className="tabular-nums">{k.refunds.count} · {money(k.refunds.value_cents)}</dd></div>
              </dl>
            </section>
          </div>

          <div className="grid xl:grid-cols-3 gap-6 mb-6">
            <section className="card p-5 xl:col-span-2">
              <div className="flex flex-wrap justify-between gap-2 mb-2">
                <h2 className="text-xl">{t('admin.dash.salesTrend')}</h2>
                <p className="text-xs text-charcoal/60">— {t('admin.dash.daily')} · - - {t('admin.dash.movingAvg')} · ○ {t('admin.dash.anomaly')}</p>
              </div>
              <LineChart
                title={t('admin.dash.salesTrend')}
                data={data.series.map((s) => ({ label: s.date, value: s.revenue_cents }))}
                overlay={data.moving_average_7d.map((m) => m.value)}
                markers={data.anomalies.map((a) => a.date)}
                format={compact}
              />
              {data.anomalies.length > 0 && (
                <ul className="text-xs text-charcoal/70 mt-3 space-y-1">
                  {data.anomalies.map((a) => (
                    <li key={a.date}>⚠ {t('admin.dash.anomalyLine', { date: a.date, value: money(a.revenue_cents), expected: money(a.expected_cents) })}</li>
                  ))}
                </ul>
              )}
              <div className="grid sm:grid-cols-2 gap-3 mt-4 text-sm">
                <div className="rounded-lg bg-almond/40 p-3">
                  <p className="text-xs text-charcoal/60">{t(data.comparison.basis === 'to_date' ? 'admin.dash.prevToDate' : 'admin.dash.prevPeriod', { from: (data.comparison.previous_range ?? data.range.previous).from, to: (data.comparison.previous_range ?? data.range.previous).to })}</p>
                  <p className="font-semibold">{money(data.comparison.previous.kpis.revenue_cents)} · {formatPercent(data.comparison.previous.revenue_change, lang)}</p>
                </div>
                <div className="rounded-lg bg-almond/40 p-3">
                  <p className="text-xs text-charcoal/60">{t('admin.dash.prevYear')}</p>
                  <p className="font-semibold">
                    {data.comparison.previous_year.kpis ? `${money(data.comparison.previous_year.kpis.revenue_cents)} · ${formatPercent(data.comparison.previous_year.revenue_change, lang)}` : t('admin.dash.noPrevYear')}
                  </p>
                </div>
              </div>
            </section>

            <section className="card p-5">
              <h2 className="text-xl mb-1">{t('admin.dash.forecast')}</h2>
              <p className="text-xs text-rose mb-3">{t('admin.dash.forecastDisclaimer')}</p>
              {data.forecast.available ? (
                <ul className="divide-y divide-espresso/10 text-sm">
                  {data.forecast.days.map((d) => (
                    <li key={d.date} className="py-2 flex justify-between">
                      <span>{formatDate(`${d.date}T12:00:00`, lang, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                      <span className="font-mono">≈ {money(d.expected_cents)}<span className="text-charcoal/50 text-xs"> ({money(d.low_cents)}–{money(d.high_cents)})</span></span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-charcoal/70">{t('admin.dash.forecastMissing', { days: data.forecast.active_days, required: data.forecast.required_days })}</p>
              )}
            </section>
          </div>

          <div className="grid xl:grid-cols-[3fr_2fr] gap-6 mb-6">
            <section className="card p-5">
              <h2 className="text-xl">{t('admin.dash.heatmap.title')}</h2>
              <p className="text-xs text-charcoal/60 mb-3">{t('admin.dash.heatmap.subtitle')}</p>
              <Heatmap cells={data.time.heatmap ?? []} dayNames={days} title={t('admin.dash.heatmap.title')} />
            </section>
            <section className="card p-5">
              <h2 className="text-xl mb-4">{t('admin.dash.byCategory')}</h2>
              <Donut items={data.categories.map((c) => ({ label: c.name, value: c.revenue_cents }))} format={compactMoney} title={t('admin.dash.byCategory')} />
            </section>
          </div>

          <div className="grid lg:grid-cols-2 gap-6 mb-6 [&>*]:min-w-0">
            <section className="card p-5">
              <h2 className="text-xl mb-3">{t('admin.dash.byMethod')}</h2>
              <BarChart horizontal title={t('admin.dash.byMethod')} data={data.payment_methods.map((m) => ({ label: `${m.name} (${m.orders})`, value: m.total_cents }))} format={money} />
            </section>
            <section className="card p-5">
              <div className="flex justify-between items-center mb-3"><h2 className="text-xl">{t('admin.dash.inventory')}</h2><Link to="/admin/inventario" className="text-xs underline inline-block py-1.5 px-1 -mr-1">{t('common.viewAll')}</Link></div>
              <ul className="text-sm divide-y divide-espresso/10">
                {data.inventory.slice(0, 8).map((i) => (
                  <li key={i.id} className="py-2 flex justify-between gap-2">
                    <span className={i.low ? 'text-rose font-semibold' : ''}>{i.low ? '⚠ ' : ''}{i.name}</span>
                    <span className="text-charcoal/60 text-xs text-right">{formatNumber(Number(i.quantity), lang, 1)} {i.unit}<br />{i.coverage_days !== null ? t('admin.dash.coverage', { days: i.coverage_days }) : t('admin.dash.noConsumption')}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="grid lg:grid-cols-2 gap-6 [&>*]:min-w-0">
            <ProductTable title={t('admin.dash.top')} rows={data.products.top} money={money} />
            <ProductTable title={t('admin.dash.bottom')} rows={data.products.bottom} money={money} />
          </div>
          <p className="text-xs text-charcoal/50 mt-6">{t('admin.dash.abcHelp')}</p>
        </>
      )}
    </div>
  );
}

function ProductTable({ title, rows, money }: { title: string; rows: AnalyticsSummary['products']['top']; money: (c: number) => string }) {
  const { t, i18n } = useTranslation();
  return (
    <section className="card p-5 overflow-x-auto">
      <h2 className="text-xl mb-3">{title}</h2>
      <table className="table-base">
        <thead><tr><th>{t('admin.fields.product')}</th><th className="text-right">{t('admin.dash.units')}</th><th className="text-right">{t('admin.dash.revenue')}</th><th className="text-right">%</th><th>ABC</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.id}-${i}`}>
              <td>{r.name}</td>
              <td className="text-right">{formatNumber(r.units, i18n.language)}</td>
              <td className="text-right font-mono">{money(r.revenue_cents)}</td>
              <td className="text-right">{r.share !== undefined ? formatPercent(r.share, i18n.language).replace('+', '') : '—'}</td>
              <td>{r.class ? <span className={`badge ${r.class === 'A' ? 'bg-olive/15 text-olive' : r.class === 'B' ? 'bg-gold/15 text-gold-dark' : 'bg-rose/10 text-rose'}`}>{r.class}</span> : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

const INSIGHT_TONE: Record<Insight['severity'], string> = {
  warn: 'border-l-rose bg-rose/5',
  info: 'border-l-gold bg-gold/5',
  good: 'border-l-olive bg-olive/5',
};
const INSIGHT_ICON: Record<Insight['severity'], string> = { warn: '⚠', info: '💡', good: '▲' };

/** Recomendaciones por reglas (servidor). Sin IA externa: costo cero y explicables. */
function Insights({ items, days }: { items: Insight[]; days: string[] }) {
  const { t } = useTranslation();
  const text = (i: Insight) => {
    const p: Record<string, string | number> = { ...i.params };
    if (typeof p.dow === 'number') p.day = days[p.dow];
    if (typeof p.bestDow === 'number') p.bestDay = days[p.bestDow];
    return t(`admin.dash.insights.${i.code}`, p);
  };
  return (
    <section className="card p-5" aria-labelledby="insights-title">
      <h2 id="insights-title" className="text-xl">{t('admin.dash.insights.title')}</h2>
      <p className="text-xs text-charcoal/60 mb-4">{t('admin.dash.insights.subtitle')}</p>
      {items.length ? (
        <ul className="grid md:grid-cols-2 gap-3">
          {items.map((i, n) => (
            <li key={`${i.code}-${n}`} className={`rounded-lg border-l-4 p-3 text-sm ${INSIGHT_TONE[i.severity]}`}>
              <span aria-hidden className="mr-1">{INSIGHT_ICON[i.severity]}</span>{text(i)}
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-charcoal/60">{t('admin.dash.insights.none')}</p>}
      <details className="mt-4 text-xs text-charcoal/60">
        <summary className="cursor-pointer">{t('admin.dash.insights.aiTitle')}</summary>
        <p className="mt-1">{t('admin.dash.insights.aiText')}</p>
      </details>
    </section>
  );
}
