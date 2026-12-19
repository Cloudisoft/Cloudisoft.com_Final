import { useEffect, useRef } from "react";
import { ArrowRight } from "./Icons";
import { XMAS_END, XMAS_OFFERS, useNow } from "../lib/xmas";

/* ------------------------------------------------------------------
   Christmas hero
   One rAF loop drives everything that moves: three depth layers of snow
   that lean with the cursor, twinkling sparkles, Santa's sleigh crossing
   the sky with a golden spark trail, cursor parallax on the scene and a
   scroll "dive" into the wonderland arch. Paused off-screen / hidden tab.
------------------------------------------------------------------- */

type Flake = { x: number; y: number; r: number; z: number; vy: number; ph: number };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; hue: number };

function useHeroEngine(
  root: React.RefObject<HTMLElement>,
  canvas: React.RefObject<HTMLCanvasElement>,
  sleigh: React.RefObject<HTMLImageElement>,
) {
  useEffect(() => {
    const host = root.current;
    const cv = canvas.current;
    const sl = sleigh.current;
    if (!host || !cv || !sl) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    let W = 0, H = 0, dpr = 1;
    let flakes: Flake[] = [];
    const sparks: Spark[] = [];
    let raf = 0, running = false, last = performance.now();
    let mx = 0, my = 0, tmx = 0, tmy = 0; // smoothed pointer, -1..1
    let wind = 0, lastPx = 0;
    const t0 = performance.now();

    const resize = () => {
      const r = host.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + "px"; cv.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(260, (W * H) / 5200));
      flakes = Array.from({ length: n }, () => {
        const z = Math.random();
        return { x: Math.random() * W, y: Math.random() * H, z, r: 0.6 + z * z * 3.2, vy: 18 + z * 70, ph: Math.random() * 6.28 };
      });
    };

    const onMove = (e: PointerEvent) => {
      tmx = (e.clientX / window.innerWidth) * 2 - 1;
      tmy = (e.clientY / window.innerHeight) * 2 - 1;
      wind += (e.clientX - lastPx) * 0.6;
      lastPx = e.clientX;
    };

    // Sleigh path: a gentle arc across the upper sky, then a pause.
    const CYCLE = 17000, FLY = 9500;
    const sleighAt = (t: number) => {
      const k = (t % CYCLE) / FLY;
      if (k > 1) return null;
      const e = k; // linear feels like real flight; bob adds life
      const x = -0.35 * W + e * (W * 1.7);
      const y = H * (0.2 - 0.12 * Math.sin(e * Math.PI)) + Math.sin(t / 380) * 6;
      const ang = -Math.cos(e * Math.PI) * 6 - 4;
      return { x, y, ang };
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now - t0;

      // Pointer smoothing + parallax via CSS vars (scene layers read them).
      mx += (tmx - mx) * 0.06; my += (tmy - my) * 0.06;
      wind *= 0.95;
      host.style.setProperty("--px", mx.toFixed(4));
      host.style.setProperty("--py", my.toFixed(4));

      ctx.clearRect(0, 0, W, H);

      // Snow
      const breeze = Math.sin(t / 4000) * 14 + wind + mx * 22;
      ctx.fillStyle = "#fff";
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.x += (breeze * (0.3 + f.z) + Math.sin(t / 900 + f.ph) * 12 * f.z) * dt;
        if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
        if (f.x > W + 6) f.x = -6; else if (f.x < -6) f.x = W + 6;
        ctx.globalAlpha = 0.35 + f.z * 0.6;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
      }

      // Sleigh + trail
      const s = reduce ? null : sleighAt(t + 2500);
      if (s) {
        const sw = Math.max(220, Math.min(520, W * 0.32));
        sl.style.width = sw + "px";
        sl.style.opacity = "1";
        sl.style.transform = `translate3d(${s.x - sw * 0.5}px, ${s.y - sw * 0.17}px, 0) rotate(${s.ang}deg)`;
        // emit from the sleigh runners (left/back of the art)
        const ex = s.x - sw * 0.42, ey = s.y + sw * 0.12;
        for (let i = 0; i < 5; i++) {
          sparks.push({
            x: ex + (Math.random() - 0.5) * 14, y: ey + (Math.random() - 0.5) * 10,
            vx: -40 - Math.random() * 80, vy: 10 + Math.random() * 40,
            life: 0, max: 0.9 + Math.random() * 1.4, r: 0.8 + Math.random() * 2.2, hue: 38 + Math.random() * 18,
          });
        }
      } else {
        sl.style.opacity = "0";
      }

      // Sparks (additive)
      ctx.globalCompositeOperation = "lighter";
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life += dt;
        if (p.life > p.max) { sparks.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 12 * dt; p.vx *= 0.985;
        const a = 1 - p.life / p.max;
        ctx.globalAlpha = a;
        ctx.fillStyle = `hsl(${p.hue} 100% ${60 + a * 25}%)`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.6 + a), 0, 6.283); ctx.fill();
        if (p.r > 2.2 && a > 0.5) { // star glint
          ctx.globalAlpha = a * 0.6;
          ctx.fillRect(p.x - p.r * 3, p.y - 0.4, p.r * 6, 0.8);
          ctx.fillRect(p.x - 0.4, p.y - p.r * 3, 0.8, p.r * 6);
        }
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    };

    const start = () => { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    // Scroll dive: the scene zooms toward the arch while copy lifts away.
    let sraf = 0;
    const onScroll = () => {
      if (sraf) return;
      sraf = requestAnimationFrame(() => {
        sraf = 0;
        const p = Math.min(1, Math.max(0, window.scrollY / Math.max(1, H)));
        host.style.setProperty("--dive", p.toFixed(4));
      });
    };

    resize();
    onScroll();
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop()));
    io.observe(host);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    if (fine && !reduce) window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    host.classList.add("is-live");

    return () => {
      stop(); ro.disconnect(); io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, [root, canvas, sleigh]);
}

