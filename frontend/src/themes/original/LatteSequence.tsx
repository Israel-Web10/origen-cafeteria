// Portada: "Cada taza se dibuja a mano". El latte art se forma cuadro a cuadro al desplazar (ver ScrollSequence).
// Cuadros en frontend/public/media/secuencia/latte/, generados con scripts/video-frames.mjs desde
// media/video/cafeteria.mp4 (video ilustrativo).
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Magnetic } from '../../components/Motion3D';
import { ScrollSequence, type SequenceFrames } from '../../components/ScrollSequence';

const LATTE: SequenceFrames = { desktop: { n: 64, dir: '/media/secuencia/latte/d/' }, mobile: { n: 48, dir: '/media/secuencia/latte/m/' } };

export function LatteSequence() {
  const { t } = useTranslation();
  return (
    <ScrollSequence id="latte-title" frames={LATTE} mode="fill" eyebrow={t('home.latte.eyebrow')}
      lines={[t('home.latte.line1'), t('home.latte.line2'), t('home.latte.line3')]} caption={t('home.latte.caption')}>
      <p className="text-cream/85 text-base md:text-lg leading-relaxed">{t('home.latte.text')}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Magnetic><Link to="/carta" className="btn-gold">{t('home.latte.cta')}</Link></Magnetic>
        <Link to="/historia" className="btn-glass">{t('home.latte.secondary')}</Link>
      </div>
    </ScrollSequence>
  );
}
