// Escena exterior: la calle frente a ORIGEN, en cel shading como el resto del inicio.
//
// La fachada es una ILUSTRACIÓN ORIGINAL de la marca (no una foto de otro local): public/media/anime/fachada.svg.
// Si el gerente sube una foto real de la fachada (Configuración → Identidad visual), se muestra la foto en su lugar.
// El nombre, el letrero de abierto/cerrado y la hora del día (atardecer o noche) salen de los datos reales del negocio.
//
// Movimientos de cámara:
//  - "Entrar": la cámara avanza hasta la puerta y la atraviesa (luego se ve el interior).
//  - "Ubicación": la cámara se inclina hacia arriba hasta una vista aérea y el mapa se
//    desplaza hasta el pin del local, antes de abrir la página Visítanos.
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, useAnimationControls, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { useConfig, useCalmMotion } from '../context/ConfigContext';
import { assetUrl } from '../services/api';
import { openStatus, parseHours } from '../lib/hours';
import { useAmbientParallax } from '../lib/ambientMotion';

function hourIn(timeZone: string) {
  const h = new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', hour12: false }).format(new Date());
  return Number(h) % 24;
}

/** Mapa ilustrado de la zona (calles genéricas, sin nombres inventados) con el pin del local. `pop`: colores y tinta del inicio.
 *  `pulse`: el círculo que late bajo el pin. */
export function CityMap({ className = '', pinLabel = 'ORIGEN', pop = false, pulse = true }: { className?: string; pinLabel?: string; pop?: boolean; pulse?: boolean }) {
  const ink = pop ? { stroke: '#140a26', strokeWidth: 5 } : {};
  const road = pop ? '#fff4e0' : '#fffaf0';
  return (
    <svg viewBox="0 0 1600 1000" className={className} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1600" height="1000" fill={pop ? '#fff4e0' : '#efe6d6'} />
      {/* manzanas */}
      {Array.from({ length: 9 }).map((_, r) =>
        Array.from({ length: 12 }).map((__, c) => (
          <rect key={`${r}-${c}`} x={c * 140 + 18} y={r * 120 + 14} width="112" height="92" rx={pop ? 0 : 6} {...ink}
            fill={pop ? ['#ff9db5', '#ffd996', '#a6e8ee', '#ffb347', '#ffc2a1'][(r * 7 + c * 3) % 5] : (r * 7 + c * 3) % 11 === 0 ? '#cfe0b8' : '#e2d6c2'} />
        )),
      )}
      {/* avenidas principales */}
      {pop && <path d="M-50 640 C 300 560, 700 700, 1650 470 M520 -40 L 760 1040" stroke="#140a26" strokeWidth="56" fill="none" />}
      <path d="M-50 640 C 300 560, 700 700, 1650 470" stroke={road} strokeWidth="46" fill="none" />
      <path d="M-50 640 C 300 560, 700 700, 1650 470" stroke={pop ? '#ff5e8a' : '#d9c7a7'} strokeWidth={pop ? 5 : 2} strokeDasharray="18 14" fill="none" />
      <path d="M520 -40 L 760 1040" stroke={road} strokeWidth="38" />
      {/* río */}
      {pop && <path d="M-40 140 C 260 220, 420 80, 700 170 S 1200 260, 1650 120" stroke="#140a26" strokeWidth="52" fill="none" />}
      <path d="M-40 140 C 260 220, 420 80, 700 170 S 1200 260, 1650 120" stroke={pop ? '#3ec1d3' : '#a9c8d8'} strokeWidth={pop ? 42 : 30} fill="none" />
      {/* plaza */}
      <circle cx="1120" cy="300" r="70" fill={pop ? '#3ec1d3' : '#cfe0b8'} stroke={pop ? '#140a26' : '#fffaf0'} strokeWidth={pop ? 6 : 10} />
      {/* pin del local */}
      <g transform="translate(800 520)">
        <circle r="120" fill="rgb(var(--c-gold))" opacity="0.18">
          {pulse && <animate attributeName="r" values="60;130;60" dur="2.6s" repeatCount="indefinite" />}
          {pulse && <animate attributeName="opacity" values="0.35;0;0.35" dur="2.6s" repeatCount="indefinite" />}
        </circle>
        <path d="M0 0 C -34 -46 -46 -64 -46 -86 A 46 46 0 1 1 46 -86 C 46 -64 34 -46 0 0 Z" fill={pop ? '#ff5e8a' : 'rgb(var(--c-espresso))'} {...ink} />
        <circle cy="-88" r="20" fill="rgb(var(--c-gold))" {...ink} />
        <rect x="-78" y="16" width="156" height="40" rx={pop ? 0 : 20} fill="rgb(var(--c-espresso))" {...ink} />
        <text y={pop ? 46 : 43} textAnchor="middle" fontFamily={pop ? 'Anton, Impact, sans-serif' : 'Fraunces, serif'} fontSize="24" letterSpacing={pop ? 2 : 5} fill="rgb(var(--c-cream))">{pinLabel}</text>
      </g>
    </svg>
  );
}

