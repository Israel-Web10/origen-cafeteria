// Mapa de la marca: MapLibre GL + OpenFreeMap (gratis, sin clave de API), pintado con la paleta y las tipografías de
// la web. El local es un círculo con su foto que cae con rebote y abre la tarjeta con dirección y horario.
// Se descarga aparte (import dinámico en pages/Visit.tsx): el resto de la web no carga la librería del mapa.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Map as MapLibre, Marker, NavigationControl, Popup, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useConfig, useCalmMotion } from '../context/ConfigContext';
import { brandMapStyle, MAP_FONTS } from '../lib/mapStyle';
import { assetUrl } from '../services/api';
import { DAYS, Hours, openStatus } from '../lib/hours';

setWorkerUrl(workerUrl);

// En pantallas anchas la tarjeta se abre a la derecha del marcador; en el celular, encima. "view" deja sitio para ella
const LAYOUT = {
  wide: { anchor: 'left' as const, offset: [48, -52] as [number, number], view: [-150, 70] as [number, number] },
  narrow: { anchor: 'bottom' as const, offset: [0, -96] as [number, number], view: [0, 130] as [number, number] },
};
const layoutFor = (el: HTMLElement) => LAYOUT[el.clientWidth >= 820 ? 'wide' : 'narrow'];
/** Distancia aproximada en metros (suficiente dentro de una ciudad). */
const metres = (aLat: number, aLng: number, bLat: number, bLng: number) => Math.hypot((aLat - bLat) * 111_320, (aLng - bLng) * 111_320 * Math.cos((aLat * Math.PI) / 180));
const VIEW = { zoom: 15.6, pitch: 52, bearing: -18 };

