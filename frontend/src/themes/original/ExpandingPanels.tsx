// Tarjetas que se abren como un acordeón: la que tiene el ratón (o el foco) crece y muestra su texto.
// En el celular se desplazan de lado y la primera queda abierta.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CacaoPod } from '../../components/Brand';

export interface Panel { id: number; to: string; title: string; text?: string; note?: string; image?: string }

export function ExpandingPanels({ items }: { items: Panel[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(0);
  return (
    <ul className="flex gap-3 h-[26rem] overflow-x-auto md:overflow-visible no-scrollbar snap-x -mx-4 px-4 md:mx-0 md:px-0">
      {items.map((it, i) => {
        const on = i === open;
        return (
          <li key={it.id} className="panel relative shrink-0 snap-center w-[72vw] md:w-auto md:min-w-0" style={{ flexGrow: on ? 5 : 1, flexBasis: 0 }}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOpen(i); }}>
            <Link to={it.to} onFocus={() => setOpen(i)} className="group absolute inset-0 overflow-hidden rounded-card bg-espresso shadow-soft">
              {it.image
                ? <img src={it.image} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition duration-700 ${on ? 'scale-105 opacity-90' : 'md:scale-125 md:opacity-55'}`} />
                : <CacaoPod className="absolute -right-6 bottom-6 w-40 opacity-30" />}
              <span className="absolute inset-0 bg-gradient-to-t from-espresso via-espresso/35 to-transparent" />
              {/* Cerrada: el título va en vertical */}
              <span aria-hidden className={`hidden md:block absolute bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap font-display text-xl text-cream [writing-mode:vertical-rl] rotate-180 transition-opacity duration-300 ${on ? 'opacity-0' : 'delay-150'}`}>{it.title}</span>
              <span className={`absolute inset-x-0 bottom-0 block p-6 transition duration-500 ${on ? 'md:opacity-100 md:delay-200' : 'md:opacity-0 md:translate-y-6'}`}>
                <span className="block font-display text-3xl leading-tight text-cream">{it.title}</span>
                {it.text && <span className="mt-1 block max-w-sm text-sm text-cream/80">{it.text}</span>}
                <span className="mt-4 flex items-center justify-between gap-3 text-sm text-gold-light">
                  <span>{it.note}</span><span className="font-semibold">{t('chocolate.open')} →</span>
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
