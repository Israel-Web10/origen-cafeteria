// Ubicación, horarios y contacto.
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CityMap } from '../components/StreetScene';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { useConfig, useCalmMotion } from '../context/ConfigContext';
import { DAYS, openStatus, parseHours } from '../lib/hours';

const BrandMap = lazy(() => import('../components/BrandMap')); // la librería del mapa solo se descarga en esta página

export function Visit() {
  const { t } = useTranslation();
  const { settings, config, money } = useConfig();
  const calm = useCalmMotion();
  const hours = parseHours(settings.opening_hours);
  const status = openStatus(hours, settings.timezone);
  const { latitude: lat, longitude: lng } = settings;
  const mapsHref = settings.gmaps_link && /^https:\/\//.test(settings.gmaps_link)
    ? settings.gmaps_link
    : lat && lng ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}` : null;
  const todayKey = new Intl.DateTimeFormat('en-US', { timeZone: settings.timezone || 'America/Toronto', weekday: 'short' }).format(new Date()).toLowerCase().slice(0, 3);
  const zones = settings.delivery_enabled === 'true' ? (config?.deliveryZones ?? []).filter((z) => z.active) : [];
  // Mientras carga el mapa real (o si falla) se ve el ilustrado, que continúa el movimiento de la portada
  const sketch = <CityMap className="w-full h-full" pinLabel={settings.business_name || 'ORIGEN'} />;

  return (
    <div>
      <section className="bg-espresso text-cream pt-[var(--header-h)]">
        <div className="section py-10 md:py-14 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <motion.div initial={calm ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <p className="eyebrow !text-gold-light mb-3">{t('visit.eyebrow')}</p>
            <h1 className="text-4xl md:text-6xl text-cream">{t('visit.title')}</h1>
            <p className="text-cream/80 mt-3 max-w-xl text-lg">{settings.address || t('visit.addressPending')}</p>
          </motion.div>
          <span className={`badge self-start md:self-end ${status.open ? 'bg-olive text-cream' : 'bg-rose text-cream'}`}>
            ● {status.open ? t('hours.openNow', { time: status.closesAt }) : status.opensAt ? t('hours.closedNow', { day: t(`days.${status.opensDay}`), time: status.opensAt }) : t('hours.closed')}
          </span>
        </div>
      </section>

      {/* Mapa a todo el ancho */}
      <section className="relative w-full h-[78vh] min-h-[560px] max-h-[820px] overflow-hidden bg-almond" aria-label={t('visit.map')}>
        {lat && lng ? (
          <ErrorBoundary fallback={sketch}>
            <Suspense fallback={sketch}><BrandMap lat={Number(lat)} lng={Number(lng)} hours={hours} directions={mapsHref} /></Suspense>
          </ErrorBoundary>
        ) : (
          <>{sketch}<p className="absolute inset-x-0 bottom-6 text-center text-sm text-espresso">{t('visit.mapPending')}</p></>
        )}
      </section>

      <div className="section py-14 grid lg:grid-cols-3 gap-6">
        <section className="card p-6">
          <h2 className="text-2xl mb-4">{t('footer.hours')}</h2>
          {hours ? (
            <dl className="divide-y divide-espresso/10">
              {DAYS.map((d) => (
                <div key={d} className={`flex justify-between py-2 ${d === todayKey ? 'font-semibold text-espresso' : 'text-charcoal/70'}`}>
                  <dt>{t(`days.${d}`)}{d === todayKey ? ` · ${t('hours.today')}` : ''}</dt>
                  <dd>{hours[d].length ? hours[d].map(([a, b]) => `${a}–${b}`).join(', ') : t('hours.closed')}</dd>
                </div>
              ))}
            </dl>
          ) : <p className="text-charcoal/60">{t('hours.notConfigured')}</p>}
          <p className="text-xs text-charcoal/50 mt-3">{t('visit.timezone', { tz: settings.timezone })}</p>
        </section>
        <section className="card p-6">
          <h2 className="text-2xl mb-4">{t('map.zones')}</h2>
          {zones.length ? (
            <ul className="divide-y divide-espresso/10">
              {zones.map((z) => (
                <li key={z.id} className="flex justify-between gap-3 py-2 text-charcoal/80">
                  <span>{z.name}</span><span className="font-mono text-sm whitespace-nowrap">{money(z.cost_cents)} · ~{z.estimated_time_minutes} min</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-charcoal/60">{t('map.pickupOnly')}</p>}
        </section>
        <section className="card p-6">
          <h2 className="text-2xl mb-4">{t('footer.contact')}</h2>
          <ul className="space-y-2 text-charcoal/80">
            {settings.phone && <li>📞 <a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`} className="underline">{settings.phone}</a></li>}
            {settings.whatsapp && <li>💬 <a href={`https://wa.me/${settings.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="underline">WhatsApp</a></li>}
            {settings.email && <li>✉️ <a href={`mailto:${settings.email}`} className="underline">{settings.email}</a></li>}
            {!settings.phone && !settings.email && !settings.whatsapp && <li className="text-charcoal/50">{t('visit.contactPending')}</li>}
          </ul>
          <div className="flex flex-wrap gap-3 mt-5">
            {mapsHref && <a href={mapsHref} target="_blank" rel="noopener noreferrer" className="btn-primary">{t('visit.directions')}</a>}
            <Link to="/preguntas-frecuentes" className="btn-outline">{t('nav.faq')}</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
