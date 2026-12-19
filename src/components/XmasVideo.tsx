import { useEffect, useRef, useState } from "react";
import { waLink } from "../lib/xmas";

/** 25-second Christmas offer film. Nothing downloads until it is near the
 *  viewport; it plays muted while on screen and pauses when you scroll away. */
export default function XmasVideo() {
  const box = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const pre = new IntersectionObserver(([e]) => e.isIntersecting && (setNear(true), pre.disconnect()), { rootMargin: "600px 0px" });
    const io = new IntersectionObserver(([e]) => {
      const v = vid.current;
      if (!v) return;
      if (e.isIntersecting) v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.45 });
    pre.observe(el); io.observe(el);
    return () => { pre.disconnect(); io.disconnect(); };
  }, [near]);

  return (
    <section className="xm-film" aria-labelledby="xm-film-title">
      <div className="section xm-film-grid">
        <div className="xm-film-copy reveal">
          <h2 id="xm-film-title">The festive offers, <em>in 25 seconds.</em></h2>
          <p>Three offers, one deadline, and Santa on the way. Watch it, share it, then claim yours before 5 January.</p>
          <a className="xm-btn xm-btn-gold" data-magnetic href={waLink("Hi Cloudisoft, I saw your Christmas video and I'd like to claim an offer.")} target="_blank" rel="noopener noreferrer">
            <span>Claim on WhatsApp</span> <span aria-hidden="true">↗</span>
          </a>
        </div>
        <div className="reveal"><div ref={box} className={`xm-film-frame ${playing ? "is-playing" : ""}`}>
          <video
            ref={vid}
            className="xm-film-video"
            poster={near ? "/media/xmas-offer-poster.webp" : undefined}
            muted
            loop
            playsInline
            preload="none"
            controls
            onPlaying={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            aria-label="Cloudisoft Christmas and New Year offers video, 25 seconds"
          >
            {near && <source src="/media/xmas-offer-25s.mp4" type="video/mp4" />}
          </video>
          <span className="xm-film-badge">0:25 · tap for sound</span>
        </div></div>
      </div>
    </section>
  );
}
