// "Nuestra historia" contada como un recorrido: portada con video, índice de capítulos que sigue la lectura,
// títulos que se revelan palabra por palabra, fotos que se descubren y se mueven a distinta velocidad, tarjetas que
// entran desde los costados y una frase que se ilumina al desplazar. Desplazamiento suave con inercia (Lenis) en la
// computadora; en el celular, el desplazamiento nativo y todas las animaciones (no dependen del ratón).
//
// El texto sale de Contenido → "Nuestra historia" (editable por idioma). Cada "## Título" es un capítulo; dentro:
// párrafos, listas "- **Título** — texto" (tarjetas), "> frase" (frase destacada) e ![texto](/media/... "pie") (fotos).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion';
import Lenis from 'lenis';
import type { Locale, Page } from '../types';
import { getPage } from '../services/contentService';
import { assetUrl } from '../services/api';
import { useCalmMotion } from '../context/ConfigContext';
import { PageLoading } from '../components/Loading';
import { inline, parseImageLine, type MdImage } from '../components/Markdown';
import { CacaoPod, ChocolateSquare, CoffeeBean, LogoMark } from '../components/Brand';
import { isTouchDevice } from '../lib/ambientMotion';
import { ScrollSequence, type SequenceFrames } from '../components/ScrollSequence';

// Portada: la leche cae en la taza (cuadros de media/video/carta.mp4, generados con scripts/video-frames.mjs)
const POUR: SequenceFrames = { desktop: { n: 64, dir: '/media/secuencia/vertido/d/' }, mobile: { n: 48, dir: '/media/secuencia/vertido/m/' } };

// ---------- Contenido: Markdown → capítulos ----------
type Card = { title?: string; text: string };
type Block = { kind: 'p'; text: string } | { kind: 'cards'; items: Card[] } | { kind: 'quote'; text: string } | { kind: 'images'; images: MdImage[] };
interface Chapter { id: string; title: string; blocks: Block[] }

const slugify = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'capitulo';

function parseCard(raw: string): Card {
  const m = /^\*\*([^*]+)\*\*\s*(?:[—–:-]\s*)?(.*)$/.exec(raw.trim());
  return m ? { title: m[1].trim(), text: m[2].trim() } : { text: raw.trim() };
}

export function parseStory(body: string): { intro: string[]; chapters: Chapter[] } {
  const intro: string[] = [];
  const chapters: Chapter[] = [];
  let current: Chapter | null = null;
  let para: string[] = [];
  const push = (b: Block) => {
    if (!current) { if (b.kind === 'p') intro.push(b.text); return; }
    const last = current.blocks[current.blocks.length - 1];
    if (b.kind === 'images' && last?.kind === 'images') last.images.push(...b.images);
    else if (b.kind === 'cards' && last?.kind === 'cards') last.items.push(...b.items);
    else current.blocks.push(b);
  };
  const flush = () => { if (para.length) { push({ kind: 'p', text: para.join(' ') }); para = []; } };
  for (const raw of body.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (/^#{1,3} /.test(line)) {
      flush();
      const title = line.replace(/^#{1,3} /, '');
      let id = slugify(title);
      while (chapters.some((c) => c.id === id)) id += '-2';
      current = { id, title, blocks: [] };
      chapters.push(current);
      continue;
    }
    const img = parseImageLine(line);
    if (img) { flush(); push({ kind: 'images', images: [img] }); continue; }
    if (/^[-*] /.test(line)) { flush(); push({ kind: 'cards', items: [parseCard(line.slice(2))] }); continue; }
    if (line.startsWith('> ')) { flush(); push({ kind: 'quote', text: line.slice(2) }); continue; }
    para.push(line);
  }
  flush();
  return { intro, chapters };
}

// ---------- Piezas animadas ----------
const EASE = [0.22, 1, 0.36, 1] as const;

/** Título que sube palabra por palabra desde una máscara. */
function RevealWords({ text, className = '', delay = 0, calm }: { text: string; className?: string; delay?: number; calm: boolean }) {
  if (calm) return <span className={className}>{text}</span>;
  const words = text.split(' ');
  // La detección "en pantalla" la hace el renglón: cada palabra empieza escondida bajo su máscara y, para el
  // navegador, una palabra recortada nunca está a la vista (con whileInView en cada palabra no aparecían)
  return (
    <motion.span className={className} aria-label={text} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.3 }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: delay } } }}>
      {words.map((w, i) => (
        <span key={i} className="inline-block overflow-hidden align-bottom pb-[0.08em] -mb-[0.08em]" aria-hidden>
          <motion.span className="inline-block" variants={{ hidden: { y: '105%' }, show: { y: '0%', transition: { duration: 0.9, ease: EASE } } }}>
            {w}{i < words.length - 1 ? ' ' : ''}
          </motion.span>
        </span>
      ))}
    </motion.span>
  );
}

