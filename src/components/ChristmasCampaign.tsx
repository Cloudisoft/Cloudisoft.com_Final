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

export default function ChristmasCampaign() {
  const now = useNow();
  useEffect(() => {\n    const active = now >= CAMPAIGN_START && now < CAMPAIGN_END;\n    document.documentElement.classList.toggle("christmas-active", active);\n    return () => document.documentElement.classList.remove("christmas-active");\n  }, [now]);\n  if (!now || now < CAMPAIGN_START || now >= CAMPAIGN_END) return null;

  const whatsapp = "https://wa.me/916359982596?text=" + encodeURIComponent("Hi Cloudisoft, I'd like to claim a Christmas 2026 festive offer.");
  return (
    <section className="christmas-campaign" aria-label="Cloudisoft Christmas campaign">
      <div className="christmas-snow" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
      <div className="christmas-campaign-inner">
        <div className="christmas-campaign-copy">
          <span className="christmas-kicker">✦ CLOUDISOFT FESTIVE EDITION 2026–27 · OFFERS LIVE NOW</span>
          <p className="christmas-campaign-title">Your Holidays. Our Technology.</p>
          <p className="christmas-campaign-subtitle">You Celebrate. We Automate. Make more room for what matters this holiday season.</p>
        </div>
        <div className="christmas-campaign-action">
          <span className="christmas-live">Christmas offers are live · Bookings open</span>
          <Countdown now={now} target={CAMPAIGN_END} label="Offer ends 5 January ·" />
          <a className="christmas-cta" href={whatsapp} target="_blank" rel="noopener noreferrer">
            Claim your offer <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
      <div className="christmas-offer-strip" aria-label="Christmas offer prices">
        <span><b>Websites</b> $69</span>
        <span><b>E-commerce Websites</b> $350</span>
        <span><b>AI Voice Agents</b> $799</span>
        <small>Website offer: free domain for 1 year + 2 business emails for 1 year. Hosting charges separate.</small>
      </div>
    </section>
  );
}
