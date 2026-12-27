import { lazy, Suspense, useEffect, useMemo, useState, type ComponentType } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../services/api';
import type { BearState } from '../../lib/bearMachine';
import type { BearProps } from '../../hooks/useLoginBear';
import { THEME_IDS, type ThemeId } from '../../themes/registry';
import { Modal } from '../../components/Modal';
import { PageHeader } from '../ui';
import { showcase, type StylePage } from '../showcaseContent';
import { ORDER_FLOW, type NodeId } from '../archModel';
import { StyleScene } from '../components/StyleScene';
import { ObjectsDemo } from '../components/ObjectsDemo';

const Architecture3D = lazy(() => import('../components/Architecture3D'));
const FLOW_STEP_MS = 1820; // tiempo que tarda la esfera en recorrer un tramo del modelo 3D
const STYLE_PAGES: StylePage[] = ['inicio', 'carta', 'promos', 'local'];
const BEAR_STATES: BearState[] = ['mirar', 'taparse', 'celebrar', 'triste'];
/** El osito de cada estilo: las mismas figuras de la web, que se descargan al elegirlas. */
const BEARS: Record<ThemeId, ComponentType<BearProps>> = {
  elegante: lazy(() => import('../../themes/elegante/EngravedBear')),
  original: lazy(() => import('../../themes/original/ChocolateBear').then((m) => ({ default: m.ChocolateBear }))),
  ochenta: lazy(() => import('../../themes/ochenta/LoginBear').then((m) => ({ default: m.LoginBear }))),
};