/** Aparece desplazándose desde abajo o desde un costado al entrar en pantalla (como los "fadeIn" de la referencia). */
function Reveal({ children, from = 'up', delay = 0, className = '', calm }: { children: ReactNode; from?: 'up' | 'left' | 'right'; delay?: number; className?: string; calm: boolean }) {
  if (calm) return <div className={className}>{children}</div>;
  const offset = from === 'up' ? { y: 40 } : { x: from === 'left' ? -60 : 60 };
  return (
    <motion.div className={className} initial={{ opacity: 0, ...offset }} whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 0.25 }} transition={{ duration: 0.9, ease: EASE, delay }}>
      {children}
    </motion.div>
  );
}

/** Foto que se descubre (recorte que se abre) y se mueve más lento que la página. */
function StoryImage({ image, speed, className = '', calm, tall }: { image: MdImage; speed: number; className?: string; calm: boolean; tall?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [`${-8 * speed}%`, `${8 * speed}%`]);
  const frameY = useTransform(scrollYProgress, [0, 1], [60 * speed, -60 * speed]);
  return (
    <motion.figure ref={ref} className={className} style={calm ? undefined : { y: frameY }}>
      <motion.div className={`relative overflow-hidden rounded-[1.75rem] shadow-lift ${tall ? 'aspect-[4/5]' : 'aspect-[4/3]'}`}
        initial={calm ? false : { clipPath: 'inset(16% 12% 16% 12% round 28px)' }}
        whileInView={{ clipPath: 'inset(0% 0% 0% 0% round 28px)' }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 1.2, ease: EASE }}>
        <motion.img src={assetUrl(image.src)} alt={image.alt} loading="lazy" decoding="async" draggable={false}
          className="absolute inset-0 h-[118%] w-full object-cover -top-[9%]" style={calm ? undefined : { y }} />
      </motion.div>
      {image.caption && <figcaption className="mt-3 text-xs opacity-70">{image.caption}</figcaption>}
    </motion.figure>
  );
}

/** Palabra de la frase destacada: se ilumina según avanza el desplazamiento. */
function LitWord({ word, range, progress }: { word: string; range: [number, number]; progress: MotionValue<number> }) {
  const opacity = useTransform(progress, range, [0.16, 1]);
  return <motion.span style={{ opacity }}>{word} </motion.span>;
}

function ScrollQuote({ text, calm, tone }: { text: string; calm: boolean; tone: Tone }) {
  const ref = useRef<HTMLQuoteElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.9', 'end 0.45'] });
  const words = text.replace(/\*\*/g, '').split(' ');
  return (
    <blockquote ref={ref} className={`my-16 md:my-24 font-display text-[1.9rem] leading-[1.15] sm:text-5xl lg:text-6xl max-w-5xl ${TONES[tone].quote}`}>
      <span className="text-gold text-6xl leading-none align-top mr-1" aria-hidden>“</span>
      {calm ? text.replace(/\*\*/g, '') : words.map((w, i) => <LitWord key={i} word={w} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} />)}
    </blockquote>
  );
}

// ---------- Temas de los capítulos (alternan como en la referencia: claro, oscuro, café con leche) ----------
type Tone = 'cream' | 'espresso' | 'almond';
// Los títulos llevan su color explícito: los estilos base pintan h1–h3 de café oscuro (invisibles sobre fondo oscuro)
const TONES: Record<Tone, { section: string; heading: string; cardHeading: string; text: string; muted: string; card: string; quote: string; eyebrow: string }> = {
  cream: { section: 'bg-cream text-espresso', heading: 'text-espresso', cardHeading: 'text-espresso', text: 'text-charcoal/80', muted: 'text-charcoal/55', card: 'bg-white/80 border border-espresso/10 shadow-soft', quote: 'text-espresso', eyebrow: 'text-gold-dark' },
  espresso: { section: 'bg-espresso text-cream', heading: 'text-cream', cardHeading: 'text-cream', text: 'text-cream/80', muted: 'text-cream/55', card: 'border border-cream/15 bg-cream/[0.04]', quote: 'text-cream', eyebrow: 'text-gold-light' },
  almond: { section: 'bg-almond text-espresso', heading: 'text-espresso', cardHeading: 'text-cream', text: 'text-espresso/80', muted: 'text-espresso/55', card: 'bg-espresso text-cream shadow-lift', quote: 'text-espresso', eyebrow: 'text-gold-dark' },
};
const CARD_ICONS = [CoffeeBean, ChocolateSquare, CacaoPod];

