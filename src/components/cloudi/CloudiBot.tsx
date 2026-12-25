import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { CloudiControls, Gesture } from "./CloudiModel";
import { GREETING, QUICK, reply, type ChatMsg } from "./chat";
import { daylight, nowForCloudi, ROOM_NAMES, slotAt, type Slot } from "./schedule";
import { XMAS_END, XMAS_START } from "../../lib/xmas";
import { canUseWebGL } from "../three/WebGLGate";
import CloudiWidget from "../CloudiWidget";

const CloudiScene = lazy(() => import("./CloudiScene"));

const NOTICE_AFTER = 5000;
const FESTIVE_KEY = "cloudi-festive";
const inCampaign = () => {
  const t = Date.now();
  return t >= XMAS_START && t < XMAS_END;
};

/** Cloudi the 3D helper bot: lives in the bottom-right corner, follows a
 *  daily routine in seven rooms, greets visitors and opens into a chat. */
export default function CloudiBot() {
  const [mode, setMode] = useState<"none" | "3d" | "2d">("none");
  useEffect(() => {
    // after the page has settled, so Cloudi never competes with first paint
    // The 3D bot stays opt-in (?cloudi3d=1) until the production Cloudi model
    // is ready; everyone else sees the original 2D Cloudi art.
    const want3d = new URLSearchParams(window.location.search).get("cloudi3d") === "1";
    const go = () => setMode(want3d && canUseWebGL() ? "3d" : "2d");
    const id = window.setTimeout(go, 1200);
    return () => window.clearTimeout(id);
  }, []);
  if (mode === "2d") return <CloudiWidget />;
  if (mode === "none") return null;
  return <Bot onFail={() => setMode("2d")} />;
}

