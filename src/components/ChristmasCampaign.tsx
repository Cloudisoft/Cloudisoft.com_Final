import { useEffect, useState } from "react";

const CLAIM_START = new Date("2026-12-19T18:30:00.000Z").getTime(); // 20 Dec, 00:00 IST
const CLAIM_END = new Date("2027-01-05T18:30:00.000Z").getTime(); // 6 Jan, 00:00 IST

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

function Countdown({ target, label }: { target: number; label: string }) {
  const now = useNow();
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
  if (!now || now < new Date("2026-12-14T18:30:00.000Z").getTime() || now >= CLAIM_END) return null;

  const claimLive = now >= CLAIM_START;
  const whatsapp = "https://wa.me/916359982596?text=" + encodeURIComponent("Hi Cloudisoft, I'd like to enquire about the Christmas festive offers.");
  return (
    <section className="christmas-campaign" aria-label="Cloudisoft Christmas campaign">
      <div className="christmas-campaign-inner">
        <div className="christmas-campaign-copy">
          <span className="christmas-kicker">✦ CLOUDISOFT FESTIVE EDITION 2026–27</span>
          <p className="christmas-campaign-title">Your Holidays. Our Technology.</p>
          <p className="christmas-campaign-subtitle">You Celebrate. We Automate.</p>
        </div>
        <div className="christmas-campaign-action">
          {claimLive ? (
            <>
              <span className="christmas-live">Festive offers are now claimable</span>
              <Countdown target={CLAIM_END} label="Offer window closes in" />
            </>
          ) : (
            <>
              <span className="christmas-live">Bookings are open · Offers unlock 20 December</span>
              <Countdown target={CLAIM_START} label="Offers unlock in" />
            </>
          )}
          <a className="christmas-cta" href={whatsapp} target="_blank" rel="noopener noreferrer">
            {claimLive ? "Claim an offer" : "Enquire / book"} <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
      <div className="christmas-offer-strip" aria-label="Approved Christmas offer prices">
        <span><b>Websites</b> $69</span>
        <span><b>E-commerce</b> $350</span>
        <span><b>AI Voice Agents</b> $799</span>
        <small>Website offer includes 1-year domain + 2 business emails. Hosting separate.</small>
      </div>
    </section>
  );
}