function ChapterSection({ chapter, index, total, calm }: { chapter: Chapter; index: number; total: number; calm: boolean }) {
  const { t } = useTranslation();
  const tone: Tone = (['cream', 'espresso', 'almond'] as const)[index % 3];
  const th = TONES[tone];
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const numberY = useTransform(scrollYProgress, [0, 1], [120, -120]);
  const ringY = useTransform(scrollYProgress, [0, 1], [180, -220]);
  const ringY2 = useTransform(scrollYProgress, [0, 1], [-60, 140]);
  const hasImages = chapter.blocks.some((b) => b.kind === 'images');

  return (
    <section ref={ref} id={chapter.id} data-chapter={chapter.id} className={`relative overflow-hidden scroll-mt-16 ${th.section}`}>
      {/* Número grande con contorno y anillos dorados (el motivo de la taza del logo) que flotan a otra velocidad */}
      {!calm && (
        <>
          <motion.span aria-hidden style={{ y: numberY }} className="pointer-events-none absolute right-[-0.04em] top-10 font-display text-[9rem] sm:text-[13rem] lg:text-[17rem] leading-none text-outline select-none">
            {String(index + 1).padStart(2, '0')}
          </motion.span>
          {hasImages && (
            <>
              <motion.span aria-hidden style={{ y: ringY }} className="pointer-events-none absolute -left-16 top-1/3 h-56 w-56 sm:h-72 sm:w-72 rounded-full border border-gold/30" />
              <motion.span aria-hidden style={{ y: ringY2 }} className="pointer-events-none absolute right-6 bottom-24 h-24 w-24 rounded-full bg-gold/15" />
            </>
          )}
        </>
      )}
      <div className="section relative py-24 md:py-32 lg:pl-48">
        <Reveal calm={calm}>
          <p className={`text-xs font-semibold uppercase tracking-[0.3em] mb-4 ${th.eyebrow}`}>
            {t('story.chapter', { n: String(index + 1).padStart(2, '0'), total: String(total).padStart(2, '0') })}
          </p>
        </Reveal>
        <h2 className={`font-display text-[2.4rem] leading-[1.02] sm:text-6xl lg:text-7xl max-w-4xl mb-10 md:mb-14 ${th.heading}`}>
          <RevealWords text={chapter.title} calm={calm} />
        </h2>
        <ChapterBlocks blocks={chapter.blocks} tone={tone} calm={calm} />
      </div>
    </section>
  );
}

const TONE_BG: Record<Tone, string> = { cream: 'bg-cream', espresso: 'bg-espresso', almond: 'bg-almond' };

/**
 * Pasos unidos por una línea dorada que se dibuja al desplazar (como el "Cómo funciona" de la referencia):
 * horizontal en la computadora, vertical en el celular.
 */