/** Arquitectura del sistema para el gerente: modelo 3D interactivo, estado en vivo, dónde está publicada, tecnología, diseño y diagramas UML. */
export function Architecture() {
  const { i18n } = useTranslation();
  const c = showcase(i18n.language).arch;
  const nodes = useMemo(() => c.nodes.map(({ id, label, sub }) => ({ id, label, sub })), [c]);
  const [selected, setSelected] = useState<NodeId>('api');
  const [flowOn, setFlowOn] = useState(false);
  const [step, setStep] = useState(0);
  const [health, setHealth] = useState<{ ok: boolean; uptime: number; version?: string } | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const info = c.nodes.find((n) => n.id === selected) ?? c.nodes[0];

  useEffect(() => {
    let alive = true;
    const load = () => Promise.all([
      api.get<{ status: string; db: string; uptime_s?: number }>('/health').then((r) => r.data).catch(() => ({ status: 'down', db: 'unreachable', uptime_s: 0 })),
      api.get<{ version: string }>('/version').then((r) => r.data.version).catch(() => undefined),
    ]).then(([h, version]) => alive && setHealth({ ok: h.db === 'ok', uptime: Math.round((h.uptime_s ?? 0) / 60), version }));
    load();
    const id = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30_000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  // Los textos del recorrido avanzan al ritmo de la esfera del modelo 3D
  useEffect(() => {
    if (!flowOn) return;
    setStep(0);
    const id = setInterval(() => setStep((s) => (s + 1) % c.flow.length), FLOW_STEP_MS);
    return () => clearInterval(id);
  }, [flowOn, c.flow.length]);

  return (
    <div>
      <PageHeader title={c.title} subtitle={c.subtitle} />

      <div className="flex flex-wrap gap-2 mb-5 text-xs" aria-live="polite">
        <span className="badge bg-olive/15 text-olive"><span className="h-1.5 w-1.5 rounded-full bg-olive animate-pulse motion-reduce:animate-none" aria-hidden /> {c.live}</span>
        {health && <span className={`badge ${health.ok ? 'bg-almond text-espresso' : 'bg-rose/10 text-rose'}`}>{health.ok ? c.dbOk : c.dbDown}</span>}
        {health && <span className="badge bg-almond text-espresso">{c.uptime.replace('{{min}}', String(health.uptime))}</span>}
        {health?.version && <span className="badge bg-almond text-espresso">API v1 · {health.version}</span>}
        <span className="badge bg-almond text-espresso">{c.queue}</span>
      </div>

      <div className="grid xl:grid-cols-[1fr_360px] gap-6 mb-8">
        <section className="relative rounded-card overflow-hidden bg-espresso shadow-soft xl:min-h-[520px]">
          <div className="absolute inset-0 grain opacity-40 pointer-events-none" aria-hidden />
          <Suspense fallback={<div className="h-[520px] grid place-items-center text-cream/60 text-sm">…</div>}>
            <Architecture3D nodes={nodes} zone={c.zone} selected={selected} onSelect={setSelected} flow={flowOn ? ORDER_FLOW : null} className="h-[440px] sm:h-[520px] xl:h-auto xl:absolute xl:inset-0" />
          </Suspense>
          <div className="absolute left-4 top-4 flex flex-wrap gap-2">
            <button className="btn-gold btn-sm" aria-pressed={flowOn} onClick={() => setFlowOn((f) => !f)}>{flowOn ? c.flowStop : c.flowCta}</button>
          </div>
          <p className="absolute right-4 top-5 text-[11px] text-cream/55 hidden sm:block">{c.dragHint}</p>
          <AnimatePresence initial={false}>
            {flowOn && (
              <motion.p key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="absolute inset-x-4 bottom-4 rounded-xl bg-espresso/85 border border-gold/30 px-4 py-3 text-sm text-cream backdrop-blur" role="status">
                <span className="text-gold-light font-semibold mr-2 tabular-nums">{step + 1}/{c.flow.length}</span>{c.flow[step]}
              </motion.p>
            )}
          </AnimatePresence>
        </section>

        <aside className="card p-5" aria-live="polite">
          <p className="text-xs text-charcoal/55 mb-2">{c.pick}</p>
          <div className="flex flex-wrap gap-1.5 mb-5">
            {c.nodes.map((n) => (
              <button key={n.id} onClick={() => setSelected(n.id)} aria-pressed={selected === n.id}
                className={`chip !px-3 !py-1.5 !text-xs ${selected === n.id ? 'chip-on' : 'chip-off'}`}>{n.label}</button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={info.id} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.2 }}>
              <h2 className="text-2xl">{info.label}</h2>
              <p className="text-sm text-charcoal/60">{info.sub}</p>
              <dl className="mt-4 space-y-4 text-sm">
                <div><dt className="font-semibold text-espresso">{c.whatLabel}</dt><dd className="text-charcoal/80 mt-0.5">{info.what}</dd></div>
                <div><dt className="font-semibold text-espresso">{c.techLabel}</dt><dd className="text-charcoal/80 mt-0.5">{info.tech}</dd></div>
                <div className="rounded-xl bg-gold/10 border border-gold/25 p-3"><dt className="font-semibold text-gold-dark">{c.factLabel}</dt><dd className="text-espresso mt-0.5">{info.fact}</dd></div>
                {info.plan && <div className="rounded-xl border-2 border-dashed border-espresso/25 p-3"><dt className="font-semibold text-espresso">{c.planLabel}</dt><dd className="text-charcoal/80 mt-0.5">{info.plan}</dd></div>}
              </dl>
            </motion.div>
          </AnimatePresence>
        </aside>
      </div>

      {/* Línea continua: lo que hay. Línea cortada: lo que todavía es un plan */}
      <h2 className="text-2xl mb-4">{c.deploy.title}</h2>
      <div className="grid lg:grid-cols-2 gap-6 mb-10">
        {([['now', 'border-2 border-espresso/15 bg-white/70'], ['plan', 'border-2 border-dashed border-espresso/30']] as const).map(([id, look]) => (
          <section key={id} className={`rounded-card p-5 sm:p-6 ${look}`}>
            <h3 className="text-xl">{c.deploy[id].title}</h3>
            <p className="text-sm text-charcoal/70 mt-1">{c.deploy[id].text}</p>
            <dl className="mt-4 text-sm divide-y divide-espresso/10">
              {c.deploy[id].items.map(([name, text]) => (
                <div key={name} className="grid sm:grid-cols-[9.5rem_1fr] gap-x-4 gap-y-0.5 py-2.5"><dt className="font-semibold text-espresso">{name}</dt><dd className="text-charcoal/80">{text}</dd></div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <h2 className="text-2xl mb-4">{c.stackTitle}</h2>
      <ul className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-10">
        {c.stack.map(([name, text]) => (
          <li key={name} className="rounded-card border border-espresso/10 bg-white/70 p-4">
            <p className="font-semibold text-espresso">{name}</p>
            <p className="text-sm text-charcoal/65 mt-1">{text}</p>
          </li>
        ))}
      </ul>

      <h2 className="text-2xl">{c.design.title}</h2>
      <p className="text-charcoal/75 mt-1 max-w-3xl">{c.design.text} <Link to="/admin/estilos" className="font-semibold text-espresso underline underline-offset-2">{c.design.choose}</Link></p>
      {THEME_IDS.map((style) => (
        <section key={style} className="mt-7">
          <h3 className="text-xl">{c.design[style].title}</h3>
          <p className="text-sm text-charcoal/75 mt-1 mb-4 max-w-3xl">{c.design[style].text}</p>
          <ul className="grid sm:grid-cols-2 xl:grid-cols-4 gap-x-5 gap-y-6">
            {STYLE_PAGES.map((id) => (
              <li key={id}>
                {style === 'ochenta'
                  ? <StyleScene page={id} className="aspect-[16/10] border-2 border-[#140a26]" />
                  : <img src={`/media/estilos/${style}-${id}-pc.webp`} alt="" loading="lazy" decoding="async" className="aspect-[16/10] w-full object-cover ring-1 ring-espresso/10" />}
                <h4 className="font-semibold text-base text-espresso mt-3">{c.design[style].pages[id][0]}</h4>
                <p className="text-sm text-charcoal/70 mt-0.5">{c.design[style].pages[id][1]}</p>
              </li>
            ))}
          </ul>
          {style === 'elegante' && <ObjectsDemo design={c.design} />}
        </section>
      ))}
      <p className="text-sm text-charcoal/75 mt-6 max-w-3xl">{c.design.rest} <Link to="/admin/configuracion?tab=brand" className="font-semibold text-espresso underline underline-offset-2">{c.design.restCta}</Link></p>
      <BearDemo design={c.design} />

      <h2 className="text-2xl">{c.umlTitle}</h2>
      <p className="text-sm text-charcoal/60 mb-4">{c.umlHint}</p>
      <ul className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        {Object.entries(c.uml).map(([file, title]) => (
          <li key={file}>
            <button className="group w-full text-left rounded-card overflow-hidden border border-espresso/10 bg-white hover:shadow-soft focus-visible:shadow-soft transition-shadow" onClick={() => setZoom(file)}>
              <img src={`/diagramas/${file}.webp`} alt={title} loading="lazy" className="aspect-[4/3] w-full object-contain bg-white p-2" />
              <span className="block px-3 py-2 text-sm text-espresso border-t border-espresso/5">{title}</span>
            </button>
          </li>
        ))}
      </ul>
      <Modal open={!!zoom} onClose={() => setZoom(null)} title={zoom ? c.uml[zoom] : ''} maxWidth="max-w-5xl">
        {zoom && <img src={`/diagramas/${zoom}.webp`} alt={c.uml[zoom]} className="w-full h-auto bg-white rounded-lg" />}
      </Modal>
    </div>
  );
}

/** El osito del inicio de sesión: se elige el estilo y uno de sus cuatro estados, y la tarjeta cuenta cuándo aparece. */
function BearDemo({ design }: { design: ReturnType<typeof showcase>['arch']['design'] }) {
  const { t } = useTranslation();
  const [style, setStyle] = useState<ThemeId>('elegante');
  const [state, setState] = useState<BearState>('mirar');
  const [gaze, setGaze] = useState<number | null>(null);
  const Bear = BEARS[style];
  const chip = (on: boolean) => `chip ${on ? 'bg-gold text-espresso border-gold' : 'border-cream/30 text-cream hover:bg-cream/10'}`;
  return (
    <section className="mt-8 mb-10 rounded-card bg-espresso text-cream px-5 py-6 sm:p-8 grid lg:grid-cols-2 gap-x-10 gap-y-8 items-center" onPointerLeave={() => setGaze(null)}
      onPointerMove={(e) => { const box = e.currentTarget.getBoundingClientRect(); setGaze(Math.round((((e.clientX - box.left) / box.width) * 2 - 1) * 20) / 20); }}>
      <div>
        <h2 className="text-2xl text-cream">{design.bearTitle}</h2>
        <p className="text-cream/75 mt-1">{design.bearText}</p>
        <div className="flex flex-wrap gap-2 mt-5" role="group" aria-label={t('admin.styles.form.style')}>
          {THEME_IDS.map((id) => <button key={id} onClick={() => setStyle(id)} aria-pressed={style === id} className={chip(style === id)}>{t(`admin.styles.themes.${id}.name`)}</button>)}
        </div>
        <div className="flex flex-wrap gap-2 mt-3" role="group" aria-label={design.bearTitle}>
          {BEAR_STATES.map((id) => <button key={id} onClick={() => setState(id)} aria-pressed={state === id} className={chip(state === id)}>{design.bear[id][0]}</button>)}
        </div>
        <p className="text-sm text-cream/70 mt-5 max-w-lg">{design.calm}</p>
      </div>
      <div className="w-full max-w-md mx-auto [&_.osito-lugar]:!left-[calc(50%-var(--ancho)/2)]">
        <div className="flex h-72 flex-col justify-end">
          <Suspense fallback={null}>
            {style === 'elegante'
              ? <div className="mb-4 grid flex-1 rounded-xl bg-[#143526] ring-1 ring-inset ring-[#c9a35c]/60"><Bear state={state} gaze={gaze} /></div>
              : <Bear key={style} state={state} gaze={gaze} />}
          </Suspense>
        </div>
        <div className="relative rounded-2xl border border-cream/20 bg-espresso-light px-5 py-4 min-h-[6.5rem]" aria-live="polite">
          <p className="font-semibold text-gold-light">{design.bear[state][0]}</p>
          <p className="text-cream/85 mt-1">{design.bear[state][1]}</p>
        </div>
      </div>
    </section>
  );
}
