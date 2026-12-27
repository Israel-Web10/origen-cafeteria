// Osito del acceso en el estilo original: una figura de chocolate moldeado, con brillo y lazo de cinta dorada.
// Tiene el mismo esqueleto que el de los 80 (components/osito.css) y hace lo mismo: sigue el correo, se tapa los ojos con la
// contraseña, celebra al entrar y se pone triste si algo falla. Dibujo propio en SVG: el volumen sale de degradados y de
// manchas de luz difuminadas, sin contorno.
import type { CSSProperties } from 'react';
import { motion } from 'framer-motion';
import type { BearState } from '../../lib/bearMachine';
import type { BearProps } from '../../hooks/useLoginBear';
import { useCalmMotion } from '../../context/ConfigContext';
import '../../components/osito.css';
import './chocolateBear.css';

const HEAD = 'M160 38C222 38 252 78 252 122C252 168 214 192 160 192C106 192 68 168 68 122C68 78 98 38 160 38z';
const BODY = 'M62 262C60 204 104 172 160 172S260 204 258 262z';
const ARM = 'M62 192H106V400H62z';
const PAW = 'M54 190C54 170 66 160 84 160S114 170 114 190V198C114 213 102 221 84 221S54 213 54 198z';
const SWIRL = 'M132 49C129 37 141 32 149 34C145 25 154 20 162 22C160 12 170 7 178 6C173 12 175 17 177 21C186 25 183 33 176 35C187 37 191 46 186 51C170 41 149 41 132 49z';
const DARK = '#2a110a';
/** Lado izquierdo del dibujo y su espejo. */
const SIDES = [['i', undefined], ['d', 'translate(320 0) scale(-1 1)']] as const;
/** Misma estructura en las cuatro bocas para que una se convierta en la otra. */
const MOUTH: Record<BearState, string> = {
  mirar: 'M145 158Q160 170 175 158Q160 171 145 158z',
  taparse: 'M152 162Q160 157 168 162Q160 169 152 162z',
  celebrar: 'M137 154Q160 159 183 154Q160 200 137 154z',
  triste: 'M146 169Q160 155 174 169Q160 156 146 169z',
};
/** Al celebrar: láminas de oro y virutas de chocolate. */
const FLAKES = Array.from({ length: 18 }, (_, i) => {
  const a = (-165 + i * 9) * (Math.PI / 180);
  const d = 6.4 + ((i * 7) % 5) * 1.15;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.86, r: ((i * 97) % 360) - 180, c: ['#f7e3ae', '#d9a94e', '#7a4022', '#efcf86', '#4a2311'][i % 5] };
});

