import { forwardRef } from "react";

/* Animated Santa team (SVG + SMIL, so every joint rotates around its own
   pivot without CSS transform-origin headaches).
   - each reindeer gallops: hips swing, knees fold, body bobs, ears flick
   - Rudolph leads with a glowing nose
   - Santa waves, laughs (mouth, eyes, belly shake) and "HO HO HO!" pops out */

const GALLOP = "0.62s";
const spline = { calcMode: "spline", keyTimes: "0;0.5;1", keySplines: "0.45 0 0.55 1;0.45 0 0.55 1" } as const;

function Leg({ x, y, hip, knee, begin, front }: { x: number; y: number; hip: string; knee: string; begin: string; front?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g>
        <animateTransform attributeName="transform" type="rotate" values={hip} dur={GALLOP} begin={begin} repeatCount="indefinite" {...spline} />
        <path d={front ? "M-5 -2 L5 -2 L3.5 22 L-3 22 Z" : "M-7 -4 L7 -4 L4 22 L-3.5 22 Z"} fill="url(#rdFur)" />
        <g transform="translate(0.5 21)">
          <g>
            <animateTransform attributeName="transform" type="rotate" values={knee} dur={GALLOP} begin={begin} repeatCount="indefinite" {...spline} />
            <path d="M-3 0 L3 0 L2.2 19 L-2.2 19 Z" fill="#7a4524" />
            <path d="M-3.2 18 h6.6 l-.6 5 h-5.6 Z" fill="#2b1a12" />
          </g>
        </g>
      </g>
    </g>
  );
}

function Reindeer({ x, y, delay, rudolph, scale = 1 }: { x: number; y: number; delay: number; rudolph?: boolean; scale?: number }) {
  const b = `-${delay}s`;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 2; 0 -7; 0 2" dur={GALLOP} begin={b} repeatCount="indefinite" {...spline} />
        {/* far legs (darker, behind body) */}
        <g opacity=".72">
          <Leg x={28} y={8} front hip="-48;22;-48" knee="8;72;8" begin={`-${delay + 0.12}s`} />
          <Leg x={-30} y={6} hip="38;-30;38" knee="-6;-62;-6" begin={`-${delay + 0.12}s`} />
        </g>
        {/* tail */}
        <path d="M-46 -6 q-10 -6 -8 -14 q8 2 12 10 Z" fill="#f6ead8" />
        {/* body */}
        <ellipse cx="0" cy="0" rx="48" ry="19" fill="url(#rdBody)" />
        <path d="M-36 8 Q0 22 34 9 Q2 16 -36 8 Z" fill="#e8c79b" opacity=".75" />
        {/* harness */}
        <path d="M18 -18 Q24 0 18 18" stroke="#b91c32" strokeWidth="6" fill="none" />
        <circle cx="21" cy="-6" r="2.6" fill="#ffd76a" /><circle cx="22.5" cy="2" r="2.6" fill="#ffd76a" /><circle cx="21" cy="10" r="2.6" fill="#ffd76a" />
        {/* near legs */}
        <Leg x={30} y={9} front hip="-48;22;-48" knee="8;72;8" begin={b} />
        <Leg x={-32} y={7} hip="38;-30;38" knee="-6;-62;-6" begin={b} />
        {/* neck + head (nods with the stride) */}
        <g transform="translate(36 -8)">
          <g>
            <animateTransform attributeName="transform" type="rotate" values="-4;7;-4" dur={GALLOP} begin={b} repeatCount="indefinite" {...spline} />
            <path d="M-8 4 C0 -14 8 -26 18 -36 L30 -28 C22 -18 14 -4 10 8 Z" fill="url(#rdBody)" />
            <path d="M0 2 C6 -10 12 -20 20 -28" stroke="#e8c79b" strokeWidth="4" opacity=".55" fill="none" strokeLinecap="round" />
            {/* antlers */}
            <g stroke="#e2c08e" strokeWidth="3.2" strokeLinecap="round" fill="none">
              <path d="M20 -42 C16 -56 10 -62 2 -66 M14 -54 C10 -56 7 -60 6 -64 M17 -50 C22 -58 22 -64 20 -70" />
              <path d="M26 -42 C28 -56 34 -62 42 -66 M31 -53 C36 -56 38 -60 38 -64 M29 -50 C30 -58 28 -64 32 -70" opacity=".8" />
            </g>
            {/* ear */}
            <g transform="translate(18 -40)">
              <path d="M0 0 q-12 -6 -14 -2 q6 6 14 6 Z" fill="#8a4f28">
                <animateTransform attributeName="transform" type="rotate" values="0;-14;0;0" keyTimes="0;.15;.3;1" dur="2.6s" begin={b} repeatCount="indefinite" />
              </path>
            </g>
            {/* head */}
            <path d="M14 -46 C26 -50 40 -44 48 -36 C52 -32 50 -26 44 -26 L22 -26 C14 -28 10 -40 14 -46 Z" fill="url(#rdBody)" />
            <path d="M38 -32 C44 -30 48 -30 49 -33" stroke="#4a2a16" strokeWidth="1.4" fill="none" strokeLinecap="round" />
            <circle cx="28" cy="-40" r="2.6" fill="#1a0f0a" /><circle cx="28.8" cy="-40.8" r=".9" fill="#fff" />
            {rudolph ? (
              <>
                <circle cx="49" cy="-35" r="9" fill="#ff2d3d" opacity=".35" filter="url(#rdGlow)">
                  <animate attributeName="r" values="7;12;7" dur="1.4s" repeatCount="indefinite" />
                </circle>
                <circle cx="49" cy="-35" r="5" fill="url(#rdNose)" />
                <circle cx="47.6" cy="-36.6" r="1.4" fill="#fff" opacity=".85" />
              </>
            ) : (
              <ellipse cx="48.5" cy="-35" rx="4" ry="3.2" fill="#2b1a12" />
            )}
          </g>
        </g>
      </g>
    </g>
  );
}

