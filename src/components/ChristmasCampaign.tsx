import { useEffect, useState } from "react";

const CAMPAIGN_START = new Date("2026-12-15T04:30:00.000Z").getTime(); // 15 Dec, 10:00 IST
const CAMPAIGN_END = new Date("2027-01-05T18:30:00.000Z").getTime(); // 6 Jan, 00:00 IST

function useNow() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function Countdown({ now, target, label }: { now: number; target: number; label: string }) {
  const remaining = Math.max(0, target - now);
  const days = Math.floor(remaining / 86400000);
  const hours = Math.floor((remaining % 86400000) / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  return (
    <span className="christmas-countdown" aria-live="off">
      <span className="christmas-countdown-label">{label}</span>
      <strong>{days}d {String(hours).padStart(2, "0")}h {String(minutes).padStart(2, "0")}m {String(seconds).padStart(2, "0")}s</strong>
    </span>
  );
}

function ChristmasMotion() {
  return (
    <div className="christmas-motion" aria-hidden="true">
      <div className="christmas-sky-snow">
        {Array.from({ length: 34 }, (_, i) => <i key={i} style={{ "--x": `${(i * 37) % 100}%`, "--size": `${2 + (i % 4)}px`, "--fall": `${8 + (i % 9)}s`, "--delay": `-${(i * 1.7) % 16}s`, "--sway": `${(i % 2 ? 1 : -1) * (12 + i % 20)}px` } as React.CSSProperties} />)}
      </div>
      <div className="santa-flight">
        <svg className="santa-sleigh-art" viewBox="0 0 420 150" role="presentation">
          <defs>
            <linearGradient id="sleighGold" x1="0" x2="1"><stop stopColor="#9d4a13"/><stop offset=".45" stopColor="#ffd978"/><stop offset="1" stopColor="#a85a18"/></linearGradient>
            <linearGradient id="sleighRed" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ff5a50"/><stop offset="1" stopColor="#8c1027"/></linearGradient>
            <filter id="sleighGlow"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          </defs>
          <path d="M18 73 C112 5 260 8 394 45" fill="none" stroke="#ffd77a" strokeWidth="2" strokeDasharray="2 9" opacity=".7"/>
          <g className="sleigh-sparkles" fill="#ffe9a6" filter="url(#sleighGlow)"><circle cx="44" cy="55" r="3"/><circle cx="102" cy="32" r="2"/><circle cx="154" cy="24" r="2.5"/><circle cx="350" cy="39" r="3"/></g>
          <g className="reindeer-one" stroke="#9c542d" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="#b87543">
            <ellipse cx="92" cy="62" rx="22" ry="11"/><path d="M108 58 L123 43 L137 45 L141 53 L129 60 L120 56"/><path d="M133 45 L137 30 M137 34 L147 27 M136 36 L127 26 M85 70 L80 91 M98 70 L105 90 M75 62 L63 55"/><path d="M123 43 L120 30 L114 23 M120 31 L130 22" fill="none"/>
          </g>
          <g className="reindeer-two" stroke="#9c542d" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="#b87543">
            <ellipse cx="172" cy="53" rx="23" ry="12"/><path d="M190 49 L207 34 L221 36 L225 44 L213 51 L201 47"/><path d="M217 36 L221 22 M221 26 L231 19 M220 28 L211 18 M165 61 L160 82 M180 62 L188 81" fill="none"/>
          </g>
          <path d="M62 78 Q100 96 139 80 L188 73" fill="none" stroke="#ffd77a" strokeWidth="2"/>
          <g className="sleigh-body">
            <path d="M210 74 Q244 57 293 69 L330 89 Q326 113 294 116 L231 108 Q211 100 210 74Z" fill="url(#sleighRed)" stroke="url(#sleighGold)" strokeWidth="5"/>
            <path d="M232 75 Q252 49 282 55 Q301 58 307 78 L274 81Z" fill="#7d1027" stroke="#ffd77a" strokeWidth="3"/>
            <path d="M218 110 Q269 133 333 113 Q351 107 358 91" fill="none" stroke="url(#sleighGold)" strokeWidth="6" strokeLinecap="round"/>
            <path d="M232 91 L302 94" stroke="#ffd77a" strokeWidth="3" opacity=".8"/>
            <rect x="248" y="58" width="20" height="18" rx="4" fill="#f4c7a1"/>
            <circle cx="259" cy="60" r="13" fill="#f2c9a8"/>
            <path d="M245 58 Q244 36 265 38 Q281 42 272 57 L263 53 L253 59Z" fill="#f7f4ed"/>
            <path d="M245 48 Q257 22 280 42 L274 51 L255 50Z" fill="#b9142d"/>
            <circle cx="274" cy="43" r="6" fill="#fff"/>
          </g>
        </svg>
      </div>
      <div className="christmas-gift-scene">
        <div className="gift-aura" />
        <div className="floating-gift gift-small gift-small-one">🎁</div>
        <div className="floating-gift gift-small gift-small-two">🎁</div>
        <svg viewBox="0 0 180 170" className="hero-gift-art">
          <defs><linearGradient id="giftRed" x1="0" x2="1"><stop stopColor="#a90826"/><stop offset=".5" stopColor="#fa3445"/><stop offset="1" stopColor="#9d0827"/></linearGradient><linearGradient id="giftGold" x1="0" x2="1"><stop stopColor="#b86a18"/><stop offset=".5" stopColor="#fff0a2"/><stop offset="1" stopColor="#c17b20"/></linearGradient></defs>
          <path d="M20 65 L160 65 L151 158 L29 158Z" fill="url(#giftRed)" stroke="#ffd36e" strokeWidth="3"/>
          <path d="M75 65 L105 65 L101 158 L79 158Z" fill="url(#giftGold)"/>
          <path d="M14 51 Q90 38 166 51 L160 76 L20 76Z" fill="#c91431" stroke="#ffd36e" strokeWidth="3"/>
          <path d="M76 50 Q40 14 57 10 Q78 4 89 48 Q104 4 126 12 Q142 25 101 52" fill="none" stroke="#ffdc83" strokeWidth="9" strokeLinecap="round"/>
          <g className="gift-lid"><path d="M12 48 Q90 33 168 48 L164 69 Q90 57 16 69Z" fill="#e5213d" stroke="#ffdc83" strokeWidth="3"/><path d="M77 48 Q43 8 59 7 Q80 2 90 47 Q107 3 128 11 Q142 24 101 50" fill="none" stroke="#ffe6a0" strokeWidth="9" strokeLinecap="round"/></g>
          <path d="M89 77 L89 155" stroke="#fff0a2" strokeWidth="4" opacity=".55"/>
        </svg>
        <span className="gift-glint gift-glint-one">✦</span><span className="gift-glint gift-glint-two">✧</span>
      </div>
    </div>
  );
}

export default function ChristmasCampaign() {
  const now = useNow();
  useEffect(() => {
    const active = now >= CAMPAIGN_START && now < CAMPAIGN_END;
    document.documentElement.classList.toggle("christmas-active", active);
    return () => document.documentElement.classList.remove("christmas-active");
  }, [now]);
  if (!now || now < CAMPAIGN_START || now >= CAMPAIGN_END) return null;

  const whatsapp = "https://wa.me/916359982596?text=" + encodeURIComponent("Hi Cloudisoft, I'd like to claim a Christmas 2026 festive offer.");
  return (
    <>
      <ChristmasMotion />
      <section className="christmas-campaign" aria-label="Cloudisoft Christmas campaign">
        <div className="christmas-campaign-inner">
          <div className="christmas-campaign-copy">
            <span className="christmas-kicker">✦ CLOUDISOFT FESTIVE EDITION 2026–27 · OFFERS LIVE NOW</span>
            <p className="christmas-campaign-title">Your Holidays. Our Technology.</p>
            <p className="christmas-campaign-subtitle">You Celebrate. We Automate. Make more room for what matters this holiday season.</p>
          </div>
          <div className="christmas-campaign-action">
            <span className="christmas-live">Christmas offers are live · Bookings open</span>
            <Countdown now={now} target={CAMPAIGN_END} label="Offer ends 5 January ·" />
            <a className="christmas-cta" href={whatsapp} target="_blank" rel="noopener noreferrer">Claim your offer <span aria-hidden="true">↗</span></a>
          </div>
        </div>
        <div className="christmas-offer-strip" aria-label="Christmas offer prices">
          <span><b>Websites</b> $69</span><span><b>E-commerce Websites</b> $350</span><span><b>AI Voice Agents</b> $799</span>
          <small>Website offer: free domain for 1 year + 2 business emails for 1 year. Hosting charges separate.</small>
        </div>
      </section>
    </>
  );
}
