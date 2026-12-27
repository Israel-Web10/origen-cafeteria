import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { downloadFile, errorMessage } from '../../services/api';
import { enqueueReport, listReportJobs, type PeriodParams, type ReportFormat, type ReportJob } from '../../services/adminService';
import { useToast } from '../../context/ToastContext';
import { useConfig } from '../../context/ConfigContext';
import { useAuth } from '../../context/AuthContext';
import { PeriodPicker, todayLocal } from '../PeriodPicker';
import { PageHeader } from '../ui';
import { formatDate } from '../../lib/format';

const TYPES = ['taxes', 'sales', 'orders', 'products', 'categories', 'top_products', 'bottom_products', 'payment_methods', 'inventory', 'movements',
  'cancellations', 'refunds', 'margins', 'comparison', 'audit'] as const;
const POLL_MS = 1500;
const active = (j: ReportJob) => j.status === 'queued' || j.status === 'running';

function size(bytes?: number | null) {
  if (!bytes) return '';
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Los reportes se generan en una cola del servidor (otro proceso): el panel no se congela y el resto de los
 * usuarios tampoco. Esta página encola, muestra el avance y descarga sola el archivo cuando está listo.
 */
export function Reports() {
  const { t, i18n } = useTranslation();
  const { notify } = useToast();
  const { settings } = useConfig();
  const { isAdmin } = useAuth();
  const [params, setParams] = useState<PeriodParams>({ period: 'monthly', date: todayLocal(settings.timezone) });
  const [locale, setLocale] = useState(i18n.language);
  const [jobs, setJobs] = useState<ReportJob[]>([]);
  const jobsRef = useRef<ReportJob[]>([]);
  const [sending, setSending] = useState<string | null>(null);
  // Trabajos pedidos en esta visita: se descargan solos al terminar (los de antes, con el botón)
  const autoDownload = useRef(new Set<number>());

  const show = (next: ReportJob[]) => { jobsRef.current = next; setJobs(next); };

  const download = useCallback(async (job: ReportJob) => {
    try { await downloadFile(`/reports/jobs/${job.id}/download`, {}, job.result_name || `origen-${job.params.type}.${job.params.format}`); }
    catch (e) { notify(errorMessage(e), 'error'); }
  }, [notify]);

  const refresh = useCallback(async () => {
    const next = await listReportJobs();
    const prev = jobsRef.current;
    for (const job of next) {
      const before = prev.find((p) => p.id === job.id);
      if (!before || !active(before)) continue;
      if (job.status === 'done' && autoDownload.current.delete(job.id)) {
        notify(t('admin.reports.ready', { name: t(`admin.reports.types.${job.params.type}`) }), 'success');
        download(job);
      }
      if (job.status === 'failed') notify(job.error || t('admin.reports.status.failed'), 'error');
    }
    show(next);
  }, [download, notify, t]);

  useEffect(() => { refresh().catch(() => {}); }, [refresh]);

  // Consulta el avance solo mientras haya algo en cola o generándose y con la pestaña visible. Cada consulta espera
  // a que termine la anterior y el intervalo crece (1,5 s → 15 s); a los 10 minutos sin terminar, avisa y para.
  const pending = jobs.some(active);
  useEffect(() => {
    if (!pending) return;
    let stopped = false;
    let delay = POLL_MS;
    let timer: ReturnType<typeof setTimeout>;
    const startedAt = Date.now();
    const tick = async () => {
      if (stopped) return;
      if (Date.now() - startedAt > 10 * 60_000) { notify(t('admin.reports.stuck'), 'error'); return; }
      if (document.visibilityState === 'visible') await refresh().catch(() => {});
      delay = Math.min(delay * 1.5, 15_000);
      if (!stopped) timer = setTimeout(tick, delay);
    };
    timer = setTimeout(tick, delay);
    return () => { stopped = true; clearTimeout(timer); };
  }, [pending, refresh, notify, t]);

  async function generate(type: string, format: ReportFormat) {
    setSending(`${type}.${format}`);
    try {
      const { job, reused } = await enqueueReport(type, format, { ...params, locale });
      autoDownload.current.add(job.id);
      if (reused) notify(t('admin.reports.reused'), 'info');
      show([job, ...jobsRef.current.filter((j) => j.id !== job.id)]);
    } catch (e) {
      notify(errorMessage(e), 'error');
    } finally {
      setSending(null);
    }
  }

  const runningFor = (type: string, format: ReportFormat) => jobs.some((j) => active(j) && j.params.type === type && j.params.format === format);

  return (
    <div>
      <PageHeader title={t('admin.nav.reports')} subtitle={t('admin.reports.subtitle')} />
      <PeriodPicker value={params} onChange={setParams} />
      <label className="inline-flex items-center gap-2 mb-6 text-sm"><span className="label !mb-0">{t('admin.reports.language')}</span>
        <select name="idioma-reporte" className="input !w-auto !py-1.5" value={locale} onChange={(e) => setLocale(e.target.value)}><option value="es">Español</option><option value="en">English</option><option value="fr">Français</option></select>
      </label>

      <div className="grid xl:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="grid sm:grid-cols-2 2xl:grid-cols-3 gap-4">
          {TYPES.filter((type) => type !== 'audit' || isAdmin).map((type) => (
            <div key={type} className="card p-5 flex flex-col">
              <h2 className="text-lg">{t(`admin.reports.types.${type}`)}</h2>
              <p className="text-sm text-charcoal/60 flex-1 mt-1">{t(`admin.reports.desc.${type}`)}</p>
              <div className="flex gap-2 mt-4">
                {(['pdf', 'xlsx'] as const).map((format) => {
                  const busy = sending === `${type}.${format}` || runningFor(type, format);
                  return (
                    <button key={format} className={`${format === 'pdf' ? 'btn-primary' : 'btn-outline'} btn-sm`} disabled={busy} aria-busy={busy}
                      onClick={() => generate(type, format)}>
                      {busy && <span className="inline-block h-3 w-3 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden />}
                      {format === 'pdf' ? 'PDF' : 'Excel'}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <aside className="card p-5 xl:sticky xl:top-24" aria-live="polite">
          <h2 className="text-lg">{t('admin.reports.queueTitle')}</h2>
          <p className="text-xs text-charcoal/55 mt-1 mb-4">{t('admin.reports.queueHint')}</p>
          {jobs.length === 0 ? (
            <p className="text-sm text-charcoal/50 py-6 text-center">{t('admin.reports.queueEmpty')}</p>
          ) : (
            <ul className="space-y-2">
              {jobs.map((job) => (
                <li key={job.id} className="rounded-xl border border-espresso/10 bg-white/60 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-espresso truncate">{t(`admin.reports.types.${job.params.type}`)}</p>
                      <p className="text-[11px] text-charcoal/55">
                        {job.params.format === 'pdf' ? 'PDF' : 'Excel'} · {formatDate(job.created_at, i18n.language, { timeStyle: 'short' })}
                        {job.status === 'done' && job.rows_count != null && <> · {t('admin.reports.rows', { count: job.rows_count })} · {size(job.result_size)}</>}
                      </p>
                    </div>
                    <StatusChip job={job} />
                  </div>
                  {job.status === 'done' && (
                    <button className="btn-outline btn-sm mt-2 w-full" onClick={() => download(job)}>{t('admin.reports.download')}</button>
                  )}
                  {job.status === 'failed' && (
                    <div className="mt-2">
                      {job.error && <p className="text-xs text-rose mb-2">{job.error}</p>}
                      <button className="btn-ghost btn-sm w-full" onClick={() => generate(job.params.type, job.params.format)}>{t('admin.reports.retry')}</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
      <p className="text-xs text-charcoal/50 mt-6">{t('admin.reports.note')}</p>
    </div>
  );
}

function StatusChip({ job }: { job: ReportJob }) {
  const { t } = useTranslation();
  const style = {
    queued: 'bg-almond text-espresso',
    running: 'bg-gold/20 text-gold-dark',
    done: 'bg-olive/15 text-olive',
    failed: 'bg-rose/10 text-rose',
  }[job.status];
  return (
    <span className={`badge shrink-0 !text-[11px] !px-2 !py-0.5 ${style}`}>
      {job.status === 'running' && <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden />}
      {t(`admin.reports.status.${job.status}`)}
    </span>
  );
}
