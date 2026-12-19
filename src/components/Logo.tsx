type Props = { className?: string; size?: number };

export default function Logo({ className = "", size = 34 }: Props) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className="christmas-logo-mark"><img
        src="/brand/cloudisoft-mark-96.webp"
        srcSet="/brand/cloudisoft-mark-96.webp 96w, /brand/cloudisoft-mark-192.webp 192w"
        sizes={`${size}px`}
        alt=""
        width={size}
        height={Math.round(size * 0.8)}
        className="shrink-0"
        decoding="async"
      /><svg className="christmas-logo-hat" viewBox="0 0 64 52" aria-hidden="true">
        <defs>
          <linearGradient id="hatRed" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff5a6a" /><stop offset=".55" stopColor="#e11d3a" /><stop offset="1" stopColor="#9f0f28" />
          </linearGradient>
          <radialGradient id="hatFur" cx=".4" cy=".3" r=".8">
            <stop offset="0" stopColor="#ffffff" /><stop offset=".7" stopColor="#f1ecf4" /><stop offset="1" stopColor="#cfc6d8" />
          </radialGradient>
        </defs>
        <g className="hat-flop">
          <path d="M9 38 C10 22 20 9 34 7 C44 5.5 52 10 56 19 C57.5 22.5 56 25 53 24.5 C50 18 44 15 39 17 C45 22 48 30 49 38 Z" fill="url(#hatRed)" />
          <path d="M20 34 C22 22 29 14 37 12" stroke="#ffffff" strokeOpacity=".28" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <circle cx="54.5" cy="25" r="6.2" fill="url(#hatFur)" />
        </g>
        <rect x="4" y="34" width="50" height="12" rx="6" fill="url(#hatFur)" />
        <path d="M8 44 h42" stroke="#b9afc6" strokeOpacity=".55" strokeWidth="1.4" strokeLinecap="round" />
      </svg></span>
      <span className="font-display text-[15px] font-semibold uppercase tracking-[0.24em] text-bone">
        Cloudisoft
      </span>
    </span>
  );
}
