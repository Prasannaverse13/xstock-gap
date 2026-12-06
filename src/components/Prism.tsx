// Glass prism bars: a radial fan of tilted bars with bright top edges and a soft indigo light spill.
// The whole fan drifts slowly (24s, CSS). Decorative only.
export function Prism({ bars = 14, className = "prism", style }: { bars?: number; className?: string; style?: React.CSSProperties }) {
  const W = 1100, H = 700, cx = W / 2, cy = H - 20;
  const items = Array.from({ length: bars }, (_, i) => {
    const t = i / (bars - 1);
    const angle = -62 + t * 124;
    const len = 330 + Math.sin(t * Math.PI) * 240 + ((i * 37) % 5) * 12;
    return { i, angle, len, w: 34 + ((i * 13) % 4) * 6 };
  });
  return (
    <svg className={className} style={style} viewBox={`0 0 ${W} ${H}`} aria-hidden>
      <defs>
        <radialGradient id="spill" cx="50%" cy="100%" r="70%">
          <stop offset="0%" stopColor="#4655ff" stopOpacity="0.75" />
          <stop offset="55%" stopColor="#2e21de" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#2e21de" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c7dcfe" stopOpacity="0.5" />
          <stop offset="35%" stopColor="#4655ff" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#2e21de" stopOpacity="0.02" />
        </linearGradient>
        <filter id="soft"><feGaussianBlur stdDeviation="28" /></filter>
      </defs>
      <ellipse cx={cx} cy={cy} rx="520" ry="340" fill="url(#spill)" filter="url(#soft)" />
      {items.map((b) => (
        <g key={b.i} transform={`translate(${cx} ${cy}) rotate(${b.angle})`}>
          <rect x={-b.w / 2} y={-b.len} width={b.w} height={b.len} rx="4" fill="url(#glass)" stroke="#c7dcfe" strokeOpacity="0.16" />
          <rect x={-b.w / 2} y={-b.len} width={b.w} height="3" rx="1.5" fill="#e5efff" fillOpacity="0.95" />
        </g>
      ))}
    </svg>
  );
}