const INK = '#140a26';
/** El edificio se dibuja un poco más chico, apoyado en la acera (igual que en fachada.svg). */
const BUILDING = 'translate(986 842) scale(.92) translate(-986 -842)';
/** Guirnaldas de luces: de la farola a la esquina y de la otra esquina hacia afuera de la escena. */
const LIGHTS = [[500, 392, 628, 330], [1343, 330, 1660, 300]].flatMap(([x1, y1, x2, y2], g) => Array.from({ length: g ? 9 : 4 }, (_, i) => {
  const k = (i + 0.7) / (g ? 9.4 : 4.4);
  return { x: x1 + (x2 - x1) * k, y: y1 + (y2 - y1) * k + Math.sin(k * Math.PI) * 34, i };
}));

/** Lo que cambia con los datos del negocio: nombre del letrero, abierto o cerrado, y el vapor de la taza del techo. */
function FacadeSigns({ name, isOpen, openLabel }: { name: string; isOpen: boolean; openLabel: string }) {
  const size = Math.min(66, 830 / Math.max(6, name.length));
  return (
    <g transform={BUILDING}>
      <g fontFamily="Anton, Impact, sans-serif" textAnchor="middle" fontSize={size} letterSpacing={size * 0.14}>
        <text x="994" y={354 + size * 0.42} fill="#ff5e8a">{name.toUpperCase()}</text>
        <text x="990" y={354 + size * 0.36} fill="#fff4e0">{name.toUpperCase()}</text>
      </g>
      <g transform="translate(986 618) rotate(-4)">
        <path d="M-40 -22L0 -52L40 -22" fill="none" stroke={INK} strokeWidth="4" />
        <rect x="-68" y="-22" width="136" height="44" fill={isOpen ? '#3ec1d3' : '#ff5e8a'} stroke={INK} strokeWidth="5" />
        <text y="10" textAnchor="middle" fontFamily="Anton, Impact, sans-serif" fontSize="26" letterSpacing="2" fill={INK}>{openLabel.toUpperCase()}</text>
      </g>
      {[-44, 0, 44].map((dx, i) => (
        <g key={dx} transform={`translate(${986 + dx} 92)`}>
          <g className="humo80" style={{ animationDelay: `${i * -1.1}s` }} fill="none" strokeLinecap="round">
            <path d="M0 0c-18 -18 20 -30 0 -52c-12 -14 8 -24 3 -36" stroke={INK} strokeWidth="17" />
            <path d="M0 0c-18 -18 20 -30 0 -52c-12 -14 8 -24 3 -36" stroke="#fff4e0" strokeWidth="9" />
          </g>
        </g>
      ))}
    </g>
  );
}

