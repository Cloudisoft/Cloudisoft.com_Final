import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { XMAS_END, XMAS_OFFERS, XMAS_START, pctOff, useNow, waLink } from "../lib/xmas";

const KEY = "cloudi-xmas-popup-v1";
const DELAY = 4500;

/** Festive offers popup: opens once per browser session, a few seconds after
 *  the first page loads, during the campaign window. Native <dialog> gives
 *  Esc-to-close, focus containment and an inert page behind it. */
export default function OffersPopup() {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const now = useNow();

  useEffect(() => {
    const t = Date.now();
    if (t < XMAS_START || t >= XMAS_END) return;
    try {
      if (sessionStorage.getItem(KEY)) return;
    } catch {
      /* storage blocked: still show once per page view */
    }
    const id = window.setTimeout(() => {
      const d = ref.current;
      if (!d || d.open) return;
      if (typeof d.showModal === "function") d.showModal();
      else d.setAttribute("open", "");
      setOpen(true);
      try { sessionStorage.setItem(KEY, "1"); } catch { /* ignore */ }
    }, DELAY);
    return () => window.clearTimeout(id);
  }, []);

  const close = () => {
    const d = ref.current;
    if (!d) return;
    d.classList.add("is-closing");
    window.setTimeout(() => {
      d.classList.remove("is-closing");
      if (typeof d.close === "function") d.close();
      else d.removeAttribute("open");
      setOpen(false);
    }, 260);
  };

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onCancel = (e: Event) => { e.preventDefault(); close(); };
    d.addEventListener("cancel", onCancel);
    return () => d.removeEventListener("cancel", onCancel);
  }, []);

  const left = Math.max(0, XMAS_END - (now || XMAS_START));
  const d = Math.floor(left / 86400000);
  const h = Math.floor((left % 86400000) / 3600000);
  const m = Math.floor((left % 3600000) / 60000);
  const s = Math.floor((left % 60000) / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <dialog
      ref={ref}
      className="xm-pop"
      aria-labelledby="xm-pop-title"
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div className="xm-pop-card">
        <div className="xm-pop-confetti" aria-hidden="true">
          {open && Array.from({ length: 28 }, (_, i) => (
            <i key={i} style={{ "--a": `${(i / 28) * 360}deg`, "--d": `${(i % 5) * 0.04}s`, "--c": ["#ffd93d", "#ff3b5c", "#5eead4", "#c084fc", "#4ade80"][i % 5] } as React.CSSProperties} />
          ))}
        </div>

        <button type="button" className="xm-pop-x" onClick={close} aria-label="Close offers">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
        </button>

        <div className="xm-pop-gift" aria-hidden="true">
          <svg viewBox="0 0 120 110">
            <rect x="16" y="50" width="88" height="56" rx="6" fill="#d61f36" />
            <rect x="52" y="50" width="16" height="56" fill="#ffd76a" />
            <g className="xm-pop-lid">
              <rect x="10" y="36" width="100" height="18" rx="5" fill="#ef2b45" />
              <rect x="52" y="36" width="16" height="18" fill="#ffe9a0" />
              <path d="M60 36 C44 16 28 18 34 30 C38 37 50 36 60 36 C70 36 82 37 86 30 C92 18 76 16 60 36 Z" fill="none" stroke="#ffd76a" strokeWidth="6" strokeLinejoin="round" />
            </g>
            <g className="xm-pop-glow"><circle cx="60" cy="44" r="26" fill="#ffd93d" opacity=".55" /></g>
          </svg>
        </div>

        <p className="xm-pop-greet">Merry Christmas &amp; Happy New Year</p>
        <h2 id="xm-pop-title">Your festive gifts are here</h2>
        <p className="xm-pop-lede">Save up to 65% on our most-requested services until 5 January 2027.</p>

        <ul className="xm-pop-list">
          {XMAS_OFFERS.map((o) => (
            <li key={o.id} style={{ "--hue": o.hue } as React.CSSProperties}>
              <span className="xm-pop-name">{o.name}</span>
              <span className="xm-pop-prices">
                <del>${o.was.toLocaleString("en-US")}</del>
                <strong>${o.now}</strong>
                <em>−{pctOff(o)}%</em>
              </span>
            </li>
          ))}
        </ul>
        <p className="xm-pop-note">Websites include a free domain and 2 business emails for 1 year. Hosting is charged separately.</p>

        <div className="xm-pop-timer" role="timer" aria-label="Time left on the offers">
          Ends in <b>{d}d {pad(h)}h {pad(m)}m {pad(s)}s</b>
        </div>

        <div className="xm-pop-actions">
          <a className="xm-btn xm-btn-gold" href={waLink("Hi Cloudisoft, I'd like to claim a Christmas & New Year offer.")} target="_blank" rel="noopener noreferrer" onClick={close}>
            <span>Claim on WhatsApp</span> <span aria-hidden="true">↗</span>
          </a>
          <Link className="xm-btn xm-btn-ghost" to="/#christmas-offers" onClick={close}>See the offers</Link>
        </div>
        <button type="button" className="xm-pop-later" onClick={close}>Maybe later</button>
      </div>
    </dialog>
  );
}
