import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import type { TaxSummary } from '../../types';
import * as admin from '../../services/adminService';
import type { PeriodParams } from '../../services/adminService';
import { errorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfig } from '../../context/ConfigContext';
import { formatMoney, formatNumber, parseMoneyInput, taxLabel } from '../../lib/format';
import { PeriodPicker, todayLocal } from '../PeriodPicker';
import { CountUp, KpiCard, PageHeader } from '../ui';
import { PageLoading } from '../../components/Loading';

/** Impuestos: lo cobrado en el periodo, cuánto apartar y si ya toca registrarse para el GST/HST. */
export function Taxes() {
  const { t, i18n } = useTranslation();
  const { notify } = useToast();
  const { settings } = useConfig();
  const navigate = useNavigate();
  const lang = i18n.language;
  const [params, setParams] = useState<PeriodParams>({ period: 'quarterly', date: todayLocal(settings.timezone) });
  const [data, setData] = useState<TaxSummary | null>(null);
  const [itc, setItc] = useState('');

  useEffect(() => {
    if (params.period === 'custom' && (!params.from || !params.to)) return;
    let alive = true;
    admin.taxes(params).then((d) => alive && setData(d)).catch((e) => notify(errorMessage(e), 'error'));
    return () => { alive = false; };
  }, [params, notify]);
  if (!data) return <PageLoading />;

  const money = (c: number) => formatMoney(c, data.currency, lang);
  const credits = parseMoneyInput(itc || '0') ?? 0;
  const net = data.collected_cents - credits;
  const ratio = Math.min(1, data.four_quarters_cents / data.threshold_cents);
  async function report(format: 'pdf' | 'xlsx') {
    try { await admin.enqueueReport('taxes', format, { ...params, locale: lang }); notify(t('admin.dash.reportQueued'), 'info', { label: t('admin.nav.reports'), onClick: () => navigate('/admin/reportes') }); }
    catch (e) { notify(errorMessage(e), 'error'); }
  }

  return (
    <div className="max-w-6xl">
      <PageHeader title={t('admin.nav.taxes')} subtitle={t('admin.taxes.subtitle')} actions={<>
        <button className="btn-outline btn-sm" onClick={() => report('pdf')}>PDF</button><button className="btn-outline btn-sm" onClick={() => report('xlsx')}>Excel</button>
        <Link to="/admin/configuracion?tab=taxes" className="btn-primary btn-sm">{t('admin.nav.settings')}</Link></>} />
      <PeriodPicker value={params} onChange={setParams} filters={false} />
      {!data.registered && <p className="card mb-6 border-l-4 border-l-gold p-4 text-sm">{t('admin.taxes.off')}</p>}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <KpiCard label={t('admin.taxes.net')} value={money(data.net_cents)} amount={data.net_cents} format={money} hint={t('admin.taxes.orders', { count: data.orders })} />
        <KpiCard label={t('admin.taxes.collected')} value={money(data.collected_cents)} amount={data.collected_cents} format={money} hint={t('admin.taxes.collectedHint')} />
        <KpiCard label={t('admin.taxes.untaxed')} value={formatNumber(data.untaxed_orders, lang)} hint={t('admin.taxes.untaxedHint')} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
        <section className="card overflow-x-auto p-5">
          <h2 className="mb-3 text-xl">{t('admin.taxes.byRate')}</h2>
          <table className="table-base">
            <thead><tr><th>{t('admin.taxes.province')}</th><th>{t('admin.nav.taxes')}</th><th className="text-right">{t('admin.nav.orders')}</th><th className="text-right">{t('admin.taxes.base')}</th><th className="text-right">{t('admin.taxes.collected')}</th></tr></thead>
            <tbody>
              {data.lines.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-charcoal/50">{t('admin.taxes.empty')}</td></tr>}
              {data.lines.map((l) => <tr key={`${l.region}${l.code}${l.rate}`}><td>{l.region}</td><td>{taxLabel(l.code, l.rate, lang)}</td><td className="text-right">{l.orders}</td><td className="text-right font-mono">{money(l.base_cents)}</td><td className="text-right font-mono font-semibold">{money(l.tax_cents)}</td></tr>)}
            </tbody>
          </table>
          <p className="mt-4 text-xs text-charcoal/55">{t('admin.taxes.note')}</p>
        </section>
        <section className="relative overflow-hidden rounded-card bg-espresso p-6 text-cream">
          <div className="grain pointer-events-none absolute inset-0 opacity-50" aria-hidden />
          <div className="relative">
            <h2 className="text-xl text-cream">{t('admin.taxes.calculator')}</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between"><dt>{t('admin.taxes.collected')}</dt><dd className="font-mono">{money(data.collected_cents)}</dd></div>
              <div className="flex items-center justify-between gap-3"><dt><label htmlFor="itc">− {t('admin.taxes.itc')}</label></dt><dd><input id="itc" inputMode="decimal" value={itc} onChange={(e) => setItc(e.target.value)} placeholder="0.00" className="w-28 rounded-lg border border-cream/25 bg-cream/10 px-3 py-1.5 text-right font-mono text-cream placeholder:text-cream/40" /></dd></div>
              <div className="flex items-baseline justify-between border-t border-cream/20 pt-3"><dt className="font-semibold">{t(net >= 0 ? 'admin.taxes.toPay' : 'admin.taxes.toGet')}</dt><dd className="font-display text-3xl text-gold-light"><CountUp value={Math.abs(net)} format={money} /></dd></div>
            </dl>
            <p className="mt-4 text-xs text-cream/60">{t('admin.taxes.calculatorNote')}</p>
          </div>
        </section>
      </div>
      <section className="card mt-6 p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-xl">{t('admin.taxes.threshold')}</h2><p className="font-mono text-sm">{money(data.four_quarters_cents)} / {money(data.threshold_cents)}</p></div>
        <div className="mt-3 h-4 overflow-hidden rounded-full bg-almond" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)} aria-label={t('admin.taxes.threshold')}>
          <motion.div initial={{ width: 0 }} animate={{ width: `${ratio * 100}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} className={`h-full rounded-full ${ratio >= 1 ? 'bg-rose' : 'bg-gradient-to-r from-espresso-light to-gold'}`} />
        </div>
        <p className="mt-3 text-sm text-charcoal/70">{t(data.registered ? 'admin.taxes.registered' : ratio >= 1 ? 'admin.taxes.mustRegister' : 'admin.taxes.below', { number: data.tax_id })}</p>
      </section>
    </div>
  );
}