export default function BrandMap({ lat, lng, hours, directions }: { lat: number; lng: number; hours: Hours | null; directions: string | null }) {
  const { t, i18n } = useTranslation();
  const { config, settings, money } = useConfig();
  const calm = useCalmMotion();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const pin = useRef<{ marker: Marker; popup: Popup } | null>(null);
  const [card, setCard] = useState<HTMLElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [zone, setZone] = useState<number | null>(null);
  const locale = i18n.language;
  const photo = assetUrl(settings.facade_image_url) || '/media/gallery/interior-barra.webp';
  const label = settings.business_name || 'ORIGEN';
  const zones = useMemo(() => (settings.delivery_enabled === 'true' ? config?.deliveryZones ?? [] : [])
    .filter((z) => z.active && z.latitude != null && z.longitude != null), [config, settings.delivery_enabled]);
  const palette = settings.brand_palette;

  useEffect(() => {
    if (!box.current) return;
    let cancelled = false;
    let instance: MapLibre | null = null;
    let seen: IntersectionObserver | null = null;
    // Las letras del mapa se dibujan con las fuentes de la web: tienen que estar listas antes
    Promise.all([document.fonts.load(`16px "${MAP_FONTS.title}"`), document.fonts.load(`16px "${MAP_FONTS.text}"`)]).catch(() => {}).then(() => {
      if (cancelled || !box.current) return;
      try {
        instance = new MapLibre({
          container: box.current,
          style: brandMapStyle(locale),
          center: [lng, lat],
          ...(calm ? VIEW : { zoom: 12.4, pitch: 0, bearing: 0 }),
          cooperativeGestures: true, // con la rueda se sigue bajando por la página; el mapa se acerca con Ctrl + rueda
          attributionControl: { compact: false },
          locale: {
            'CooperativeGesturesHandler.WindowsHelpText': t('map.gestureCtrl'), 'CooperativeGesturesHandler.MacHelpText': t('map.gestureCmd'),
            'CooperativeGesturesHandler.MobileHelpText': t('map.gestureTouch'), 'NavigationControl.ZoomIn': t('map.zoomIn'), 'NavigationControl.ZoomOut': t('map.zoomOut'),
            'NavigationControl.ResetBearing': t('map.north'),
          },
        });
      } catch { setFailed(true); return; } // sin WebGL
      map.current = instance;
      instance.addControl(new NavigationControl({ visualizePitch: true }), 'top-right');

      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'map-pin';
      el.setAttribute('aria-label', t('map.openCard', { name: label }));
      const drop = document.createElement('span');
      drop.className = 'map-pin__drop';
      const img = document.createElement('img');
      img.src = photo;
      img.alt = '';
      drop.append(img);
      el.append(drop);
      const layout = layoutFor(box.current);
      const node = document.createElement('div');
      const popup = new Popup({ closeButton: false, closeOnClick: false, anchor: layout.anchor, offset: layout.offset, maxWidth: '320px', className: 'map-card' }).setDOMContent(node);
      const marker = new Marker({ element: el, anchor: 'bottom' }).setLngLat([lng, lat]);
      el.addEventListener('click', (e) => { e.stopPropagation(); marker.togglePopup(); });
      pin.current = { marker, popup };

      const arrive = () => {
        if (cancelled || !instance) return;
        marker.addTo(instance);
        marker.setPopup(popup);
        setCard(node);
        window.setTimeout(() => { if (!cancelled && !popup.isOpen()) marker.togglePopup(); }, calm ? 0 : 1050); // cuando termina el rebote
      };
      instance.on('load', () => {
        if (calm) { arrive(); return; }
        seen = new IntersectionObserver(([e]) => {
          if (!e.isIntersecting || !instance) return;
          seen?.disconnect();
          instance.flyTo({ center: [lng, lat], ...VIEW, offset: layout.view, duration: 2600, essential: true });
          instance.once('moveend', arrive);
        }, { threshold: 0.35 });
        seen.observe(box.current!);
      });
    });
    return () => { cancelled = true; seen?.disconnect(); instance?.remove(); map.current = null; pin.current = null; setCard(null); };
  }, [lat, lng, locale, palette, photo, label, calm, t]);

  // Barrios de entrega: un punto por zona; el elegido se destaca
  useEffect(() => {
    const m = map.current;
    if (!m || !card) return;
    // El barrio del propio local no lleva punto: quedaría debajo del marcador
    const markers = zones.filter((z) => metres(lat, lng, Number(z.latitude), Number(z.longitude)) > 300 || z.id === zone).map((z) => {
      const dot = document.createElement('div');
      dot.className = `map-zone${zone === z.id ? ' map-zone--on' : ''}`;
      dot.textContent = zone === z.id ? `${z.name} · ${money(z.cost_cents)}` : '';
      return new Marker({ element: dot, anchor: 'center' }).setLngLat([Number(z.longitude), Number(z.latitude)]).addTo(m);
    });
    return () => markers.forEach((k) => k.remove());
  }, [zones, zone, card, money, lat, lng]);

  const goTo = useCallback((id: number | null) => {
    const m = map.current;
    if (!m) return;
    setZone(id);
    const z = zones.find((x) => x.id === id);
    const target = z ? { center: [Number(z.longitude), Number(z.latitude)] as [number, number], zoom: 14.4, pitch: 45, bearing: 12 } : { center: [lng, lat] as [number, number], ...VIEW, offset: layoutFor(m.getContainer()).view };
    if (z && pin.current?.popup.isOpen()) pin.current.marker.togglePopup();
    if (!z && !pin.current?.popup.isOpen()) pin.current?.marker.togglePopup();
    m.flyTo({ ...target, duration: calm ? 0 : 1800 });
  }, [zones, lat, lng, calm]);

  if (failed) return <div className="h-full flex items-center justify-center bg-almond p-6 text-center text-charcoal/70">{t('map.unsupported')}</div>;
  return (
    <div className="absolute inset-0">
      <div ref={box} className="w-full h-full" role="region" aria-label={t('visit.map')} />
      {card && createPortal(<ShopCard hours={hours} directions={directions} photo={photo} illustrative={!settings.facade_image_url} />, card)}
      {zones.length > 0 && (
        <div className="absolute inset-x-0 bottom-9 z-10 flex gap-2 overflow-x-auto no-scrollbar px-4 sm:px-6 pb-1" role="group" aria-label={t('map.zones')}>
          <button onClick={() => goTo(null)} className={`chip shadow-soft ${zone === null ? 'chip-on' : 'bg-cream text-espresso border-espresso/10 hover:bg-almond'}`}>{label}</button>
          {zones.map((z) => (
            <button key={z.id} onClick={() => goTo(z.id)} aria-pressed={zone === z.id} className={`chip shadow-soft ${zone === z.id ? 'chip-on' : 'bg-cream text-espresso border-espresso/10 hover:bg-almond'}`}>{z.name}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function ShopCard({ hours, directions, photo, illustrative }: { hours: Hours | null; directions: string | null; photo: string; illustrative: boolean }) {
  const { t } = useTranslation();
  const { settings } = useConfig();
  const status = openStatus(hours, settings.timezone);
  const today = new Intl.DateTimeFormat('en-US', { timeZone: settings.timezone || 'America/Toronto', weekday: 'short' }).format(new Date()).toLowerCase().slice(0, 3);
  return (
    <article className="w-[272px] overflow-hidden rounded-card bg-cream text-charcoal font-body">
      <div className="relative h-24">
        <img src={photo} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-espresso/80 to-transparent" />
        <h2 className="absolute bottom-2 left-4 text-xl text-cream">{settings.business_name || 'ORIGEN'}</h2>
        {illustrative && <span className="absolute top-2 right-2 rounded-full bg-espresso/70 px-2 py-0.5 text-[10px] text-cream">{t('map.illustrative')}</span>}
      </div>
      <div className="p-4 pt-3 text-sm">
        <p className="font-medium text-espresso">{settings.address || t('visit.addressPending')}</p>
        <p className={`mt-1 text-xs font-semibold ${status.open ? 'text-olive' : 'text-rose'}`}>
          ● {status.open ? t('hours.openNow', { time: status.closesAt }) : status.opensAt ? t('hours.closedNow', { day: t(`days.${status.opensDay}`), time: status.opensAt }) : t('hours.closed')}
        </p>
        {hours && (
          <dl className="mt-2 text-xs">
            {DAYS.map((d) => (
              <div key={d} className={`justify-between py-0.5 ${d === today ? 'flex' : 'hidden md:flex'} ${d === today ? 'font-semibold text-espresso' : 'text-charcoal/65'}`}>
                <dt>{t(`days.${d}`)}</dt><dd className="tabular-nums">{hours[d].length ? hours[d].map(([a, b]) => `${a}–${b}`).join(', ') : t('hours.closed')}</dd>
              </div>
            ))}
          </dl>
        )}
        {directions && <a href={directions} target="_blank" rel="noopener noreferrer" className="btn-gold btn-sm w-full mt-3">{t('visit.directions')}</a>}
      </div>
    </article>
  );
}
