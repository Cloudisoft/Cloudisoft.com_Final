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
      <div className="christmas-garlands">
        <svg viewBox="0 0 1440 150" preserveAspectRatio="none" role="presentation">
          <defs>
            <linearGradient id="garlandPine" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#17472f"/><stop offset=".5" stopColor="#2c7045"/><stop offset="1" stopColor="#123b2b"/>
            </linearGradient>
            <filter id="garlandGlow" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
          </defs>
          <g className="garland-sway">
            <path d="M-20 -8 C145 5 170 115 340 112 C465 110 485 12 650 4 C815 -4 825 112 990 112 C1155 112 1180 4 1460 -8" fill="none" stroke="#0a2119" strokeWidth="15" opacity=".65"/>
            <path d="M-20 -8 C145 5 170 115 340 112 C465 110 485 12 650 4 C815 -4 825 112 990 112 C1155 112 1180 4 1460 -8" fill="none" stroke="url(#garlandPine)" strokeWidth="10" strokeLinecap="round"/>
            <path d="M-20 -8 C145 5 170 115 340 112 C465 110 485 12 650 4 C815 -4 825 112 990 112 C1155 112 1180 4 1460 -8" fill="none" stroke="#d5b56b" strokeWidth="1.5" strokeDasharray="2 11" opacity=".9"/>
            {[[28,0],[72,22],[118,49],[165,76],[215,96],[268,109],[325,113],[382,100],[432,73],[480,38],[530,12],[585,3],[650,5],[712,24],[770,58],[825,91],[880,108],[940,113],[1000,108],[1060,84],[1110,50],[1160,17],[1210,0],[1270,-4],[1330,-5],[1390,-7]].map(([x,y],i)=> <g key={i} className="garland-bulb" style={{"--bulb-delay":`${(i%7)*.31}s`} as React.CSSProperties}><path d={`M ${x} ${y} l 0 7`} stroke="#c8a66b" strokeWidth="2"/><circle cx={x} cy={y+11} r={i%4===0?5:3.5} fill={i%3===0?"#ffdf8a":i%3===1?"#f5a34b":"#e8f0b0"} /></g>)}
          </g>
        </svg>
      </div>
      <div className="christmas-home-decor" aria-hidden="true">
        <div className="christmas-inner-garland christmas-inner-garland-one"><span>✦</span><span>●</span><span>✧</span><span>●</span><span>✦</span></div>
        <div className="christmas-inner-garland christmas-inner-garland-two"><span>●</span><span>✧</span><span>●</span><span>✦</span><span>●</span></div>
        <div className="christmas-floating-present present-one"><i /><b /></div>
        <div className="christmas-floating-present present-two"><i /><b /></div>
        <div className="christmas-floating-present present-three"><i /><b /></div>
      </div>
      <div className="christmas-sky-snow">
        {Array.from({ length: 34 }, (_, i) => <i key={i} style={{ "--x": `${(i * 37) % 100}%`, "--size": `${2 + (i % 4)}px`, "--fall": `${8 + (i % 9)}s`, "--delay": `-${(i * 1.7) % 16}s`, "--sway": `${(i % 2 ? 1 : -1) * (12 + i % 20)}px` } as React.CSSProperties} />)}
      </div>
      <div className="santa-flight">
        <img
          className="santa-sleigh-art"
          src="/Santa%E2%80%99s%20Golden%20Sleigh%20Ride.png"
          alt=""
          draggable="false"
          decoding="async"
          fetchPriority="low"
        />
        <span className="sleigh-sparkles" />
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

export function ChristmasCampaignBanner() {
  const now = useNow();
  if (!now || now < CAMPAIGN_START || now >= CAMPAIGN_END) return null;
  const whatsapp = "https://wa.me/916359982596?text=" + encodeURIComponent("Hi Cloudisoft, I'd like to claim a Christmas 2026 festive offer.");
  return (
    <section className="christmas-campaign" aria-label="Cloudisoft Christmas campaign">
      <div className="christmas-campaign-garland" aria-hidden="true"><span>✦</span><span>🎄</span><span>✧</span><span>🎁</span><span>✦</span></div>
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
      <span className="christmas-campaign-gift christmas-campaign-gift-left" aria-hidden="true">🎁</span>
      <span className="christmas-campaign-gift christmas-campaign-gift-right" aria-hidden="true">🎀</span>
    </section>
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
  return <ChristmasMotion />;
}
