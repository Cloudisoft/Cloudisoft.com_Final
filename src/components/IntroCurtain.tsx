import { useEffect, useState } from "react";

const KEY = "cloudi-xmas-intro-v1";

/** First visit of the session: a short "loading something special" wrap,
 *  then the paper tears open from the centre. Skippable, ~1.8 s, and absent
 *  from the prerendered HTML so crawlers and no-JS visitors never see it. */
export default function IntroCurtain() {
  const [phase, setPhase] = useState<"off" | "in" | "open">("off");
  useEffect(() => {
    try { if (sessionStorage.getItem(KEY)) return; sessionStorage.setItem(KEY, "1"); } catch { /* ignore */ }
    setPhase("in");
    const a = window.setTimeout(() => setPhase("open"), 1700);
    const b = window.setTimeout(() => setPhase("off"), 2700);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, []);
  if (phase === "off") return null;
  return (
    <div className={`xm-intro ${phase === "open" ? "is-open" : ""}`} role="status" aria-live="polite" onClick={() => setPhase("open")}>
      <div className="xm-intro-half xm-intro-l" />
      <div className="xm-intro-half xm-intro-r" />
      <div className="xm-intro-ribbon-v" />
      <div className="xm-intro-core">
        <svg className="xm-intro-bow" viewBox="0 0 120 70" aria-hidden="true">
          <path d="M60 40 C40 6 12 10 20 32 C26 46 46 42 60 40 C74 42 94 46 100 32 C108 10 80 6 60 40 Z" fill="none" stroke="#ffe08a" strokeWidth="8" strokeLinejoin="round" />
          <circle cx="60" cy="40" r="9" fill="#ffe08a" />
        </svg>
        <p className="xm-intro-text">Loading something special<span className="xm-intro-dots"><i>.</i><i>.</i><i>.</i></span></p>
        <p className="xm-intro-sub">Merry Christmas from Cloudisoft</p>
        <div className="xm-intro-bar"><i /></div>
      </div>
    </div>
  );
}