export function ChocolateBear({ state, gaze }: BearProps) {
  const calm = useCalmMotion();
  const look = state === 'mirar' && gaze !== null && !calm;
  return (
    <div className="osito osito-choco" data-estado={state} style={{ '--mx': look ? gaze : 0, '--my': look ? 1 : 0 } as CSSProperties} aria-hidden="true"><div className="osito-lugar">
      {state === 'celebrar' && !calm && FLAKES.map((p, i) => (
        <i key={i} style={{ '--x': `${p.x}rem`, '--y': `${p.y}rem`, '--r': `${p.r}deg`, background: p.c, animationDelay: `${(i % 4) * 0.03}s` } as CSSProperties} />
      ))}
      <svg viewBox="0 0 320 250">
        <defs>
          <Shade id="choco-cabeza" at={[122, 66, 158]} stops={['0 #cf8f5b', '0.3 #ac683b', '0.64 #7d4324', '1 #44200f']} />
          <Shade id="choco-oreja" at={[82, 54, 46]} stops={['0 #c98753', '0.55 #925230', '1 #532812']} />
          <Shade id="choco-oreja-d" at={[96, 54, 46]} stops={['0 #a4623a', '0.6 #743c20', '1 #44200f']} />
          <Shade id="choco-cuerpo" at={[130, 190, 120]} stops={['0 #8a4a29', '1 #3c1b0d']} />
          <Shade id="choco-crema" at={[146, 134, 62]} stops={['0 #fdebcd', '0.5 #e9c697', '1 #b28153']} />
          <Shade id="choco-pata" at={[74, 172, 58]} stops={['0 #cc8b58', '0.5 #97552f', '1 #56290f']} />
          <Shade id="choco-pata-d" at={[96, 172, 60]} stops={['0 #b87647', '0.5 #844726', '1 #4a230e']} />
          <Shade id="choco-remate" at={[152, 22, 44]} stops={['0 #d59a68', '0.45 #a05f36', '1 #5a2c15']} />
          <linearGradient id="choco-brazo" x1="0" x2="1"><stop offset="0" stopColor="#6b3519" /><stop offset="0.4" stopColor="#a4603a" /><stop offset="1" stopColor="#5a2a13" /></linearGradient>
          <linearGradient id="choco-oro" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#fdf0c4" /><stop offset="0.35" stopColor="#dcae55" /><stop offset="0.65" stopColor="#a8741f" /><stop offset="1" stopColor="#f2d48c" /></linearGradient>
          <radialGradient id="choco-ojo" cx="0.42" cy="0.72" r="0.7"><stop offset="0" stopColor="#7a4123" /><stop offset="0.45" stopColor="#34150a" /><stop offset="1" stopColor="#130603" /></radialGradient>
          <radialGradient id="choco-gota" cx="0.4" cy="0.6" r="0.7"><stop offset="0" stopColor="#9a5a33" /><stop offset="1" stopColor="#3a180a" /></radialGradient>
          <filter id="choco-suave" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5" /></filter>
          <filter id="choco-fino" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.6" /></filter>
          {/* Todo lo que está detrás de la tarjeta se corta en su borde (y = 196) */}
          <clipPath id="choco-borde"><path d="M-200 -200H520V196H-200z" /></clipPath>
          <clipPath id="choco-cara"><path d={HEAD} /></clipPath>
          <clipPath id="choco-ojo-i"><circle cx="126" cy="112" r="15.5" /></clipPath>
          <clipPath id="choco-ojo-d"><circle cx="194" cy="112" r="15.5" /></clipPath>
        </defs>
        <g clipPath="url(#choco-borde)">
          <g className="osito-asoma"><g className="osito-respira">
            <path d={BODY} fill="url(#choco-cuerpo)" />
            <g className="osito-cabeza">
              {SIDES.map(([s, mirror]) => (
                <g key={s} className="osito-oreja" transform={mirror}>
                  <circle cx="90" cy="66" r="30" fill={`url(#${s === 'd' ? 'choco-oreja-d' : 'choco-oreja'})`} />
                  <circle cx="93" cy="70" r="16.5" fill="#4a2311" opacity="0.55" filter="url(#choco-fino)" />
                  <circle cx="94" cy="72" r="14" fill={s === 'd' ? '#c79868' : '#e6bf8f'} />
                  <path d="M68 58C71 48 80 42 90 42" fill="none" stroke="#ffe6c6" strokeWidth="5" strokeLinecap="round" opacity={s === 'd' ? 0.18 : 0.5} filter="url(#choco-fino)" />
                </g>
              ))}
              <path d={HEAD} fill="url(#choco-cabeza)" />
              {/* Luces y sombras del molde */}
              <g clipPath="url(#choco-cara)">
                <ellipse cx="222" cy="176" rx="74" ry="46" fill="#2c1207" opacity="0.5" filter="url(#choco-suave)" />
                <path d="M250 96C256 140 232 176 186 190" fill="none" stroke="#f0b98a" strokeWidth="5" opacity="0.4" filter="url(#choco-fino)" />
                <g className="osito-brillo">
                  <path d="M88 108C90 80 108 60 138 52" fill="none" stroke="#ffe9cf" strokeWidth="15" strokeLinecap="round" opacity="0.42" filter="url(#choco-suave)" />
                  <path d="M95 92C99 78 108 68 120 62" fill="none" stroke="#fff6e8" strokeWidth="6" strokeLinecap="round" opacity="0.8" filter="url(#choco-fino)" />
                </g>
              </g>
              <g className="osito-rasgos">
                {/* Cuencas y mejillas */}
                <g fill="#3a1809" opacity="0.42" filter="url(#choco-suave)"><circle cx="126" cy="113" r="20" /><circle cx="194" cy="113" r="20" /><ellipse cx="160" cy="156" rx="50" ry="36" /></g>
                <g className="osito-mejillas" fill="#e0714f" filter="url(#choco-suave)"><ellipse cx="96" cy="146" rx="15" ry="10" /><ellipse cx="224" cy="146" rx="15" ry="10" /></g>
                {/* Ojos: dos gotas de chocolate negro */}
                <g className="osito-ojos">
                  {([['i', 126], ['d', 194]] as const).map(([s, x]) => (
                    <g key={s} clipPath={`url(#choco-ojo-${s})`}>
                      <g className="osito-pupila"><circle cx={x} cy="112" r="14" fill="url(#choco-ojo)" /><circle cx={x - 4.4} cy="106.4" r="4.4" fill="#fff" opacity="0.95" /><circle cx={x + 4.6} cy="117.6" r="2" fill="#ffd9ad" opacity="0.7" /></g>
                      <path className={`osito-parpado osito-parpado-${s}`} d={`M${x - 24} 88H${x + 24}V131H${x - 24}z`} fill={s === 'd' ? '#864a28' : '#a05f37'} />
                    </g>
                  ))}
                </g>
                <path className="osito-felices" d="M109 117Q126 93 143 117M177 117Q194 93 211 117" fill="none" stroke={DARK} strokeWidth="7" strokeLinecap="round" />
                <g fill="none" stroke="#3b190b" strokeWidth="6.5" strokeLinecap="round" opacity="0.9"><path className="osito-ceja-i" d="M112 84Q124 77 137 82" /><path className="osito-ceja-d" d="M183 82Q196 77 208 84" /></g>
                {/* Hocico de chocolate blanco */}
                <g className="osito-hocico">
                  <ellipse cx="160" cy="151" rx="42" ry="31" fill="url(#choco-crema)" />
                  <path d="M126 142C130 131 143 124 156 124" fill="none" stroke="#fffaf0" strokeWidth="6" strokeLinecap="round" opacity="0.75" filter="url(#choco-fino)" />
                  <path d="M160 145V158" stroke={DARK} strokeWidth="4" strokeLinecap="round" opacity="0.85" />
                  <motion.path d={MOUTH.mirar} initial={false} animate={{ d: MOUTH[state] }} transition={calm ? { duration: 0 } : { duration: 0.32, ease: 'easeOut' }} fill="#6d1f1c" stroke={DARK} strokeWidth="4" strokeLinejoin="round" />
                  <path className="osito-lengua" d="M150 172Q160 162 170 172Q160 182 150 172z" fill="#e88a7c" />
                  <path d="M145 131C145 123 175 123 175 131C175 140 166 146.5 160 146.5S145 140 145 131z" fill="url(#choco-ojo)" />
                  <path d="M150.5 129.5Q157 126 164 128.5" stroke="#fff" strokeOpacity="0.85" strokeWidth="3" strokeLinecap="round" fill="none" />
                </g>
                {/* La lágrima es una gota de chocolate derretido */}
                <g className="osito-lagrima"><path d="M120 131C111 143 110 151 118 154C127 156 130 146 120 131z" fill="url(#choco-gota)" /><ellipse cx="116.5" cy="146" rx="1.8" ry="3.4" fill="#fff" opacity="0.8" transform="rotate(18 116.5 146)" /></g>
              </g>
              {/* Remate de chocolate, como una trufa */}
              <path d="M130 50C146 41 174 41 188 51C174 58 146 58 130 50z" fill="#3a1809" opacity="0.4" filter="url(#choco-fino)" />
              <path d={SWIRL} fill="url(#choco-remate)" />
              <g fill="none" stroke="#4a2311" strokeWidth="2.4" strokeLinecap="round" opacity="0.6"><path d="M149 34C158 31 168 31 176 35" /><path d="M162 22C167 20 173 20 177 21" /></g>
              <path d="M139 41C143 37 148 36 153 37M153 27C156 25 160 24 164 25" fill="none" stroke="#fff1dc" strokeWidth="3" strokeLinecap="round" opacity="0.75" />
            </g>
          </g></g>
          {/* Antebrazos: solo se ven cuando levanta las patas */}
          {SIDES.map(([s, mirror]) => <g key={s} transform={mirror}><path className="osito-brazo" d={ARM} fill="url(#choco-brazo)" /></g>)}
        </g>
        {/* Lazo, sobre el borde de la tarjeta */}
        <g className="osito-asoma"><g className="osito-respira">
          <ellipse cx="160" cy="216" rx="40" ry="9" fill="#120603" opacity="0.45" filter="url(#choco-suave)" />
          <path d="M153 208L138 235L149 231L156 240L163 213zM167 208L182 235L171 231L164 240L157 213z" fill="#a8741f" />
          <path d="M153 208L138 235L149 231L156 214z" fill="url(#choco-oro)" />
          {SIDES.map(([s, mirror]) => (
            <g key={s} transform={mirror}>
              <path d="M160 203C147 184 117 184 117 202C117 221 147 221 160 205z" fill="url(#choco-oro)" />
              <path d="M155 203C144 196 131 194 124 201C131 199 144 201 155 204z" fill="#7a4f12" opacity="0.55" />
            </g>
          ))}
          <rect x="149" y="193" width="22" height="20" rx="7" fill="url(#choco-oro)" />
          <path d="M153 197C156 195 163 195 167 196" stroke="#fffbe6" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity="0.9" />
        </g></g>
        {/* Patas: apoyadas sobre la tarjeta */}
        {SIDES.map(([s, mirror]) => (
          <g key={s} transform={mirror}>
            <g className="osito-pata">
              <ellipse className="osito-dedos-abajo" cx="84" cy="219" rx="30" ry="8" fill="#120603" opacity="0.5" filter="url(#choco-suave)" />
              <path d={PAW} fill={`url(#${s === 'd' ? 'choco-pata-d' : 'choco-pata'})`} />
              <path d="M62 186C62 174 70 167 82 166" fill="none" stroke="#ffe9cf" strokeWidth="6" strokeLinecap="round" opacity={s === 'd' ? 0.25 : 0.6} filter="url(#choco-fino)" />
              <path className="osito-dedos-abajo" d="M74 219V205M94 219V205" stroke="#4a2311" strokeWidth="4.5" strokeLinecap="round" />
              <path className="osito-dedos-arriba" d="M74 162V176M94 162V176" stroke="#4a2311" strokeWidth="4.5" strokeLinecap="round" />
              <g className="osito-palma" fill="#e9c697"><ellipse cx="84" cy="199" rx="14" ry="11" /><circle cx="68" cy="181" r="5.5" /><circle cx="84" cy="175" r="5.5" /><circle cx="100" cy="181" r="5.5" /></g>
            </g>
          </g>
        ))}
      </svg>
    </div></div>
  );
}

/** Degradado redondo en las medidas del dibujo: centro, radio y pasos ("posición color"). */
function Shade({ id, at: [cx, cy, r], stops }: { id: string; at: [number, number, number]; stops: string[] }) {
  return (
    <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={r}>
      {stops.map((s) => { const [offset, colour] = s.split(' '); return <stop key={s} offset={offset} stopColor={colour} />; })}
    </radialGradient>
  );
}
