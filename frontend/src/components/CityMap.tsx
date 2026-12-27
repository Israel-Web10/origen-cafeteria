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
