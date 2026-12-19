import { useEffect, useRef, useState } from "react";
import VoiceDemo from "./VoiceDemo";
import { XMAS_OFFERS, pctOff, waLink, type XmasOffer } from "../lib/xmas";

/** Counts from the old price down to the festive price once the gift is unwrapped. */
function PriceDrop({ o, go }: { o: XmasOffer; go: boolean }) {
  const [v, setV] = useState(o.was);
  useEffect(() => {
    if (!go) return;
    let raf = 0;
    const t0 = performance.now() + 550;
    const dur = 1300;
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / dur));
      const e = 1 - Math.pow(1 - k, 4);
      setV(Math.round(o.was + (o.now - o.was) * e));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [go, o.was, o.now]);
  return (
    <div className="xm-price" aria-label={`Was $${o.was}, now $${o.now}`}>
      <span className="xm-was" aria-hidden="true">${o.was.toLocaleString("en-US")}</span>
      <span className="xm-now" aria-hidden="true">
        <sup>$</sup>
        {v.toLocaleString("en-US")}
      </span>
    </div>
  );
}

function GiftCard({ o, featured }: { o: XmasOffer; featured?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) return setOpen(true);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setOpen(true), io.disconnect()), { threshold: 0.45 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Pointer tilt + spotlight
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.setProperty("--rx", ((0.5 - y) * 10).toFixed(2) + "deg");
        el.style.setProperty("--ry", ((x - 0.5) * 12).toFixed(2) + "deg");
        el.style.setProperty("--gx", (x * 100).toFixed(1) + "%");
        el.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
      });
    };
    const leave = () => { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); cancelAnimationFrame(raf); };
  }, []);

  return (
    <article
      ref={ref}
      className={`xm-gift ${open ? "is-open" : ""} ${featured ? "is-featured" : ""}`}
      style={{ "--hue": o.hue } as React.CSSProperties}
    >
      <div className="xm-gift-body">
        <div className="xm-gift-wrap" aria-hidden="true">
          <i className="xm-rib-v" />
          <i className="xm-rib-h" />
          <span className="xm-bow"><i /><i /><b /></span>
        </div>
        <div className="xm-gift-top">
          <h3>{o.name}</h3>
          <span className="xm-off">−{pctOff(o)}%</span>
        </div>
        <PriceDrop o={o} go={open} />
        <p className="xm-blurb">{o.blurb}</p>
        <ul className="xm-perks">
          {o.perks.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <a className="xm-claim" href={waLink(o.msg)} target="_blank" rel="noopener noreferrer">
          Claim on WhatsApp <span aria-hidden="true">↗</span>
        </a>
        {featured && <span className="xm-flag">Biggest saving</span>}
      </div>
    </article>
  );
}

export default function XmasOffers() {
  const [voice, web, commerce] = XMAS_OFFERS;
  return (
    <>
      <section id="christmas-offers" className="xm-offers" aria-labelledby="xm-offers-title">
        <div className="xm-offers-glow" aria-hidden="true" />
        <div className="section relative">
          <header className="xm-offers-head reveal">
            <h2 id="xm-offers-title">
              Three gifts for <em>a very good 2027.</em>
            </h2>
            <p>A little more room in your budget, a lot more room to grow. Festive prices on our most-requested services, until 5 January.</p>
          </header>
          <div className="xm-gifts">
            <GiftCard o={voice} />
            <GiftCard o={web} featured />
            <GiftCard o={commerce} />
          </div>
          <p className="xm-terms">Limited-time offer · Terms apply · Claim before 5 January 2027 · Prices in USD</p>
        </div>
      </section>

      <section className="xm-demo" aria-labelledby="xm-demo-title">
        <div className="section xm-demo-grid">
          <div className="xm-demo-copy reveal">
            <h2 id="xm-demo-title">
              Closed for the holidays? <em>Your AI agent isn’t.</em>
            </h2>
            <p>
              Press play to hear a sample call: an AI receptionist booking, rescheduling and confirming appointments. It keeps
              answering while your team is with their families.
            </p>
            <a className="xm-btn xm-btn-gold" href={waLink(voice.msg)} target="_blank" rel="noopener noreferrer">
              <span>Get yours for $799</span> <span aria-hidden="true">↗</span>
            </a>
          </div>
          <div id="demo" className="xm-demo-card reveal">
            <VoiceDemo />
          </div>
        </div>
      </section>
    </>
  );
}
