import { useEffect, useState } from "react";

// Festive campaign window (IST).
export const XMAS_START = new Date("2026-12-15T04:30:00.000Z").getTime(); // 15 Dec, 10:00 IST
export const XMAS_END = new Date("2027-01-05T18:30:00.000Z").getTime(); // 6 Jan, 00:00 IST

const WA = "https://wa.me/916359982596?text=";
export const waLink = (msg: string) => WA + encodeURIComponent(msg);

export type XmasOffer = {
  id: string;
  name: string;
  was: number;
  now: number;
  blurb: string;
  perks: string[];
  hue: string; // accent colour for the card
  msg: string;
};

export const XMAS_OFFERS: XmasOffer[] = [
  {
    id: "voice",
    name: "AI Voice Agents",
    was: 1000,
    now: 799,
    blurb: "An AI receptionist that answers, books and follows up — on Christmas Day too.",
    perks: ["Inbound & outbound calling", "Bookings & reminders", "Customer support, 24/7"],
    hue: "#c084fc",
    msg: "Hi Cloudisoft, I'd like to claim the AI Voice Agent Christmas offer.",
  },
  {
    id: "web",
    name: "Business Websites",
    was: 200,
    now: 69,
    blurb: "A fast, modern site that's ready before the new year starts.",
    perks: ["Free domain for 1 year", "2 business emails free for 1 year", "Hosting charged separately"],
    hue: "#ffd93d",
    msg: "Hi Cloudisoft, I'd like to claim the Business Website Christmas offer.",
  },
  {
    id: "commerce",
    name: "E-commerce Websites",
    was: 500,
    now: 350,
    blurb: "Turn visitors into customers with a store built for your business.",
    perks: ["Product catalogue & checkout", "Payments & order flow", "Mobile-first storefront"],
    hue: "#5eead4",
    msg: "Hi Cloudisoft, I'd like to claim the E-commerce Website Christmas offer.",
  },
];

export const pctOff = (o: XmasOffer) => Math.floor((1 - o.now / o.was) * 100);

/** Ticks every second after mount; 0 during SSR so markup is stable. */
export function useNow(interval = 1000) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, interval);
    return () => window.clearInterval(id);
  }, [interval]);
  return now;
}
