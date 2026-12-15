import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import "./claudi.css";

const ClaudiScene = lazy(() => import("./ClaudiScene"));

type Routine = { room: string; activity: string; greeting: string };
const WEEKDAY: Array<[number, number, string, string]> = [
  [6.5, 7.5, "Bedroom", "Waking up and enjoying the morning light"],
  [7.5, 8.5, "Fitness corner", "Doing a little morning stretch"],
  [8.5, 9.5, "Bedroom", "Getting ready for the day"],
  [9.5, 12, "Office desk", "Focused on today's work"],
  [12, 13, "Office desk", "In a client meeting"],
  [13, 14, "Dining lounge", "Taking a relaxed lunch break"],
  [14, 16.5, "Office desk", "Working on a new idea"],
  [16.5, 17.5, "Coffee corner", "Taking a coffee break"],
  [17.5, 20, "Garden lounge", "Enjoying some fresh air"],
  [20, 21.5, "Living room", "Unwinding after work"],
  [21.5, 23, "Living room", "Having a quiet evening"],
  [23.5, 24.5, "Bedroom", "Reading before sleep"],
  [0.5, 6.5, "Bedroom", "Sleeping peacefully"],
];
const WEEKEND: Array<[number, number, string, string]> = [
  [8, 9.5, "Bedroom", "Sleeping in and waking up slowly"],
  [9.5, 11, "Coffee corner", "Enjoying a slow weekend coffee"],
  [11, 13.5, "Living room", "Gaming and listening to music"],
  [13.5, 14.5, "Dining lounge", "Taking a relaxed lunch break"],
  [14.5, 17, "Living room", "Relaxing on the sofa"],
  [17, 20.5, "Garden lounge", "Enjoying the garden lights"],
  [20.5, 23, "Living room", "Settling in for movie night"],
  [23.5, 24.5, "Bedroom", "Reading before sleep"],
  [0.5, 8, "Bedroom", "Sleeping peacefully"],
];

function getRoutine(): Routine {
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const schedule = now.getDay() === 0 || now.getDay() === 6 ? WEEKEND : WEEKDAY;
  const slot = schedule.find(([start, end]) => hour >= start && hour < end) ?? schedule[schedule.length - 1];
  return { room: slot[2], activity: slot[3], greeting: "Hi! I'm Claudi. Welcome to Cloudisoft! How can I help you today?" };
}

export default function ClaudiWidget() {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [goodbye, setGoodbye] = useState(false);
  const [tabActive, setTabActive] = useState(true);
  const routine = useMemo(getRoutine, []);
  const [showGreeting, setShowGreeting] = useState(false);

  useEffect(() => {
    setMounted(true);
    const reveal = window.setTimeout(() => {
      setVisible(true);
      setShowGreeting(true);
    }, 5000);
    const onVisibility = () => setTabActive(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(reveal);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const closeAssistant = () => {
    setOpen(false);
    setGoodbye(true);
    window.setTimeout(() => setGoodbye(false), 2300);
  };

  if (!mounted || !visible) return null;

  return (
    <aside className={`claudi-dock ${open ? "claudi-dock-open" : ""}`} aria-label="Claudi AI assistant">
      <div className="claudi-stage">
        <div className="claudi-stage-glow" />
        <Suspense fallback={<div className="claudi-loading"><span className="claudi-loading-orb" /> Claudi is getting ready…</div>}>
          <ClaudiScene active={tabActive} room={routine.room} />
        </Suspense>
        {!open && (
          <button className="claudi-character-hitarea" onClick={() => { setOpen(true); setShowGreeting(false); }} aria-label="Open Claudi assistant">
            <span className="claudi-character-hint">Talk to Claudi <span aria-hidden="true">↗</span></span>
          </button>
        )}
        {!open && showGreeting && !goodbye && (
          <div className="claudi-greeting" role="status">
            <span className="claudi-greeting-dot" />
            <span>Hi! I'm Claudi — welcome to Cloudisoft!</span>
            <button onClick={() => setShowGreeting(false)} aria-label="Dismiss greeting">×</button>
          </div>
        )}
        {goodbye && <div className="claudi-greeting">It was lovely helping you! See you again. 👋</div>}
        <div className="claudi-room-label"><span /> {routine.room} <small>· {routine.activity}</small></div>
        {open && (
          <section className="claudi-assistant-panel" aria-label="Claudi conversation panel">
            <header className="claudi-panel-header">
              <div><span className="claudi-online-dot" /> <strong>Claudi</strong><small>Cloudisoft AI buddy</small></div>
              <button onClick={closeAssistant} aria-label="Close Claudi">×</button>
            </header>
            <div className="claudi-panel-body">
              <p className="claudi-message">{routine.greeting}</p>
              <p className="claudi-panel-note">I can help you explore Cloudisoft's services, products and ways to get in touch with our team.</p>
              <div className="claudi-quick-actions">
                <a href="/services">Explore services <span>↗</span></a>
                <a href="/pricing">View starting prices <span>↗</span></a>
                <a href="/contact">Talk to our team <span>↗</span></a>
                <a href="https://wa.me/918866819132?text=Hi%20Cloudisoft%2C%20I%20would%20like%20to%20speak%20with%20your%20team." target="_blank" rel="noopener noreferrer">WhatsApp our team <span>↗</span></a>
              </div>
              <p className="claudi-panel-disclaimer">Claudi's live AI conversation, controlled campaign pricing and lead handoff will be connected in the next integration stage.</p>
            </div>
          </section>
        )}
      </div>
    </aside>
  );
}
