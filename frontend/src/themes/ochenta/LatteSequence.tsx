// Portada: "Cada taza se dibuja a mano". El latte art se forma cuadro a cuadro al desplazar (ver ScrollSequence).
// Cuadros en frontend/public/media/anime/latte/: los del video ilustrativo media/video/cafeteria.mp4 repintados en cel
// shading (manchas planas, paleta del inicio y contorno de tinta). Van "en doses", como la animación de época: 32 y 24.
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Magnetic } from '../../components/Motion3D';
import { ScrollSequence, type SequenceFrames } from '../../components/ScrollSequence';

const LATTE: SequenceFrames = { desktop: { n: 32, dir: '/media/anime/latte/d/' }, mobile: { n: 24, dir: '/media/anime/latte/m/' } };

export function LatteSequence() {
  const { t } = useTranslation();
  return (
    <ScrollSequence id="latte-title" frames={LATTE} mode="fill" backdrop="#2d1b69" titleClass="titular titular-tinta titular-grande"
      eyebrow={<span className="ep-linea ep"><span>{t('home.latte.eyebrow')}</span></span>}
      lines={[t('home.latte.line1'), t('home.latte.line2'), t('home.latte.line3')]} caption={t('home.latte.caption')}>
      <p className="narracion80 text-base md:text-lg leading-relaxed">{t('home.latte.text')}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Magnetic><Link to="/carta" className="btn-gold">{t('home.latte.cta')}</Link></Magnetic>
        <Link to="/historia" className="btn-glass">{t('home.latte.secondary')}</Link>
      </div>
    </ScrollSequence>
  );
}
