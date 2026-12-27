// Barra fija de la carta: categorías, buscador, orden y filtros (los datos, en hooks/useMenu.ts).
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SORTS, type useMenu } from '../hooks/useMenu';
import { tr } from '../lib/format';

export function MenuFilters({ menu: m, className }: { menu: ReturnType<typeof useMenu>; className: string }) {
  const { t, i18n } = useTranslation();
  return (
    <div className={`sticky top-[var(--header-h)] z-30 ${className}`}>
      <div className="section py-2.5 sm:py-3 flex flex-col gap-2 sm:gap-3">
        <nav className="flex gap-2 overflow-x-auto no-scrollbar" aria-label={t('menu.categories')}>
          <Link to="/carta" className={`chip ${!m.categorySlug ? 'chip-on' : 'chip-off'}`}>{t('menu.all')}</Link>
          {m.categories.map((c) => (
            <Link key={c.id} to={`/carta/${c.slug}`} className={`chip ${m.categorySlug === c.slug ? 'chip-on' : 'chip-off'}`} aria-current={m.categorySlug === c.slug ? 'page' : undefined}>
              {tr(c, i18n.language)}
            </Link>
          ))}
        </nav>
        {/* En el celular: buscador en una fila y orden + filtros en otra fila deslizable (la barra fija ocupa menos) */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 sm:items-center">
          <label className="sm:flex-1 sm:min-w-[200px]">
            <span className="sr-only">{t('menu.search')}</span>
            <input name="q" type="search" value={m.search} onChange={(e) => m.setSearch(e.target.value)} placeholder={t('menu.searchPlaceholder')} className="input !py-2" />
          </label>
          <div className="flex gap-2 items-center overflow-x-auto no-scrollbar">
            <label className="shrink-0">
              <span className="sr-only">{t('menu.sort')}</span>
              <select name="orden" value={m.sort} onChange={(e) => m.setSort(e.target.value)} className="input !py-2 !w-auto">
                {SORTS.map((s) => <option key={s} value={s}>{t(`menu.sorts.${s}`)}</option>)}
              </select>
            </label>
            <button className={`chip shrink-0 ${m.onlyPromo ? 'chip-on' : 'chip-off'}`} aria-pressed={m.onlyPromo} onClick={m.togglePromo}>{t('menu.onlyPromo')}</button>
            <button className={`chip shrink-0 ${m.onlyNew ? 'chip-on' : 'chip-off'}`} aria-pressed={m.onlyNew} onClick={m.toggleNew}>{t('menu.onlyNew')}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