export function StreetScene({ onEnter }: { onEnter: () => void }) {
  const { t } = useTranslation();
  const { settings } = useConfig();
  const calm = useCalmMotion();
  const navigate = useNavigate();
  const camera = useAnimationControls();
  const mapCam = useAnimationControls();
  const [mode, setMode] = useState<'idle' | 'entering' | 'locating'>('idle');
  const tz = settings.timezone || 'America/Toronto';
  const night = useMemo(() => { const h = hourIn(tz); return h < 6 || h >= 19; }, [tz]);
  const status = openStatus(parseHours(settings.opening_hours), tz);
  const name = settings.business_name || 'ORIGEN';
  const photo = assetUrl(settings.facade_image_url);
  // En celular la escena se corre para que la fachada quede entera sobre el texto
  const [narrow] = useState(() => window.matchMedia('(max-width: 767px)').matches);

  // Parallax por puntero (capas a distinta profundidad)
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const far = { x: useSpring(useTransform(px, [-1, 1], [-8, 8]), { stiffness: 50, damping: 20 }), y: useSpring(useTransform(py, [-1, 1], [-4, 4]), { stiffness: 50, damping: 20 }) };
  const mid = { x: useSpring(useTransform(px, [-1, 1], [-20, 20]), { stiffness: 50, damping: 20 }), y: useSpring(useTransform(py, [-1, 1], [-8, 8]), { stiffness: 50, damping: 20 }) };
  const near = { x: useSpring(useTransform(px, [-1, 1], [-42, 42]), { stiffness: 50, damping: 20 }), y: useSpring(useTransform(py, [-1, 1], [-14, 14]), { stiffness: 50, damping: 20 }) };
  const sceneRef = useRef<HTMLElement>(null);
  useAmbientParallax(px, py, !calm, sceneRef);

  const withTimeout = (p: Promise<unknown>, ms: number) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

  async function enter() {
    if (calm) { onEnter(); return; }
    setMode('entering');
    // La cámara avanza hacia la puerta (centro del edificio) y la atraviesa
    await withTimeout(camera.start({ scale: 4.2, y: '-6%', filter: 'brightness(1.5) blur(6px)', transition: { duration: 1.05, ease: [0.55, 0, 0.25, 1] } }), 1300);
    onEnter();
  }

  async function locate() {
    if (calm) { navigate('/visitanos'); return; }
    setMode('locating');
    // La calle se inclina hacia abajo (cámara mirando desde el aire) y aparece el mapa
    await withTimeout(Promise.all([
      camera.start({ rotateX: 62, y: '38%', scale: 0.55, opacity: 0, transition: { duration: 1.1, ease: [0.5, 0, 0.3, 1] } }),
      mapCam.start({ opacity: 1, scale: [2.6, 1.15], x: ['18%', '0%'], y: ['-14%', '0%'], transition: { duration: 1.8, ease: [0.3, 0, 0.2, 1] } }),
    ]), 2100);
    navigate('/visitanos');
  }

  const art = '/media/anime/';

  return (
    <section ref={sceneRef} className="calle80" aria-label={t('home.street.label')}>
      <div className="calle80-escena" style={{ perspective: '1100px', perspectiveOrigin: '50% 60%' }}>
        {/* Mapa (vista aérea) que aparece al buscar la ubicación */}
        <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={mapCam} style={{ transformOrigin: '50% 52%' }}>
          <CityMap className="w-full h-full" pinLabel={name} pop pulse={mode !== 'idle'} />
        </motion.div>

        <motion.div className="absolute inset-0" animate={camera} style={{ transformOrigin: narrow ? '52% 70%' : '62% 70%', transformStyle: 'preserve-3d' }}>
          <svg viewBox={narrow ? '186 0 1600 1000' : '0 0 1600 1000'} preserveAspectRatio="xMidYMax slice" className="absolute inset-0 w-full h-full" role="img" aria-label={t('home.street.alt', { name })}>
            <image href={`${art}${night ? 'calle-noche' : 'calle-dia'}.svg`} x="-120" y="-70" width="1840" height="1150" />
            {/* Horizonte de Toronto (capa lejana) */}
            <motion.g style={calm ? undefined : far}><image href={`${art}ciudad-lejos.svg`} width="2700" height="720" transform="translate(2070 180) scale(-1 1)" /></motion.g>
            {/* Barrio (capa media): casas y edificios vecinos */}
            <motion.g style={calm ? undefined : mid}><image href={`${art}barrio.svg`} x="-20" y="0" width="1640" height="1025" /></motion.g>
            {/* Edificio de ORIGEN (o foto real de la fachada) */}
            <motion.g style={calm ? undefined : near}>
              <image href={`${art}fachada.svg`} x="-100" y="0" width="1800" height="1000" />
              {photo ? (
                <>
                  <image href={photo} x="560" y="160" width="980" height="690" preserveAspectRatio="xMidYMid slice" />
                  <rect x="560" y="160" width="980" height="690" fill="none" stroke={INK} strokeWidth="12" />
                </>
              ) : (
                <>
                  <path d="M500 392Q560 414 628 330M1343 330Q1500 376 1660 300" stroke={INK} strokeWidth="4" fill="none" />
                  {LIGHTS.map((l, i) => <circle key={i} cx={l.x} cy={l.y + 8} r="9" fill="#ffd996" stroke={INK} strokeWidth="4" className="animate-flicker" style={{ animationDelay: `${(l.i % 5) * 0.6}s` }} />)}
                  <FacadeSigns name={name} isOpen={status.open} openLabel={status.open ? t('home.street.open') : t('home.street.closed')} />
                </>
              )}
            </motion.g>
          </svg>
        </motion.div>
      </div>

      <div className="calle80-corte md:hidden" aria-hidden />
      <motion.div
        className="absolute inset-x-0 bottom-0 z-10 section pb-8 sm:pb-14"
        animate={{ opacity: mode === 'idle' ? 1 : 0, y: mode === 'idle' ? 0 : 30 }}
        transition={{ duration: 0.4 }}
      >
        <p className="ep-linea ep mb-3"><span>{settings.slogan || t('home.eyebrow')}</span></p>
        <h2 className="titular titular-tinta titular-medio max-w-md mb-5 md:mb-6">{t('home.street.title', { name })}</h2>
        <div className="flex flex-wrap gap-3 max-sm:gap-2.5">
          <button className="btn-gold text-base !px-8 !py-4 max-sm:!py-3 max-sm:w-full" onClick={enter} disabled={mode !== 'idle'}>{t('home.street.enter')} <span aria-hidden>→</span></button>
          <button className="btn-glass" onClick={locate} disabled={mode !== 'idle'}>📍 {t('home.street.locate')}</button>
          <button className="btn-primary" onClick={() => navigate('/carta')} disabled={mode !== 'idle'}>{t('home.ctaMenu')}</button>
        </div>
        <p className="w-fit max-w-[75%] text-[11px] text-cream bg-[var(--tinta)] px-2 py-0.5 mt-4">{photo ? t('home.street.photoNote') : t('home.street.illustration')}</p>
      </motion.div>
    </section>
  );
}