function StepCards({ items, tone, calm, keyBase }: { items: Card[]; tone: Tone; calm: boolean; keyBase: string }) {
  const th = TONES[tone];
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.55'] });
  const line = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  const cols = items.length >= 3 ? 3 : 2;
  const inset = cols === 3 ? 'md:left-[16.66%] md:right-[16.66%]' : 'md:left-1/4 md:right-1/4';
  return (
    <div ref={ref} className="relative pt-6">
      {/* Celular: línea vertical a la altura del centro de los círculos */}
      <span aria-hidden className={`md:hidden absolute left-7 top-[calc(1.5rem+28px)] bottom-16 w-px ${tone === 'espresso' ? 'bg-cream/15' : 'bg-espresso/15'}`} />
      {!calm && <motion.span aria-hidden style={{ scaleY: line }} className="md:hidden absolute left-7 top-[calc(1.5rem+28px)] bottom-16 w-[2px] -ml-px bg-gold origin-top" />}
      {/* Computadora: línea horizontal entre el primer y el último círculo */}
      <span aria-hidden className={`hidden md:block absolute top-[calc(1.5rem+28px)] h-px ${inset} ${tone === 'espresso' ? 'bg-cream/15' : 'bg-espresso/15'}`} />
      {!calm && <motion.span aria-hidden style={{ scaleX: line }} className={`hidden md:block absolute top-[calc(1.5rem+28px)] h-[2px] -mt-px ${inset} bg-gold origin-left`} />}
      <ol className={`relative grid gap-8 ${cols === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
        {items.map((c, j) => {
          const Icon = CARD_ICONS[j % CARD_ICONS.length];
          return (
            <li key={j}>
              <Reveal calm={calm} delay={j * 0.15} className="flex md:flex-col items-start md:items-center gap-5 md:gap-4 md:text-center">
                <span className={`relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 border-gold text-gold ${TONE_BG[tone]}`} aria-hidden>
                  <Icon className="h-6 w-6" />
                </span>
                <div className="md:max-w-xs">
                  <p className={`text-xs font-semibold uppercase tracking-[0.25em] mb-1 ${th.eyebrow}`}>{String(j + 1).padStart(2, '0')}</p>
                  {c.title && <h3 className={`font-display text-2xl mb-2 ${th.heading}`}>{c.title}</h3>}
                  <p className={`leading-relaxed ${th.text}`}>{inline(c.text, `${keyBase}${j}`)}</p>
                </div>
              </Reveal>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function ChapterBlocks({ blocks, tone, calm }: { blocks: Block[]; tone: Tone; calm: boolean }) {
  const th = TONES[tone];
  return (
    <div className="space-y-8 md:space-y-10">
      {blocks.map((b, i) => {
        if (b.kind === 'p') {
          return (
            <Reveal key={i} calm={calm} delay={0.05}>
              <p className={`max-w-2xl text-lg md:text-xl leading-relaxed ${th.text} [&_strong]:font-semibold ${tone === 'espresso' ? '[&_strong]:text-cream' : '[&_strong]:text-espresso'}`}>{inline(b.text, `p${i}`)}</p>
            </Reveal>
          );
        }
        if (b.kind === 'quote') return <ScrollQuote key={i} text={b.text} calm={calm} tone={tone} />;
        if (b.kind === 'cards') return <StepCards key={i} items={b.items} tone={tone} calm={calm} keyBase={`c${i}`} />;
        // Fotos: una sola, ancha; dos o más, escalonadas y a distinta velocidad
        if (b.images.length === 1) return <StoryImage key={i} image={b.images[0]} speed={0.6} calm={calm} className="max-w-4xl" />;
        return (
          <div key={i} className="grid grid-cols-2 gap-4 sm:gap-8 lg:gap-14 pt-6 md:pt-10">
            {b.images.slice(0, 4).map((img, j) => (
              <StoryImage key={j} image={img} calm={calm} tall={j % 2 === 0} speed={j % 2 ? 1.4 : 0.6}
                className={`${j % 2 ? 'mt-16 sm:mt-28' : ''} ${tone === 'espresso' ? 'text-cream' : 'text-espresso'}`} />
            ))}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Índice de capítulos (computadora) y barra de progreso (celular) ----------
function useActiveChapter(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive((e.target as HTMLElement).dataset.chapter || null);
    }, { rootMargin: '-45% 0px -50% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids]);
  return active;
}

function ChapterNav({ chapters, active, onGo, progress, visible }: { chapters: Chapter[]; active: string | null; onGo: (id: string) => void; progress: MotionValue<number>; visible: boolean }) {
  const { t } = useTranslation();
  const width = useSpring(useTransform(progress, [0, 1], ['0%', '100%']), { stiffness: 120, damping: 30 });
  const current = chapters.findIndex((c) => c.id === active);
  return createPortal(
    <AnimatePresence>
      {visible && (
        <>
          <motion.nav key="side" aria-label={t('story.index')} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
            className="hidden lg:block fixed left-5 top-1/2 -translate-y-1/2 z-30 rounded-2xl bg-cream/85 backdrop-blur-md shadow-soft border border-espresso/10 px-3 py-3">
            <ol className="space-y-0.5">
              {chapters.map((c, i) => {
                const on = c.id === active;
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => onGo(c.id)} aria-current={on ? 'step' : undefined}
                      className={`group flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs transition-colors ${on ? 'text-espresso font-semibold' : 'text-charcoal/55 hover:text-espresso'}`}>
                      <span className={`h-2 w-2 shrink-0 rounded-full transition-all ${on ? 'bg-gold scale-125' : 'bg-espresso/25 group-hover:bg-espresso/50'}`} aria-hidden />
                      <span className="tabular-nums opacity-60">{String(i + 1).padStart(2, '0')}</span>
                      <span className="max-w-[9rem] truncate">{c.title}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </motion.nav>
          <motion.div key="bar" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="lg:hidden fixed inset-x-0 top-[var(--header-h)] z-30 bg-cream/95 backdrop-blur-md border-b border-espresso/10">
            <div className="flex items-center gap-3 px-4 py-2 text-xs">
              <span className="font-semibold tabular-nums text-gold-dark">{String(Math.max(0, current) + 1).padStart(2, '0')}/{String(chapters.length).padStart(2, '0')}</span>
              <span className="truncate text-espresso">{chapters[Math.max(0, current)]?.title}</span>
            </div>
            <motion.div className="h-0.5 bg-gold origin-left" style={{ width }} aria-hidden />
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

// ---------- Portada, cierre y página ----------
function useStoryVideo(calm: boolean) {
  return useMemo(() => {
    if (calm) return false;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    return !conn?.saveData && !/(^|-)(2g|3g)$/.test(conn?.effectiveType || '');
  }, [calm]);
}

const INTRO_KEY = 'origen_story_intro_seen';

export function HistoryPage() {
  const { t, i18n } = useTranslation();
  const calm = useCalmMotion();
  const [page, setPage] = useState<Page | null | undefined>(undefined);
  const story = useMemo(() => (page ? parseStory(page.body) : null), [page]);
  const lenis = useRef<Lenis | null>(null);
  // Pantalla de entrada con el logo (una vez por visita)
  const [intro, setIntro] = useState(() => {
    if (calm) return false;
    try { return !sessionStorage.getItem(INTRO_KEY); } catch { return false; }
  });

  useEffect(() => {
    let current = true;
    setPage(undefined);
    getPage('history', i18n.language as Locale).then((p) => current && setPage(p)).catch(() => current && setPage(null));
    return () => { current = false; };
  }, [i18n.language]);

  useEffect(() => {
    if (!intro) return;
    try { sessionStorage.setItem(INTRO_KEY, '1'); } catch { /* sin almacenamiento */ }
    const id = setTimeout(() => setIntro(false), 1300);
    return () => clearTimeout(id);
  }, [intro]);

  // Desplazamiento suave con inercia (solo con ratón o touchpad; en el celular se mantiene el nativo)
  useEffect(() => {
    if (calm || isTouchDevice()) return;
    const l = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.current = l;
    let raf = requestAnimationFrame(function loop(time) { l.raf(time); raf = requestAnimationFrame(loop); });
    return () => { cancelAnimationFrame(raf); l.destroy(); lenis.current = null; };
  }, [calm]);

  if (page === undefined) return <PageLoading />;
  if (page === null || !story) {
    return <div className="section py-24 text-center"><h1 className="text-3xl mb-4">{t('errors.page_not_found')}</h1><Link to="/" className="btn-primary">{t('nav.home')}</Link></div>;
  }
  return (
    <>
      {createPortal(
        <AnimatePresence>
          {intro && (
            <motion.div key="intro" className="fixed inset-0 z-[120] grid place-items-center bg-espresso" aria-hidden
              initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.7, ease: EASE } }}>
              <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.8, ease: EASE }} className="relative grid place-items-center">
                <motion.span className="absolute h-36 w-36 rounded-full border border-gold/50" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1.35, opacity: [0, 1, 0] }} transition={{ duration: 1.2, ease: 'easeOut' }} />
                <LogoMark className="h-20 w-20" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
      <Story key={page.locale + page.version} title={page.title} story={story} calm={calm} lenis={lenis} />
    </>
  );
}

/**
 * El recorrido. Se monta recién con el texto cargado: así la portada y los capítulos existen cuando se crean los
 * detectores de desplazamiento (si no, medían la página entera y el índice aparecía recién al final).
 */
function Story({ title, story, calm, lenis }: { title: string; story: { intro: string[]; chapters: Chapter[] }; calm: boolean; lenis: React.MutableRefObject<Lenis | null> }) {
  const { t } = useTranslation();
  const ids = useMemo(() => story.chapters.map((c) => c.id), [story]);
  const active = useActiveChapter(ids);
  const body = useRef<HTMLDivElement>(null);
  const video = useStoryVideo(calm);
  // El índice aparece cuando termina la portada (la secuencia fija del café)
  const [navVisible, setNavVisible] = useState(false);
  // Progreso de lectura de los capítulos (barra del celular). Al terminar la historia el índice se oculta para no tapar el pie.
  const { scrollYProgress: readProgress } = useScroll({ target: body, offset: ['start start', 'end end'] });
  const [atEnd, setAtEnd] = useState(false);
  useMotionValueEvent(readProgress, 'change', (v) => setAtEnd(v >= 0.995));

  const go = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const offset = -(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 64);
    if (lenis.current) lenis.current.scrollTo(el, { offset, duration: 1.4 });
    else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: calm ? 'auto' : 'smooth' });
  };

  const chapters = story.chapters;
  const last = chapters.length > 2 ? chapters[chapters.length - 1] : null; // el último capítulo es el cierre ("Gracias")
  const middle = last ? chapters.slice(0, -1) : chapters;

  return (
    <div className="bg-espresso">
      {/* Portada: la leche cae en la taza y avanza con el desplazamiento; el título se retira línea por línea */}
      <ScrollSequence id="historia-titulo" frames={POUR} mode="hero" headingLevel="h1" lines={title.split(' ')}
        caption={t('home.latte.caption')} onProgress={(p) => setNavVisible(p > 0.97)}
        eyebrow={<span className="flex items-center gap-3"><LogoMark className="h-9 w-9" /> {t('content.eyebrow.history')}</span>}>
        {story.intro[0] && <p className="text-lg md:text-xl text-cream/85 leading-relaxed">{inline(story.intro[0], 'intro')}</p>}
        {chapters[0] && (
          <button type="button" onClick={() => go(chapters[0].id)}
            className="mt-8 inline-flex w-fit items-center gap-4 text-sm font-semibold uppercase tracking-[0.2em] text-cream/90 hover:text-cream">
            <span className="relative block h-12 w-px overflow-hidden bg-cream/20" aria-hidden><span className="absolute inset-0 bg-gold animate-scroll-cue" /></span>
            {t('story.start')}
          </button>
        )}
      </ScrollSequence>

      <div ref={body}>
        {middle.map((c, i) => <ChapterSection key={c.id} chapter={c} index={i} total={chapters.length} calm={calm} />)}

        {/* Cierre: el último capítulo, a pantalla completa, con el logo y las llamadas a la acción */}
        {last && (
          <section id={last.id} data-chapter={last.id} className="relative min-h-[100svh] overflow-hidden text-cream grid place-items-center scroll-mt-16">
            {video
              ? <video className="absolute inset-0 h-full w-full object-cover" src="/media/cafe-fireplace-720.mp4" poster="/media/cafe-fireplace-poster.webp" autoPlay muted loop playsInline preload="none" aria-hidden />
              : <img className={`absolute inset-0 h-full w-full object-cover ${calm ? '' : 'animate-kenburns'}`} src="/media/cafe-fireplace-poster.webp" alt="" loading="lazy" />}
            <div className="absolute inset-0 bg-espresso/75" aria-hidden />
            <div className="relative section py-28 text-center flex flex-col items-center">
              <Reveal calm={calm}><LogoMark className="h-16 w-16 mb-8" /></Reveal>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold-light mb-4">{t('story.chapter', { n: String(chapters.length).padStart(2, '0'), total: String(chapters.length).padStart(2, '0') })}</p>
              <h2 className="font-display text-5xl sm:text-7xl lg:text-8xl leading-[0.98] mb-8 text-cream"><RevealWords text={last.title} calm={calm} /></h2>
              <div className="max-w-2xl space-y-5">
                {last.blocks.filter((b) => b.kind === 'p').map((b, i) => (
                  <Reveal key={i} calm={calm} delay={0.1 + i * 0.1}><p className="text-lg md:text-2xl text-cream/85 leading-relaxed [&_strong]:text-gold-light [&_strong]:font-semibold">{inline((b as { text: string }).text, `l${i}`)}</p></Reveal>
                ))}
              </div>
              <Reveal calm={calm} delay={0.3} className="mt-12 flex flex-wrap justify-center gap-3">
                <Link to="/carta" className="btn-gold">{t('story.menu')}</Link>
                <Link to="/visitanos" className="btn-glass">{t('story.visit')}</Link>
              </Reveal>
            </div>
          </section>
        )}
      </div>

      {chapters.length > 1 && <ChapterNav chapters={chapters} active={active} onGo={go} progress={readProgress} visible={navVisible && !atEnd} />}
    </div>
  );
}
