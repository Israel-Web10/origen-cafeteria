// Osito barista del acceso: se asoma por el borde de la tarjeta y reacciona a lo que pasa en el formulario.
//   mirar     las pupilas y la cabeza siguen el texto del correo; en reposo respira y parpadea
//   taparse   se cubre los ojos mientras se escribe la contraseña
//   celebrar  ojos felices, brazos arriba y confeti cuando el acceso sale bien
//   triste    orejas caídas, puchero y una lágrima cuando falla
// Dibujo propio en SVG. Cada pose es un juego de transformaciones según data-estado (styles/osito.css), así el paso de una
// a otra siempre es suave; con movimiento reducido o modo ligero las poses cambian de golpe y el osito se queda quieto.
import { motion } from 'framer-motion';
import type { BearState } from '../lib/bearMachine';
import { useCalmMotion } from '../context/ConfigContext';
import '../styles/osito.css';

const INK = '#2a120a';
const FUR = '#b87342';
const SHADE = '#8d4d2c';
const CREAM = '#f6dcb4';
const CREAM_SHADE = '#dcae82';
const RIM = '#e3a862'; // borde de luz: separa la silueta del fondo oscuro
const HEAD = 'M160 38C222 38 252 78 252 122C252 168 214 192 160 192C106 192 68 168 68 122C68 78 98 38 160 38z';
const HAT = 'M112 50C120 22 142 8 160 6C178 8 200 22 208 50C178 38 142 38 112 50z';
const BODY = 'M62 262C60 204 104 172 160 172S260 204 258 262z';
const ARM = 'M62 192H106V400H62z';
const PAW = 'M54 190C54 170 66 160 84 160S114 170 114 190V198C114 213 102 221 84 221S54 213 54 198z';
const MIRROR = 'translate(320 0) scale(-1 1)';
/** Lado izquierdo del dibujo y su espejo. */
const SIDES = [['i', undefined], ['d', MIRROR]] as const;
/** Misma estructura en las cuatro bocas para que una se convierta en la otra. */
const MOUTH: Record<BearState, string> = {
  mirar: 'M145 157Q160 170 175 157Q160 170 145 157z',
  taparse: 'M152 162Q160 156 168 162Q160 170 152 162z',
  celebrar: 'M136 153Q160 158 184 153Q160 202 136 153z',
  triste: 'M146 169Q160 154 174 169Q160 154 146 169z',
};
/** Confeti: distancia, giro y color de cada papelito. */
const CONFETTI = Array.from({ length: 18 }, (_, i) => {
  const a = (-165 + i * 9) * (Math.PI / 180);
  const d = 6.4 + ((i * 7) % 5) * 1.15;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.86, r: ((i * 97) % 360) - 180, c: ['#ffcf6b', '#ff8fa8', '#fff1da', '#7ed6c4', '#e58a4e'][i % 5], bean: i % 6 === 4 };
});

