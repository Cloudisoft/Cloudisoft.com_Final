import { lazy, useEffect, useRef, useState } from "react";
import WebGLGate from "./three/WebGLGate";
import { waLink } from "../lib/xmas";

const Gift3D = lazy(() => import("./three/Gift3D"));

function GiftFallback() {
  return (
    <div className="xm-gift-fallback" aria-hidden="true">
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

/** Pinned scroll scene: as you scroll, a 3D present unwraps and the
 *  "loading" meter fills — teasing what Cloudisoft is launching this season. */
export default function SomethingSpecial() {
  const ref = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [pct, setPct] = useState(0);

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
      setPct(Math.min(99, Math.round(p * 99)));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, []);

  const stage = pct < 35 ? "Wrapping it up…" : pct < 70 ? "Tying the ribbon…" : pct < 95 ? "Almost ready…" : "Nearly unwrapped";

  return (
    <section ref={ref} className="xm-special" aria-labelledby="xm-special-title">
      <div className="xm-special-pin">
        <div className="xm-special-sky" aria-hidden="true" />
        <div className="section xm-special-grid">
          <div className="xm-special-copy">
            <p className="xm-special-tag"><span className="xm-live-dot" /> Loading something special</p>
            <h2 id="xm-special-title">
              This Christmas, we’re unwrapping <em>something special.</em>
            </h2>
            <p className="xm-special-lede">
              Our team has been building a new surprise for businesses like yours. It’s almost out of the box. Keep scrolling to
              peek inside, and get on the list to hear about it first.
            </p>
            <div className="xm-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Christmas surprise loading">
              <div className="xm-meter-row"><span>{stage}</span><b>{pct}%</b></div>
              <div className="xm-meter-bar"><i style={{ width: `${pct}%` }} /></div>
            </div>
            <a className="xm-btn xm-btn-gold" data-magnetic href={waLink("Hi Cloudisoft, please tell me first when your Christmas surprise launches!")} target="_blank" rel="noopener noreferrer">
              <span>Tell me first on WhatsApp</span> <span aria-hidden="true">↗</span>
            </a>
          </div>
          <div className="xm-special-stage">
            <div className="xm-special-halo" aria-hidden="true" />
            <WebGLGate Scene={Gift3D} props={{ progress }} fallback={<GiftFallback />} defer="visible" />
          </div>
        </div>
      </div>
    </section>
  );
}
