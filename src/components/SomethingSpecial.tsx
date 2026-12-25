import { lazy, useEffect, useRef, useState } from "react";
import WebGLGate from "./three/WebGLGate";
import { waLink } from "../lib/xmas";

const Gift3D = lazy(() => import("./three/Gift3D"));

function GiftFallback() {
  return (
    <div className="xm-gift-fallback" aria-hidden="true">
      {/* Cloudi rises out of the box as the section scrolls (CSS, --sp) */}
      <img className="xm-fb-cloudi" src="/cloudi/cut/hehe.webp" alt="" width={384} height={290} loading="lazy" decoding="async" />
      <svg viewBox="0 0 120 110">
        <rect x="16" y="50" width="88" height="56" rx="6" fill="#c8102e" />
        <rect x="52" y="50" width="16" height="56" fill="#f2c14e" />
        <g className="xm-fb-lid">
          <rect x="10" y="36" width="100" height="18" rx="5" fill="#e0213f" />
          <rect x="52" y="36" width="16" height="18" fill="#ffe9a0" />
          <path d="M60 36 C44 16 28 18 34 30 C38 37 50 36 60 36 C70 36 82 37 86 30 C92 18 76 16 60 36 Z" fill="none" stroke="#f2c14e" strokeWidth="6" />
        </g>
      </svg>
    </div>
  );
}

/** What Cloudi can do, popping out of the box one after another. */
const SKILLS = [
  { icon: "💬", title: "Answers instantly", text: "Questions about any service, day or night", at: 76 },
  { icon: "🧭", title: "Explains what we do", text: "Websites, automation, CRMs and AI voice agents", at: 81 },
  { icon: "🎁", title: "Shows live offers", text: "Prices and this season's deals in one tap", at: 86 },
  { icon: "📝", title: "Takes your request", text: "Shares your project with our team", at: 91 },
  { icon: "📲", title: "Connects you to us", text: "WhatsApp or email, with your chat passed on", at: 95 },
];
/** What Cloudi says once it's out of the box. */
const LINES = [
  "Ta-da! 🎉 I'm Cloudi, Cloudisoft's new AI assistant!",
  "Ask me anything about websites, automation or AI voice agents.",
  "I can show you today's prices and festive offers.",
  "Need a person? I'll connect you on WhatsApp or email.",
  "Find me in the bottom corner on every page. Tap me anytime! 👋",
];
const REVEAL = 70; // % at which Cloudi is out of the box

/** Pinned scroll scene: as you scroll, a 3D present unwraps and Cloudi,
 *  Cloudisoft's AI assistant, comes out and shows what it can do. */
export default function SomethingSpecial() {
  const ref = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const talking = useRef(false);
  const [pct, setPct] = useState(0);
  const [line, setLine] = useState(0);
  const [typed, setTyped] = useState(0);
  const out = pct >= REVEAL;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      // pinned (desktop): progress through the pin; unpinned (mobile): progress across the viewport
      const raw = span > 120 ? -r.top / span : (window.innerHeight * 0.85 - r.top) / (r.height * 0.9);
      const p = Math.min(1, Math.max(0, raw));
      progress.current = p;
      el.style.setProperty("--sp", p.toFixed(4));
      setPct(p >= 0.97 ? 100 : Math.min(99, Math.round(p * 100)));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, []);

  // Cloudi talks once it's out: each line types out, waits, then the next
  useEffect(() => {
    if (!out) { setLine(0); setTyped(0); talking.current = false; return; }
    const full = LINES[line].length;
    if (typed < full) {
      talking.current = true;
      const id = window.setTimeout(() => setTyped((n) => n + 1), typed === 0 ? 900 : 28);
      return () => window.clearTimeout(id);
    }
    talking.current = false;
    const id = window.setTimeout(() => { setLine((l) => (l + 1) % LINES.length); setTyped(0); }, 2600);
    return () => window.clearTimeout(id);
  }, [out, line, typed]);

  const stage = out ? (pct >= 100 ? "Unwrapped! Say hi to Cloudi" : "Here it comes…") : pct < 30 ? "Wrapping it up…" : pct < 50 ? "Untying the ribbon…" : "Opening the lid…";

  return (
    <section ref={ref} className={`xm-special ${out ? "is-out" : ""}`} aria-labelledby="xm-special-title">
      <div className="xm-special-pin">
        <div className="xm-special-sky" aria-hidden="true" />
        <div className="section xm-special-grid">
          <div className="xm-special-copy">
            <p className="xm-special-tag"><span className="xm-live-dot" /> {out ? "Just unwrapped" : "Loading something special"}</p>
            <div className="xm-special-swap">
              <div className="xm-swap-a" aria-hidden={out}>
                <h2 id={out ? undefined : "xm-special-title"}>
                  This Christmas, we’re unwrapping <em>something special.</em>
                </h2>
                <p className="xm-special-lede">
                  Our team has been building a new surprise for businesses like yours. It’s almost out of the box. Keep scrolling to
                  peek inside.
                </p>
              </div>
              <div className="xm-swap-b" aria-hidden={!out}>
                <h2 id={out ? "xm-special-title" : undefined}>
                  Meet <em>Cloudi</em>, your AI assistant.
                </h2>
                <p className="xm-special-lede">
                  Cloudi answers questions, explains our services, shows live offers and connects you with our team. It's on
                  every page, any time of day.
                </p>
              </div>
            </div>
            <div className="xm-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Christmas surprise unwrapping">
              <div className="xm-meter-row"><span>{stage}</span><b>{pct}%</b></div>
              <div className="xm-meter-bar"><i style={{ width: `${pct}%` }} /></div>
            </div>
            <div className="xm-special-ctas">
              {out ? (
                <button type="button" className="xm-btn xm-btn-gold" data-magnetic onClick={() => window.dispatchEvent(new Event("cloudi:open"))} tabIndex={out ? 0 : -1}>
                  <span>Chat with Cloudi</span> <span aria-hidden="true">💬</span>
                </button>
              ) : (
                <a className="xm-btn xm-btn-gold" data-magnetic href={waLink("Hi Cloudisoft, please tell me first when your Christmas surprise launches!")} target="_blank" rel="noopener noreferrer">
                  <span>Tell me first on WhatsApp</span> <span aria-hidden="true">↗</span>
                </a>
              )}
            </div>
          </div>
          <div className="xm-special-stage">
            <div className="xm-special-halo" aria-hidden="true" />
            <WebGLGate Scene={Gift3D} props={{ progress, talking }} fallback={<GiftFallback />} defer="visible" />
            <p className={`xm-cloudi-say ${out && typed > 0 ? "is-on" : ""}`} aria-live="polite">
              {out ? LINES[line].slice(0, typed) : ""}
              {out && typed < LINES[line].length && typed > 0 && <i aria-hidden="true" />}
            </p>
            <ul className="xm-skills" aria-label="What Cloudi can do">
              {SKILLS.map((s, i) => (
                <li key={s.title} className={`xm-skill xm-skill-${i} ${pct >= s.at ? "is-on" : ""}`}>
                  <span className="xm-skill-ic" aria-hidden="true">{s.icon}</span>
                  <span><b>{s.title}</b><small>{s.text}</small></span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