function Countdown() {
  const now = useNow();
  const left = now ? Math.max(0, XMAS_END - now) : 0;
  const ended = now > 0 && left === 0;
  const parts: [string, number][] = [
    ["days", Math.floor(left / 86400000)],
    ["hrs", Math.floor((left % 86400000) / 3600000)],
    ["min", Math.floor((left % 3600000) / 60000)],
    ["sec", Math.floor((left % 60000) / 1000)],
  ];
  if (ended) return <p className="xm-count-ended">The festive offers have ended — thank you for celebrating with us.</p>;
  return (
    <div className="xm-count" role="timer" aria-label="Time left on Christmas offers">
      <span className="xm-count-label">Offers end 5&nbsp;Jan&nbsp;2027</span>
      <div className="xm-count-tiles">
        {parts.map(([label, v]) => {
          const txt = now ? String(v).padStart(2, "0") : "--";
          return (
            <span key={label} className="xm-tile">
              <b key={txt} className="xm-tile-num">{txt}</b>
              <small>{label}</small>
            </span>
          );
        })}
      </div>
    </div>
  );
}

const WORDS: { t: string; em?: boolean }[][] = [
  [{ t: "Run" }, { t: "smarter." }],
  [{ t: "Grow" }, { t: "bolder." }],
  [{ t: "Celebrate" }, { t: "happier.", em: true }],
];

export default function Hero() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sleigh = useRef<HTMLImageElement>(null);
  useHeroEngine(root, canvas, sleigh);

  const playDemo = () => {
    document.getElementById("demo")?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => window.dispatchEvent(new Event("cloudi:play-demo")), 650);
  };

  let w = 0;
  return (
    <section id="home" ref={root} className="xm-hero" aria-label="Cloudisoft Christmas and New Year">
      <div className="xm-scene" aria-hidden="true">
        <picture>
          <source media="(max-width: 700px)" srcSet="/xmas/wonderland-960.webp" />
          <img className="xm-plate" src="/xmas/wonderland.webp" alt="" width={1672} height={941} {...({ fetchpriority: "high" } as object)} decoding="async" />
        </picture>
        <div className="xm-aurora"><i /><i /><i /></div>
        <div className="xm-moonglow" />
        <img ref={sleigh} className="xm-sleigh" src="/xmas/sleigh.webp" alt="" width={1086} height={362} decoding="async" />
        <canvas ref={canvas} className="xm-canvas" />
        <div className="xm-shade" />
      </div>

      <div className="section xm-hero-inner">
        <div className="xm-copy">
          <a href="#christmas-offers" className="xm-live">
            <span className="xm-live-dot" /> <span>Christmas<span className="xm-hide-sm"> &amp; New Year</span> offers are live</span>
            <span className="xm-live-save">up to 65% off</span>
          </a>

          <h1 className="xm-title">
            {WORDS.map((line, i) => (
              <span key={i} className="xm-line">
                {line.map((word) => (
                  <span key={word.t} className="xm-word-mask">
                    <span className={`xm-word ${word.em ? "xm-em" : ""}`} style={{ "--i": w++ } as React.CSSProperties}>
                      {word.t}
                    </span>
                  </span>
                ))}
              </span>
            ))}
            <span className="sr-only"> — Cloudisoft AI voice agents, websites, automation and cloud for your business this Christmas.</span>
          </h1>

          <p className="xm-lede">
            Let Cloudisoft handle the technology, from AI receptionists to websites and automation, so this season you can focus on
            what matters most: <b>your team, your family and your plans for 2027.</b>
          </p>

          <div className="xm-actions">
            <a href="#christmas-offers" className="xm-btn xm-btn-gold">
              <span>Unwrap festive offers</span> <ArrowRight />
            </a>
            <button type="button" onClick={playDemo} className="xm-btn xm-btn-ghost">
              <span className="xm-play" aria-hidden="true" /> Hear the AI agent
            </button>
          </div>

          <Countdown />
        </div>
      </div>

      <div className="xm-ticker" aria-label="Christmas prices">
        <div className="xm-ticker-track">
          {[0, 1].map((k) => (
            <div key={k} className="xm-ticker-group" aria-hidden={k === 1}>
              {XMAS_OFFERS.map((o) => (
                <span key={o.id} className="xm-tick">
                  <b>{o.name}</b> <del>${o.was.toLocaleString("en-US")}</del> <strong>${o.now}</strong>
                  <i className="xm-star" aria-hidden="true" />
                </span>
              ))}
              <span className="xm-tick">
                <b>Free domain + 2 business emails</b> for 1 year with every website <i className="xm-star" aria-hidden="true" />
              </span>
            </div>
          ))}
        </div>
      </div>

      <a href="#christmas-offers" className="xm-scroll" aria-label="Scroll to the offers">
        <span />
      </a>
    </section>
  );
}
