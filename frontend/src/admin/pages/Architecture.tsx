import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../services/api';
import { Modal } from '../../components/Modal';
import { PageHeader } from '../ui';
import { showcase } from '../showcaseContent';
import { ORDER_FLOW, type NodeId } from '../archModel';

const Architecture3D = lazy(() => import('../components/Architecture3D'));
const FLOW_STEP_MS = 1820; // tiempo que tarda la esfera en recorrer un tramo del modelo 3D

/** Arquitectura del sistema para el gerente: modelo 3D interactivo, estado en vivo, tecnología y diagramas UML. */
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
        <section className="relative rounded-card overflow-hidden bg-espresso shadow-soft">
          <div className="absolute inset-0 grain opacity-40 pointer-events-none" aria-hidden />
          <Suspense fallback={<div className="h-[520px] grid place-items-center text-cream/60 text-sm">…</div>}>
            <Architecture3D nodes={nodes} selected={selected} onSelect={setSelected} flow={flowOn ? ORDER_FLOW : null} className="h-[440px] sm:h-[520px]" />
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
              </dl>
            </motion.div>
          </AnimatePresence>
        </aside>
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