function Bot({ onFail }: { onFail: () => void }) {
  const [slot, setSlot] = useState<Slot>(() => slotAt(nowForCloudi()));
  const [day, setDay] = useState(() => daylight(nowForCloudi()));
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(true);
  const [bubble, setBubble] = useState<string | null>(null);
  const [wipe, setWipe] = useState(false);
  const [msgs, setMsgs] = useState<ChatMsg[]>([{ from: "cloudi", text: GREETING }]);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const campaign = inCampaign();
  const [festivePref, setFestivePref] = useState<"auto" | "on" | "off">("auto");
  const festive = campaign && festivePref !== "off";

  const ctl = useRef<CloudiControls>({ activity: slot.activity, gesture: null, festive, interacting: false });
  ctl.current.activity = slot.activity;
  ctl.current.festive = festive;
  ctl.current.interacting = open;

  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
  const gesture = (g: Gesture) => { ctl.current.gesture = g; };
  const greeted = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      const v = localStorage.getItem(FESTIVE_KEY);
      if (v === "on" || v === "off") setFestivePref(v);
    } catch { /* ignore */ }
  }, []);

  // ---- notice the visitor after five seconds, turn, greet
  const greet = useCallback((festiveNow: boolean) => {
    clear();
    gesture("notice");
    later(() => gesture(festiveNow ? "festive" : "greet"), 800);
    if (festiveNow) later(() => gesture("greet"), 2300);
    later(() => setBubble(GREETING), festiveNow ? 2400 : 1000);
    later(() => { if (!ctl.current.interacting) gesture(null); }, festiveNow ? 5000 : 3800);
    later(() => setBubble(null), 13000);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      if (document.visibilityState === "visible" && !greeted.current) {
        greeted.current = true;
        greet(ctl.current.festive);
      }
    }, NOTICE_AFTER);
    return () => { window.clearTimeout(id); clear(); };
  }, [greet]);

  // ---- routine: re-check the schedule every 30 s, with a soft room change
  const slotRef = useRef(slot);
  slotRef.current = slot;
  const refresh = useCallback(() => {
    const d = nowForCloudi();
    setDay(daylight(d));
    const next = slotAt(d);
    const cur = slotRef.current;
    if (next.room === cur.room && next.activity === cur.activity) return;
    if (next.room !== cur.room) {
      setWipe(true);
      window.setTimeout(() => setSlot(next), 650);
      window.setTimeout(() => setWipe(false), 900);
    } else setSlot(next);
  }, []);
  useEffect(() => {
    const id = window.setInterval(refresh, 30000);
    return () => window.clearInterval(id);
  }, [refresh]);

  // ---- pause when the tab is hidden, resume (and catch up) when back
  useEffect(() => {
    const onVis = () => {
      const vis = document.visibilityState === "visible";
      setRunning(vis);
      if (vis) refresh();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [refresh]);

  // ---- chat
  const openChat = () => {
    clear();
    setBubble(null);
    greeted.current = true;
    setOpen(true);
    gesture("greet");
    later(() => gesture("listen"), 1800);
    later(() => input.current?.focus(), 400);
  };
  const closeChat = useCallback(() => {
    clear();
    setOpen(false);
    gesture("bye");
    setBubble("Bye for now! 👋");
    later(() => gesture(null), 2600); // back to whatever Cloudi was doing
    later(() => setBubble(null), 3200);
    opener.current?.focus();
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeChat(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeChat]);

  const send = (q: string) => {
    const v = q.trim();
    if (!v || typing) return;
    setMsgs((m) => [...m, { from: "me", text: v }]);
    setText("");
    setTyping(true);
    gesture("talk");
    const r = reply(v, { doing: slotRef.current.label, room: ROOM_NAMES[slotRef.current.room] });
    window.setTimeout(() => {
      setMsgs((m) => [...m, r]);
      setTyping(false);
      window.setTimeout(() => { if (ctl.current.interacting) gesture("listen"); }, 900);
    }, 700 + Math.min(1400, r.text.length * 12));
  };
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [msgs, typing]);

  const setFestive = (on: boolean) => {
    const v = on ? "on" : "off";
    setFestivePref(v);
    try { localStorage.setItem(FESTIVE_KEY, v); } catch { /* ignore */ }
    if (on) { gesture("festive"); later(() => gesture("listen"), 1600); }
  };

  return (
    <div className={`cb ${open ? "is-open" : ""}`}>
      <div className={`cb-bubble ${bubble && !open ? "is-on" : ""}`} role="status" aria-live="polite">
        {bubble && !open ? bubble : null}
      </div>

      <div className="cb-shell">
        <div className="cb-stage">
          <Suspense fallback={<div className="cb-loading" aria-hidden="true" />}>
            <CloudiScene
              s={{ room: slot.room, activity: slot.activity, day, festive, open, running }}
              ctl={ctl}
              onFail={onFail}
            />
          </Suspense>
          <div className={`cb-wipe ${wipe ? "is-on" : ""}`} aria-hidden="true" />
          {!open && (
            <button
              type="button"
              ref={opener}
              className="cb-hit"
              aria-label={`Chat with Cloudi, the Cloudisoft helper (Cloudi is ${slot.label})`}
              onClick={openChat}
            />
          )}
          <span className="cb-tag" aria-hidden={!open}>
            <i /> {ROOM_NAMES[slot.room]} · {slot.label}
          </span>
        </div>

        {open && (
          <section className="cb-chat" aria-label="Chat with Cloudi">
            <header className="cb-head">
              <div>
                <b>Cloudi</b>
                <small>Cloudisoft helper · replies instantly</small>
              </div>
              <div className="cb-tools">
                {campaign && (
                  <button
                    type="button"
                    className={`cb-tool ${festive ? "is-on" : ""}`}
                    onClick={() => setFestive(!festive)}
                    aria-pressed={festive}
                    title={festive ? "Turn festive mode off" : "Turn festive mode on"}
                  >
                    🎄<span className="sr-only">Festive mode</span>
                  </button>
                )}
                <button type="button" className="cb-tool" onClick={closeChat} aria-label="Close chat">
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
                </button>
              </div>
            </header>
            <div className="cb-list" ref={list}>
              {msgs.map((m, i) => (
                <div key={i} className={`cb-msg cb-${m.from}`}>
                  <p>{m.text}</p>
                  {m.links && (
                    <div className="cb-links">
                      {m.links.map((l) =>
                        l.internal ? (
                          <Link key={l.label} to={l.href} onClick={closeChat}>{l.label}</Link>
                        ) : (
                          <a key={l.label} href={l.href} target={l.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{l.label}</a>
                        ),
                      )}
                    </div>
                  )}
                </div>
              ))}
              {typing && <div className="cb-msg cb-cloudi cb-typing" aria-label="Cloudi is typing"><span /><span /><span /></div>}
            </div>
            <div className="cb-quick">
              {QUICK.map((q) => <button key={q} type="button" onClick={() => send(q)}>{q}</button>)}
            </div>
            <form className="cb-form" onSubmit={(e) => { e.preventDefault(); send(text); }}>
              <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask Cloudi anything…" aria-label="Message Cloudi" maxLength={300} />
              <button type="submit" aria-label="Send" disabled={!text.trim() || typing}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z" fill="currentColor" /></svg>
              </button>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
