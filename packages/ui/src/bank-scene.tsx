import { Mark } from './icons';

/**
 * Sign-in illustration: a classic bank front with the WhiteBank mark on the pediment, a city behind it. Flat SVG drawn
 * in code, every color a CSS variable set on `.auth-side` in wb.css, so the light theme is a day scene and the dark
 * theme a night scene with lit windows. Decoration only: the caller hides it from screen readers.
 */
type Box = [x: number, w: number, h: number];

// Skyline behind the bank, [x, width, height] standing on the ground line (y 760 in scene units).
const FAR: Box[] = [[-100, 110, 330], [0, 80, 430], [70, 120, 300], [560, 100, 380], [650, 80, 470], [720, 140, 310], [850, 70, 400]];
const NEAR: Box[] = [[-80, 90, 230], [-10, 100, 280], [600, 90, 250], [680, 110, 290], [800, 100, 220]];

const f = (v: string) => ({ fill: `var(--bk-${v})` });

/** A building with a window grid. Lit windows follow a fixed pattern, so server and browser draw the same picture. */
function Tower({ b, tone, seed }: { b: Box; tone: string; seed: number }) {
  const [x, w, h] = b;
  const top = 760 - h;
  const cols = Math.floor((w - 16) / 20);
  const rows = Math.floor((h - 30) / 28);
  const pad = (w - cols * 20 + 8) / 2;
  const wins = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = (r * 7 + c * 3 + seed) % 5 === 0;
      wins.push(<rect key={`${r}-${c}`} x={x + pad + c * 20} y={top + 18 + r * 28} width={12} height={16} rx={1} style={f(lit ? 'win-lit' : 'win')} />);
    }
  }
  return (
    <g>
      <rect x={x} y={top} width={w} height={h} style={f(tone)} />
      {wins}
    </g>
  );
}

const COLUMNS = [228, 297, 366, 434, 503, 572];

export function BankScene() {
  return (
    <svg className="auth-scene" viewBox="0 0 1000 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--bk-sky1)' }} />
          <stop offset="1" style={{ stopColor: 'var(--bk-sky2)' }} />
        </linearGradient>
        <radialGradient id="bk-glow">
          <stop offset="0" style={{ stopColor: 'var(--bk-lamp)', stopOpacity: 0.9 }} />
          <stop offset="1" style={{ stopColor: 'var(--bk-lamp)', stopOpacity: 0 }} />
        </radialGradient>
      </defs>
      <rect width="1000" height="800" fill="url(#bk-sky)" />
      <g className="bk-stars">
        {[[140, 90], [260, 150], [380, 70], [520, 120], [700, 60], [820, 140], [900, 80], [60, 200], [460, 190]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} style={f('star')} />
        ))}
      </g>
      <circle cx="790" cy="170" r="44" className="bk-orb" style={f('orb')} />

      <g transform="translate(100,-60)">
        {FAR.map((b, i) => <Tower key={`f${i}`} b={b} tone="far" seed={i} />)}
        {NEAR.map((b, i) => <Tower key={`n${i}`} b={b} tone="near" seed={i + 2} />)}

        {/* Sidewalk, curb and road with lane marks */}
        <rect x="-100" y="756" width="1000" height="28" style={f('side')} />
        <rect x="-100" y="784" width="1000" height="4" style={f('curb')} />
        <rect x="-100" y="788" width="1000" height="100" style={f('ground')} />
        {Array.from({ length: 14 }, (_, i) => (
          <rect key={i} x={-90 + i * 72} y={826} width={36} height={4} rx={2} style={f('dash')} />
        ))}

        {/* Trees */}
        {[70, 730].map((x) => (
          <g key={x}>
            <rect x={x - 5} y={690} width={10} height={70} style={f('trunk')} />
            <circle cx={x} cy={668} r={34} style={f('tree')} />
            <circle cx={x - 22} cy={690} r={24} style={f('tree2')} />
            <circle cx={x + 22} cy={688} r={26} style={f('tree2')} />
          </g>
        ))}

        {/* Street lamps */}
        {[128, 672].map((x) => (
          <g key={x}>
            <circle cx={x} cy={600} r={40} fill="url(#bk-glow)" className="bk-glow" />
            <rect x={x - 3} y={604} width={6} height={154} style={f('pole')} />
            <rect x={x - 10} y={592} width={20} height={14} rx={3} style={f('lamp')} />
          </g>
        ))}

        {/* Steps */}
        <rect x="150" y="732" width="500" height="26" style={f('step3')} />
        <rect x="168" y="708" width="464" height="24" style={f('step2')} />
        <rect x="186" y="686" width="428" height="22" style={f('step1')} />
        <rect x="194" y="672" width="412" height="14" style={f('stone2')} />

        {/* Wall behind the columns, door and windows */}
        <rect x="204" y="476" width="392" height="196" style={f('stone2')} />
        <rect x="384" y="572" width="32" height="100" rx="2" style={f('door')} />
        <path d="M384 576 a16 16 0 0 1 32 0" style={f('door')} />
        {[262, 331, 468, 537].map((x) => (
          <rect key={x} x={x - 11} y={540} width={22} height={64} rx={2} style={f('bwin')} />
        ))}

        {/* Columns */}
        {COLUMNS.map((cx) => (
          <g key={cx}>
            <rect x={cx - 24} y={656} width={48} height={16} style={f('stone')} />
            <rect x={cx - 17} y={486} width={34} height={170} style={f('col')} />
            <rect x={cx + 6} y={486} width={11} height={170} style={f('colsh')} />
            <rect x={cx - 20} y={478} width={40} height={8} style={f('stone')} />
            <rect x={cx - 25} y={466} width={50} height={12} style={f('stone')} />
          </g>
        ))}

        {/* Entablature: architrave, frieze with the name, cornice */}
        <rect x="190" y="450" width="420" height="16" style={f('stone')} />
        <rect x="190" y="414" width="420" height="36" style={f('frieze')} />
        <text x="400" y="439" textAnchor="middle" className="bk-name" style={f('frieze-t')}>WHITEBANK</text>
        <rect x="178" y="402" width="444" height="12" style={f('stone')} />

        {/* Pediment with the mark */}
        <polygon points="178,402 400,318 622,402" style={f('stone')} />
        <polygon points="212,394 400,330 588,394" style={f('stone2')} />
        <svg x="376" y="356" width="48" height="27" viewBox="0 0 83 47" className="bk-mark">
          <Mark />
        </svg>
        <polyline points="174,404 400,314 626,404" fill="none" strokeWidth="4" strokeLinejoin="round" style={{ stroke: 'var(--bk-roof)' }} />
      </g>
    </svg>
  );
}
