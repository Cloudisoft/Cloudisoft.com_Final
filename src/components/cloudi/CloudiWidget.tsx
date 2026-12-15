import { FormEvent, lazy, Suspense, useEffect, useState } from "react";
import "./cloudi.css";
import { CONTACT } from "../../lib/site";

const CloudiScene = lazy(() => import("./CloudiScene"));

type Routine = { room: string; activity: string; greeting: string };
type Slot = { start: number; end: number; room: string; activity: string };
type ChatMessage = { role: "user" | "assistant"; content: string };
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
    greeting: "Hi! I'm Cloudi. Welcome to Cloudisoft! How can I help you today?",
  };
}

export default function CloudiWidget() {
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [goodbye, setGoodbye] = useState(false);
  const [tabActive, setTabActive] = useState(true);
  const [routine, setRoutine] = useState<Routine>(() => getRoutine());
  const [showGreeting, setShowGreeting] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadMessage, setLeadMessage] = useState("");
  const [leadConsent, setLeadConsent] = useState(false);
  const [leadStatus, setLeadStatus] = useState("");
  const [leadSending, setLeadSending] = useState(false);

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

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    const history = messages;
    setMessages((current) => [...current, { role: "user", content: message }]);
    setDraft("");
    setSending(true);
    setChatError("");
    try {
      const response = await fetch("/api/cloudi/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Cloudi is temporarily unavailable.");
      setMessages((current) => [...current, { role: "assistant", content: data.reply }]);
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "Please try again.");
    } finally {
      setSending(false);
    }
  };

  const submitLead = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (leadSending) return;
    setLeadSending(true);
    setLeadStatus("");
    try {
      const response = await fetch("/api/cloudi/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: leadName, email: leadEmail, message: leadMessage, consent: leadConsent }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "We could not submit your enquiry.");
      setLeadStatus("Thanks! Your enquiry has been sent to our team.");
      setLeadName(""); setLeadEmail(""); setLeadMessage(""); setLeadConsent(false);
    } catch (error) {
      setLeadStatus(error instanceof Error ? error.message : "Please use our contact page instead.");
    } finally { setLeadSending(false); }
  };

  const closeAssistant = () => {
    setOpen(false);
    setGoodbye(true);
    window.setTimeout(() => setGoodbye(false), 2300);
  };

  if (!visible) return null;

  return (
    <aside className={`cloudi-dock ${open ? "cloudi-dock-open" : ""}`} aria-label="Cloudi AI assistant">
      <div className="cloudi-stage">
        <div className="cloudi-stage-glow" />
        <Suspense fallback={<div className="cloudi-loading"><span className="cloudi-loading-orb" /> Cloudi is getting ready…</div>}>
          <CloudiScene active={tabActive} room={routine.room} activity={routine.activity} noticed={showGreeting} talking={sending} waving={goodbye} />
        </Suspense>
        {!open && (
          <button className="cloudi-character-hitarea" onClick={() => { setOpen(true); setShowGreeting(false); }} aria-label="Open Cloudi assistant">
            <span className="cloudi-character-hint">Talk to Cloudi <span aria-hidden="true">↗</span></span>
          </button>
        )}
        {!open && showGreeting && !goodbye && (
          <div className="cloudi-greeting" role="status">
            <span className="cloudi-greeting-dot" />
            <span>Hi! I'm Cloudi. Welcome to Cloudisoft! How can I help you today?</span>
            <button onClick={() => setShowGreeting(false)} aria-label="Dismiss greeting">×</button>
          </div>
        )}
        {goodbye && <div className="cloudi-greeting">It was lovely helping you! See you again. 👋</div>}
        <div className="cloudi-room-label"><span /> {routine.room} <small>· {routine.activity}</small></div>
        {open && (
          <section className="cloudi-assistant-panel" aria-label="Cloudi conversation panel">
            <header className="cloudi-panel-header">
              <div><span className="cloudi-online-dot" /> <strong>Cloudi</strong><small>Cloudisoft AI buddy</small></div>
              <button onClick={closeAssistant} aria-label="Close Cloudi">×</button>
            </header>
            <div className="cloudi-panel-body">
              <p className="cloudi-message">{routine.greeting}</p>
              <p className="cloudi-panel-note">Ask me about Cloudisoft services, products, starting prices or your project requirements.</p>
              <div className="cloudi-chat-toolbar">
                <span className="cloudi-panel-note">Your messages stay in this browser session.</span>
                {messages.length > 0 && <button type="button" className="cloudi-clear-chat" onClick={() => { setMessages([]); setChatError(""); }} disabled={sending}>Clear chat</button>}
              </div>
              <div className="cloudi-chat-thread" aria-live="polite">
                {messages.map((message, index) => <p key={`${index}-${message.role}`} className={`cloudi-message cloudi-message-${message.role}`}>{message.content}</p>)}
                {sending && <p className="cloudi-panel-note">Cloudi is thinking…</p>}
                {chatError && <p className="cloudi-panel-note" role="alert">{chatError}</p>}
              </div>
              <form className="cloudi-chat-form" onSubmit={sendMessage}>
                <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} placeholder="Ask Cloudi something…" aria-label="Message Cloudi" disabled={sending} />
                <button type="submit" disabled={sending || !draft.trim()} aria-label="Send message">Send</button>
              </form>
              <div className="cloudi-quick-actions">
                <a href="/services">Explore services <span>↗</span></a>
                <a href="/pricing">View starting prices <span>↗</span></a>
                <a href="/contact">Talk to our team <span>↗</span></a>
                <a href={CONTACT.whatsapp.href} target="_blank" rel="noopener noreferrer">WhatsApp our team <span>↗</span></a>
              </div>
              <p className="cloudi-panel-disclaimer">AI replies are generated by Claude. Avoid sharing passwords, payment details or sensitive personal information. This chat is not a secure support portal. For a confirmed quote or human support, contact our team.</p>
              <details className="cloudi-lead-details">
                <summary>Request a callback / project quote</summary>
                <form className="cloudi-lead-form" onSubmit={submitLead}>
                  <input value={leadName} onChange={(event) => setLeadName(event.target.value)} maxLength={100} placeholder="Your name" aria-label="Your name" required disabled={leadSending} />
                  <input type="email" value={leadEmail} onChange={(event) => setLeadEmail(event.target.value)} maxLength={254} placeholder="Your email" aria-label="Your email" required disabled={leadSending} />
                  <textarea value={leadMessage} onChange={(event) => setLeadMessage(event.target.value)} maxLength={2000} placeholder="Tell us briefly what you need…" aria-label="Project details" required disabled={leadSending} />
                  <label><input type="checkbox" checked={leadConsent} onChange={(event) => setLeadConsent(event.target.checked)} required disabled={leadSending} /> I agree that Cloudisoft may use these details to respond to my enquiry.</label>
                  <button type="submit" disabled={leadSending || !leadConsent}>{leadSending ? "Sending…" : "Send enquiry"}</button>
                  {leadStatus && <p className="cloudi-panel-note" role="status">{leadStatus}</p>}
                </form>
              </details>
            </div>
          </section>
        )}
      </div>
    </aside>
  );
}