function Santa() {
  return (
    <g transform="translate(150 154) scale(1.14)">
      {/* belly-laugh shake */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0;0 -2.5;0 0;0 -2.5;0 0;0 -2.5;0 0;0 0" keyTimes="0;.07;.14;.21;.28;.35;.42;1" dur="2.8s" repeatCount="indefinite" />
        {/* waving arm (behind body) */}
        <g transform="translate(22 -30)">
          <g>
            <animateTransform attributeName="transform" type="rotate" values="-150;-115;-150;-115;-150" dur="1.4s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.25;.5;.75;1" keySplines=".45 0 .55 1;.45 0 .55 1;.45 0 .55 1;.45 0 .55 1" />
            <path d="M-8 0 L8 0 L7 34 L-7 34 Z" fill="#d61f36" />
            <rect x="-9" y="28" width="18" height="8" rx="4" fill="#fff" />
            <g transform="translate(0 44)">
              <ellipse rx="8.5" ry="9" fill="#1f6f3a" />
              <path d="M5 -6 q8 -2 7 6 q-4 2 -7 0 Z" fill="#1f6f3a" />
            </g>
          </g>
        </g>
        {/* body */}
        <path d="M-34 10 C-38 -24 -20 -44 2 -44 C26 -44 40 -24 36 10 Z" fill="url(#stCoat)" />
        <rect x="-36" y="-8" width="74" height="10" rx="3" fill="#1b1013" />
        <rect x="-4" y="-10" width="14" height="14" rx="2" fill="none" stroke="#ffd76a" strokeWidth="3" />
        <path d="M2 -44 L2 10" stroke="#fff" strokeWidth="7" opacity=".95" />
        {/* reins hand */}
        <g transform="translate(36 -14)">
          <path d="M-12 -4 C0 -6 14 -2 22 4 L18 12 C8 8 -2 6 -12 8 Z" fill="#c81a30" />
          <rect x="16" y="1" width="8" height="12" rx="3" fill="#fff" transform="rotate(30 20 7)" />
          <ellipse cx="27" cy="11" rx="7" ry="6.5" fill="#1f6f3a" />
        </g>
        {/* head */}
        <g transform="translate(4 -62)">
          {/* hat flops backward */}
          <g>
            <animateTransform attributeName="transform" type="rotate" values="0 -4 -10;-6 -4 -10;0 -4 -10" dur="1.4s" repeatCount="indefinite" />
            <path d="M-22 -10 C-20 -34 -4 -44 12 -38 C2 -36 -16 -28 -30 -6 C-34 0 -40 0 -38 -6" fill="#d61f36" />
            <path d="M-22 -10 C-18 -30 0 -40 14 -34 L18 -12 Z" fill="url(#stCoat)" />
            <circle cx="-38" cy="-4" r="7" fill="#fff" />
          </g>
          <rect x="-24" y="-16" width="44" height="11" rx="5.5" fill="#fff" />
          <circle cx="0" cy="4" r="17" fill="#f7c9a6" />
          {/* rosy cheeks */}
          <circle cx="-9" cy="8" r="4.5" fill="#ff8f8f" opacity=".6" /><circle cx="12" cy="8" r="4.5" fill="#ff8f8f" opacity=".6" />
          {/* laughing eyes ^ ^ */}
          <path d="M-10 0 q3.5 -4 7 0 M4 0 q3.5 -4 7 0" stroke="#3a2418" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M-12 -6 q4 -3 8 -1 M4 -7 q4 -2 8 1" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          {/* beard */}
          <path d="M-19 4 C-24 22 -14 38 2 40 C18 38 26 22 21 4 C16 14 10 16 1 16 C-8 16 -14 14 -19 4 Z" fill="#fff" />
          <path d="M-12 22 q4 6 2 12 M10 22 q-3 6 -1 12" stroke="#e6e0ea" strokeWidth="1.6" fill="none" />
          {/* laughing mouth */}
          <ellipse cx="1" cy="17" rx="5.5" ry="2" fill="#7a1d24">
            <animate attributeName="ry" values="1.5;5.5;1.5;5.5;1.5;5.5;1.5;1.5" keyTimes="0;.07;.14;.21;.28;.35;.42;1" dur="2.8s" repeatCount="indefinite" />
          </ellipse>
          {/* moustache */}
          <path d="M1 12 C-4 8 -12 9 -16 14 C-10 16 -4 15 1 13 C6 15 12 16 18 14 C14 9 6 8 1 12 Z" fill="#fff" />
          <ellipse cx="1" cy="8" rx="4" ry="3.4" fill="#f3a58c" />
        </g>
      </g>
    </g>
  );
}

function HoHoHo() {
  const words = [
    { x: 118, y: 56, d: 0 },
    { x: 162, y: 30, d: 0.2 },
    { x: 206, y: 8, d: 0.4 },
  ];
  return (
    <g fontFamily="'Bricolage Grotesque Variable', system-ui, sans-serif" fontWeight="800" fontSize="22" fill="#fff" stroke="#b91c32" strokeWidth="5" paintOrder="stroke" letterSpacing="1">
      {words.map((w, i) => (
        <text key={i} x={w.x} y={w.y} opacity="0">
          HO!
          <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.06;.3;.42;1" dur="2.8s" begin={`${w.d}s`} repeatCount="indefinite" />
          <animateTransform attributeName="transform" type="translate" values="0 10;0 -6;0 -6" keyTimes="0;.2;1" dur="2.8s" begin={`${w.d}s`} repeatCount="indefinite" />
        </text>
      ))}
    </g>
  );
}

const SantaSleigh = forwardRef<HTMLDivElement, { className?: string }>(function SantaSleigh({ className = "" }, ref) {
  return (
    <div ref={ref} className={className} aria-hidden="true">
      <svg viewBox="0 0 900 300" width="100%" height="100%" overflow="visible">
        <defs>
          <linearGradient id="rdBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#b06a37" /><stop offset="1" stopColor="#6d3b1d" />
          </linearGradient>
          <linearGradient id="rdFur" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#97582c" /><stop offset="1" stopColor="#6d3b1d" />
          </linearGradient>
          <radialGradient id="rdNose" cx=".35" cy=".35" r=".7">
            <stop offset="0" stopColor="#ffb3b3" /><stop offset=".45" stopColor="#ff2d3d" /><stop offset="1" stopColor="#b3001a" />
          </radialGradient>
          <filter id="rdGlow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="4" /></filter>
          <linearGradient id="stCoat" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff4a5c" /><stop offset=".6" stopColor="#d61f36" /><stop offset="1" stopColor="#9c0f26" />
          </linearGradient>
          <linearGradient id="slBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e3263f" /><stop offset="1" stopColor="#8c0c22" />
          </linearGradient>
          <linearGradient id="slGold" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#b8821c" /><stop offset=".5" stopColor="#ffe9a0" /><stop offset="1" stopColor="#c48a1e" />
          </linearGradient>
        </defs>

        {/* reins */}
        <path d="M206 128 C330 150 470 120 560 116 C640 112 700 112 760 108" stroke="#c9a24a" strokeWidth="2.4" fill="none" opacity=".9">
          <animate attributeName="d" values="M206 128 C330 150 470 120 560 116 C640 112 700 112 760 108;M206 128 C330 140 470 126 560 112 C640 118 700 106 760 112;M206 128 C330 150 470 120 560 116 C640 112 700 112 760 108" dur={GALLOP} repeatCount="indefinite" />
        </path>

        <Reindeer x={392} y={168} delay={0.31} scale={0.96} />
        <Reindeer x={560} y={150} delay={0.15} scale={0.98} />
        <Reindeer x={730} y={136} delay={0} rudolph />

        {/* sleigh rocks gently on its runners */}
        <g>
          <animateTransform attributeName="transform" type="rotate" values="-1.5 150 220;1.5 150 220;-1.5 150 220" dur="1.24s" repeatCount="indefinite" {...spline} />
          {/* gift sack behind Santa */}
          <path d="M60 150 C40 110 70 70 104 86 C130 70 140 110 124 152 Z" fill="#7a4a2a" />
          <rect x="66" y="96" width="34" height="28" rx="3" fill="#2ea36b" transform="rotate(-12 83 110)" />
          <path d="M83 92 v32" stroke="#ffd76a" strokeWidth="5" transform="rotate(-12 83 110)" />
          <rect x="96" y="82" width="26" height="24" rx="3" fill="#3b82f6" transform="rotate(10 109 94)" />
          <path d="M109 80 v28" stroke="#fff" strokeWidth="4" transform="rotate(10 109 94)" />
          <Santa />
          {/* sleigh body: high curled back, deep tub, swan-neck front */}
          <path d="M26 96 C6 94 0 120 14 130 C24 138 30 150 32 166 C36 206 62 230 100 230 L214 230 C252 230 272 206 280 178 C284 162 292 150 304 148 C318 146 322 162 310 168 C300 172 294 176 292 184 C284 220 256 240 214 240 L98 240 C50 240 22 210 18 166 C16 144 12 136 6 128 C-6 112 4 88 26 96 Z" fill="#6e0a1c" />
          <path d="M30 104 C16 104 14 122 24 130 C34 140 40 152 42 164 L268 164 C274 152 282 146 292 146 C284 156 280 166 278 176 C270 206 252 226 214 226 L102 226 C66 226 46 204 42 168 C40 148 36 128 30 104 Z" fill="url(#slBody)" />
          <path d="M42 164 L270 164" stroke="url(#slGold)" strokeWidth="5" strokeLinecap="round" />
          <path d="M56 200 C80 214 110 216 140 214 L220 214 C240 212 254 204 262 190" stroke="url(#slGold)" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M110 186 c12 -14 28 -14 36 0 c8 -14 24 -14 36 0" stroke="url(#slGold)" strokeWidth="3" fill="none" strokeLinecap="round" />
          <circle cx="146" cy="196" r="5" fill="#ffd76a" />
          <path d="M26 104 C18 106 18 118 26 122" stroke="url(#slGold)" strokeWidth="3" fill="none" strokeLinecap="round" />
          {/* runners */}
          <path d="M40 256 L256 256 C290 256 304 240 308 224 C310 216 318 214 322 220" stroke="url(#slGold)" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M84 238 L78 256 M206 238 L212 256" stroke="url(#slGold)" strokeWidth="5" strokeLinecap="round" />
          {/* jingle bell on the swan-neck front */}
          <g transform="translate(312 172)">
            <animateTransform attributeName="transform" type="rotate" values="-18 312 166;18 312 166;-18 312 166" dur=".62s" repeatCount="indefinite" additive="sum" />
            <path d="M-7 0 a7 7 0 0 1 14 0 v4 h-14 Z" fill="url(#slGold)" />
            <circle cy="5" r="2.2" fill="#7a5410" />
          </g>
        </g>
        <HoHoHo />
      </svg>
    </div>
  );
});

export default SantaSleigh;
