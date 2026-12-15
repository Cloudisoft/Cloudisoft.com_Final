import { lazy, Suspense, useEffect, useState } from "react";
import "./claudi.css";
import { CONTACT } from "../../lib/site";

const ClaudiScene = lazy(() => import("./ClaudiScene"));

type Routine = { room: string; activity: string; greeting: string };
type Slot = { start: number; end: number; room: string; activity: string };
const weekday: Slot[] = [
  { start: 390, end: 450, room: "Bedroom", activity: "Waking up in the morning light" },
  { start: 450, end: 510, room: "Fitness corner", activity: "Doing a gentle morning workout" },
  { start: 510, end: 570, room: "Bedroom", activity: "Getting ready for the office" },
  { start: 570, end: 720, room: "Office desk", activity: "Focused deep-work session" },
  { start: 720, end: 780, room: "Office desk", activity: "Taking a client meeting" },
  { start: 780, end: 840, room: "Dining lounge", activity: "Enjoying a lunch break" },
  { start: 840, end: 990, room: "Office desk", activity: "Working on the afternoon sprint" },
  { start: 990, end: 1050, room: "Coffee corner", activity: "Taking a chai and coffee break" },
  { start: 1050, end: 1200, room: "Garden lounge", activity: "Unwinding in the garden" },
  { start: 1200, end: 1290, room: "Living room", activity: "Relaxing after work" },
  { start: 1290, end: 1410, room: "Living room", activity: "Enjoying dinner and a show" },
  { start: 1410, end: 1440, room: "Bedroom", activity: "Reading before bed" },
  { start: 0, end: 30, room: "Bedroom", activity: "Finishing a little bedtime reading" },
  { start: 30, end: 390, room: "Bedroom", activity: "Sleeping peacefully" },
];
const weekend: Slot[] = [
  { start: 480, end: 570, room: "Bedroom", activity: "Sleeping in and waking slowly" },
  { start: 570, end: 660, room: "Coffee corner", activity: "Enjoying a slow weekend brunch" },
  { start: 660, end: 810, room: "Living room", activity: "Gaming and listening to music" },
  { start: 810, end: 870, room: "Dining lounge", activity: "Enjoying a relaxed lunch" },
  { start: 870, end: 1020, room: "Living room", activity: "Relaxing with a movie or a nap" },
  { start: 1020, end: 1230, room: "Garden lounge", activity: "Hanging out under the garden lights" },
  { start: 1230, end: 1380, room: "Living room", activity: "Enjoying weekend movie night" },
  { start: 1380, end: 1410, room: "Living room", activity: "Winding down for the night" },
  { start: 1410, end: 1440, room: "Bedroom", activity: "Reading or listening to lo-fi" },
  { start: 0, end: 30, room: "Bedroom", activity: "Finishing a little bedtime reading" },
  { start: 30, end: 480, room: "Bedroom", activity: "Sleeping peacefully" },
];

function getRoutine(): Routine {
  const now = new Date();
  const minute = now.getHours() * 60 + now.getMinutes();
  const schedule = now.getDay() === 0 || now.getDay() === 6 ? weekend : weekday;
  const slot = schedule.find((item) => minute >= item.start && minute < item.end) ?? schedule[0];
  return {
    room: slot.room,
    activity: slot.activity,
    greeting: "Hi! I'm Claudi. Welcome to Cloudisoft! How can I help you today?",
  };
}

export default function ClaudiWidget() {
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [goodbye, setGoodbye] = useState(false);
  const [tabActive, setTabActive] = useState(true);
  const [routine, setRoutine] = useState<Routine>(() => getRoutine());
  const [showGreeting, setShowGreeting] = useState(false);

  useEffect(() => {
    setVisible(true);
    const greetingTimer = window.setTimeout(() => setShowGreeting(true), 5000);
    const routineTimer = window.setInterval(() => setRoutine(getRoutine()), 30000);
    const onVisibility = () => setTabActive(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(greetingTimer);
      window.clearInterval(routineTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const closeAssistant = () => {
    setOpen(false);
    setGoodbye(true);
    window.setTimeout(() => setGoodbye(false), 2300);
  };

  if (!visible) return null;

  return (
    <aside className={`claudi-dock ${open ? "claudi-dock-open" : ""}`} aria-label="Claudi AI assistant">
      <div className="claudi-stage">
        <div className="claudi-stage-glow" />
        <Suspense fallback={<div className="claudi-loading"><span className="claudi-loading-orb" /> Claudi is getting ready…</div>}>
          <ClaudiScene active={tabActive} room={routine.room} noticed={showGreeting} />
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
                <a href={CONTACT.whatsapp.href} target="_blank" rel="noopener noreferrer">WhatsApp our team <span>↗</span></a>
              </div>
              <p className="claudi-panel-disclaimer">Live AI chat, campaign-controlled pricing, lead capture and team handoff are not connected yet.</p>
            </div>
          </section>
        )}
      </div>
    </aside>
  );
}