/** `gaze`: hacia dónde mira, de -1 (izquierda) a 1 (derecha); null = al frente. */
export function LoginBear({ state, gaze }: { state: BearState; gaze: number | null }) {
  const calm = useCalmMotion();
  const look = state === 'mirar' && gaze !== null && !calm;
  const vars = { '--mx': look ? gaze : 0, '--my': look ? 1 : 0 } as React.CSSProperties;
  return (
    <div className="osito" data-estado={state} style={vars} aria-hidden="true"><div className="osito-lugar">
      {state === 'celebrar' && !calm && CONFETTI.map((p, i) => (
        <i key={i} className={p.bean ? 'osito-grano' : ''} style={{ '--x': `${p.x}rem`, '--y': `${p.y}rem`, '--r': `${p.r}deg`, background: p.bean ? '#5b2a14' : p.c, animationDelay: `${(i % 4) * 0.03}s` } as React.CSSProperties} />
      ))}
      <svg viewBox="0 0 320 250">
        <defs>
          {/* Todo lo que está detrás de la tarjeta se corta en su borde (y = 196) */}
          <clipPath id="osito-borde"><path d="M-200 -200H520V196H-200z" /></clipPath>
          <clipPath id="osito-cara"><path d={HEAD} /></clipPath>
          <clipPath id="osito-ojo-i"><ellipse cx="126" cy="112" rx="17" ry="19" /></clipPath>
          <clipPath id="osito-ojo-d"><ellipse cx="194" cy="112" rx="17" ry="19" /></clipPath>
        </defs>
        {/* Borde de luz de toda la silueta, por detrás */}
        <g fill="none" stroke={RIM} strokeWidth="11" strokeLinejoin="round">
          {SIDES.map(([s, mirror]) => <g key={s} transform={mirror}><path className="osito-pata" d={PAW} /></g>)}
        </g>
        <g clipPath="url(#osito-borde)">
          <g fill="none" stroke={RIM} strokeWidth="11" strokeLinejoin="round">
            {SIDES.map(([s, mirror]) => <g key={s} transform={mirror}><path className="osito-brazo" d={ARM} /></g>)}
            <g className="osito-asoma"><g className="osito-respira">
              <path d={BODY} />
              <g className="osito-cabeza">
                {SIDES.map(([s, mirror]) => <g key={s} className="osito-oreja" transform={mirror}><circle cx="90" cy="66" r="29" /></g>)}
                <path d={HEAD} />
                <path d={HAT} transform="rotate(-7 160 40)" />
              </g>
            </g></g>
          </g>
          <g className="osito-asoma"><g className="osito-respira">
            {/* Cuerpo */}
            <path d={BODY} fill={SHADE} stroke={INK} strokeWidth="6" />
            <path d="M118 262C118 224 136 206 160 206S202 224 202 262z" fill={CREAM_SHADE} />
            <g className="osito-cabeza">
              {/* Orejas */}
              {SIDES.map(([s, mirror]) => (
                <g key={s} className="osito-oreja" transform={mirror}>
                  <circle cx="90" cy="66" r="29" fill={s === 'd' ? SHADE : FUR} stroke={INK} strokeWidth="6" />
                  <circle cx="92" cy="69" r="15" fill={s === 'd' ? '#d07a62' : '#f0a184'} />
                </g>
              ))}
              {/* Cabeza en dos tonos */}
              <g clipPath="url(#osito-cara)">
                <path d="M60 30H260V200H60z" fill={FUR} />
                <path d="M224 30C252 92 226 170 116 182L110 200H264V30z" fill={SHADE} />
                <path d="M86 104C88 78 104 60 124 53L128 60C110 68 98 84 96 106z" fill="#dc9a63" />
              </g>
              <path d={HEAD} fill="none" stroke={INK} strokeWidth="6" />
              {/* Mejillas */}
              <g className="osito-mejillas" fill="#ff8a78"><ellipse cx="97" cy="147" rx="14" ry="9" /><ellipse cx="223" cy="147" rx="14" ry="9" /></g>
              {/* Ojos abiertos */}
              <g className="osito-ojos">
                {([['i', 126], ['d', 194]] as const).map(([s, x]) => (
                  <g key={s}>
                    <ellipse cx={x} cy="112" rx="17" ry="19" fill="#fffaf0" />
                    <g clipPath={`url(#osito-ojo-${s})`}>
                      <g className="osito-pupila"><circle cx={x} cy="112" r="10.5" fill={INK} /><circle cx={x - 3.5} cy="107.5" r="3.6" fill="#fff" /><circle cx={x + 4} cy="116" r="1.7" fill="#fff" /></g>
                      <path className={`osito-parpado osito-parpado-${s}`} d={`M${x - 24} 88H${x + 24}V131H${x - 24}z`} fill={s === 'd' ? SHADE : '#a5633a'} />
                    </g>
                    <ellipse cx={x} cy="112" rx="17" ry="19" fill="none" stroke={INK} strokeWidth="4.5" />
                  </g>
                ))}
              </g>
              {/* Ojos felices */}
              <path className="osito-felices" d="M108 118Q126 92 144 118M176 118Q194 92 212 118" fill="none" stroke={INK} strokeWidth="7.5" strokeLinecap="round" />
              {/* Cejas */}
              <g fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round"><path className="osito-ceja-i" d="M112 84Q124 77 137 82" /><path className="osito-ceja-d" d="M183 82Q196 77 208 84" /></g>
              {/* Hocico */}
              <ellipse cx="160" cy="151" rx="42" ry="31" fill={CREAM} stroke={INK} strokeWidth="4.5" />
              <path d="M160 180.5C182 180.5 200 168 200 151C200 141 195 133 188 128C190 154 170 168 128 170C136 176.5 147 180.5 160 180.5z" fill={CREAM_SHADE} />
              <path d="M160 145V158" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
              <motion.path d={MOUTH.mirar} initial={false} animate={{ d: MOUTH[state] }} transition={calm ? { duration: 0 } : { duration: 0.32, ease: 'easeOut' }} fill="#8c2430" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
              <path className="osito-lengua" d="M149 172Q160 161 171 172Q160 183 149 172z" fill="#ff8f9c" />
              <path d="M146 131C146 124 174 124 174 131C174 140 166 146 160 146S146 140 146 131z" fill={INK} />
              <path d="M151 129.5Q157 126.5 163 128.5" stroke="#fff" strokeOpacity="0.7" strokeWidth="3" strokeLinecap="round" fill="none" />
              {/* Lágrima */}
              <path className="osito-lagrima" d="M120 131C111 143 110 151 118 154C127 156 130 146 120 131z" fill="#a8e2f2" stroke={INK} strokeWidth="3.5" />
              {/* Gorro de barista */}
              <g transform="rotate(-7 160 40)">
                <path d={HAT} fill="#fff1da" stroke={INK} strokeWidth="5.5" strokeLinejoin="round" />
                <path d="M178 12C192 20 203 32 208 50C196 45 183 42 172 41C178 32 180 22 178 12z" fill="#e2b98c" />
                <path d="M112 50C142 38 178 38 208 50L205 61C178 50 142 50 115 61z" fill="#d9a441" stroke={INK} strokeWidth="5.5" strokeLinejoin="round" />
                <g transform="rotate(32 156 26)"><ellipse cx="156" cy="26" rx="6" ry="9" fill="#7a3d1f" stroke={INK} strokeWidth="3" /><path d="M156 18C152 23 160 29 156 34" fill="none" stroke={INK} strokeWidth="2.5" /></g>
              </g>
            </g>
          </g></g>
          {/* Antebrazos: solo se ven cuando levanta las patas */}
          {SIDES.map(([s, mirror]) => <g key={s} transform={mirror}><path className="osito-brazo" d={ARM} fill={s === 'd' ? SHADE : FUR} stroke={INK} strokeWidth="6" /></g>)}
        </g>
        {/* Patas: apoyadas sobre la tarjeta */}
        {SIDES.map(([s, mirror]) => (
          <g key={s} transform={mirror}>
            <g className="osito-pata">
              <path d={PAW} fill={FUR} stroke={INK} strokeWidth="6" />
              <path d={s === 'd' ? 'M60 206C70 212 98 212 108 206C104 214 96 218 84 218S64 214 60 206zM57 182C59 172 66 166 74 164C64 176 62 194 66 208C58 204 56 196 57 182z' : 'M60 206C70 212 98 212 108 206C104 214 96 218 84 218S64 214 60 206zM111 182C109 172 102 166 94 164C104 176 106 194 102 208C110 204 112 196 111 182z'} fill={SHADE} />
              <path className="osito-dedos-abajo" d="M74 219V204M94 219V204" stroke={INK} strokeWidth="5" strokeLinecap="round" />
              <path className="osito-dedos-arriba" d="M74 162V176M94 162V176" stroke={INK} strokeWidth="5" strokeLinecap="round" />
              <g className="osito-palma" fill="#f0a184"><ellipse cx="84" cy="199" rx="14" ry="11" /><circle cx="68" cy="181" r="5.5" /><circle cx="84" cy="175" r="5.5" /><circle cx="100" cy="181" r="5.5" /></g>
            </g>
          </g>
        ))}
      </svg>
    </div></div>
  );
}
