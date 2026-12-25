import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { waLink } from "../lib/xmas";

/** Cloudi, the Cloudisoft mascot, greeting visitors from the bottom-right
 *  corner. Uses the original Cloudi art (six expressions) and opens into
 *  Cloudi's Christmas room (the Cloudi video) with quick actions. */

type Mood = "hmph" | "hehe" | "love" | "sorry" | "thanks" | "morning";
const MOODS: Mood[] = ["hmph", "hehe", "love", "sorry", "thanks", "morning"];
const art = (m: Mood) => `/cloudi/art/${m}.webp`;

function greeting(): { mood: Mood; text: string } {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { mood: "morning", text: "Good morning! I'm Cloudi 👋" };
  if (h >= 12 && h < 17) return { mood: "hehe", text: "Hehe, hi there! I'm Cloudi 👋" };
  if (h >= 17 && h < 22) return { mood: "hehe", text: "Good evening! I'm Cloudi 👋" };
  return { mood: "thanks", text: "Up late? Thanks for stopping by 💛" };
}

// After the greeting Cloudi plays through a few moods, each with a line.
const SCRIPT: { mood: Mood; text: string }[] = [
  { mood: "love", text: "Merry Christmas! I've got a gift for you 🎁" },
  { mood: "hehe", text: "Tap me to open my Christmas room ✨" },
  { mood: "thanks", text: "Up to 65% off until 5 January 💛" },
];

export default function CloudiWidget() {
  const [ready, setReady] = useState(false);
  const [mood, setMood] = useState<Mood>("hehe");
  const [line, setLine] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [muted, setMuted] = useState(true);
  const [hidden, setHidden] = useState(false);
  const timers = useRef<number[]>([]);
  const video = useRef<HTMLVideoElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const openRef = useRef(false);
  openRef.current = open;

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  // Appear after the page's intro animations have settled, then greet.
  useEffect(() => {
    try {
      if (sessionStorage.getItem("cloudi-hidden")) setHidden(true);
    } catch { /* storage blocked */ }
    const g = greeting();
    setMood(g.mood);
    const t0 = window.setTimeout(() => setReady(true), 2200);
    const t1 = window.setTimeout(() => setLine(g.text), 3400);
    let i = 0;
    const loop = window.setInterval(() => {
      if (openRef.current) return;
      const s = SCRIPT[i % SCRIPT.length];
      i += 1;
      setMood(s.mood);
      setLine(i <= SCRIPT.length ? s.text : null); // talk once, then just emote
      timers.current.push(window.setTimeout(() => setLine(null), 5200));
    }, 9000);
    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.clearInterval(loop);
      clearTimers();
    };
  }, []);

  const openRoom = useCallback(() => {
    clearTimers();
    setLine(null);
    setMood("love");
    setOpen(true);
  }, []);

  useEffect(() => {
    window.addEventListener("cloudi:open", openRoom);
    return () => window.removeEventListener("cloudi:open", openRoom);
  }, [openRoom]);

  const closeRoom = useCallback(() => {
    setOpen(false);
    setMood("sorry");
    setLine("Aww, see you soon!");
    later(() => setLine(null), 2600);
    later(() => setMood("hehe"), 2600);
    opener.current?.focus();
  }, []);

  // Room: focus the close button, Esc closes, video plays only while open.
  useEffect(() => {
    const v = video.current;
    if (open) {
      closeBtn.current?.focus();
      if (v) {
        v.muted = muted;
        v.play().catch(() => {});
      }
      const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeRoom(); };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
    v?.pause();
  }, [open, closeRoom]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (video.current) video.current.muted = muted;
  }, [muted]);

  if (hidden) return null;

  return (
    <div className={`cloudi ${ready ? "is-ready" : ""} ${open ? "is-open" : ""}`}>
      {/* Cloudi's room */}
      <div
        className="cloudi-room"
        role="dialog"
        aria-modal="false"
        aria-label="Cloudi's Christmas room"
        aria-hidden={!open}
        {...(!open ? ({ inert: "" } as Record<string, string>) : {})}
      >
        <video
          ref={video}
          className="cloudi-room-video"
          src={open ? "/cloudi/cloudi-room.mp4" : undefined}
          poster="/cloudi/cloudi-room.jpg"
          loop
          muted
          playsInline
          preload="none"
          aria-hidden="true"
        />
        <div className="cloudi-room-shade" aria-hidden="true" />
        <div className="cloudi-room-top">
          <span className="cloudi-room-name"><i aria-hidden="true" /> Cloudi · online</span>
          <span className="cloudi-room-tools">
            <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Turn sound on" : "Turn sound off"}>
              {muted ? (
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4zM17 9l4 6M21 9l-4 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              )}
            </button>
            <button type="button" ref={closeBtn} onClick={closeRoom} aria-label="Close Cloudi's room">
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
            </button>
          </span>
        </div>
        <div className="cloudi-room-card">
          <p className="cloudi-room-hi">Merry Christmas! 🎄</p>
          <p className="cloudi-room-text">I'm Cloudi, your Cloudisoft buddy. I've wrapped up our best festive offers for you. What shall we do?</p>
          <div className="cloudi-room-actions">
            <Link to="/#christmas-offers" className="cloudi-act cloudi-act-gold" onClick={closeRoom}>🎁 Open my gift</Link>
            <a className="cloudi-act" href={waLink("Hi Cloudisoft! Cloudi sent me 🙂 I'd like to know more.")} target="_blank" rel="noopener noreferrer">💬 Chat on WhatsApp</a>
            <Link to="/#demo" className="cloudi-act" onClick={closeRoom}>🎙️ Hear the AI voice demo</Link>
          </div>
        </div>
      </div>

      {/* Speech bubble */}
      <div className={`cloudi-bubble ${line && !open ? "is-on" : ""}`} aria-live="polite">
        {line && !open ? <span>{line}</span> : null}
        {line && !open ? (
          <button
            type="button"
            className="cloudi-bubble-x"
            aria-label="Hide Cloudi"
            onClick={() => {
              setHidden(true);
              try { sessionStorage.setItem("cloudi-hidden", "1"); } catch { /* ignore */ }
            }}
          >
            ×
          </button>
        ) : null}
      </div>

      {/* Cloudi */}
      <button
        type="button"
        ref={opener}
        className="cloudi-me"
        aria-label="Say hi to Cloudi, the Cloudisoft mascot"
        aria-expanded={open}
        onClick={() => (open ? closeRoom() : openRoom())}
        onMouseEnter={() => { if (!open) { setMood("hehe"); } }}
        onFocus={() => { if (!open) { setMood("hehe"); } }}
      >
        <span className="cloudi-glow" aria-hidden="true" />
        <span className="cloudi-float" aria-hidden="true">
          {MOODS.map((m) => (
            <img
              key={m}
              src={art(m)}
              alt=""
              width={352}
              height={300}
              decoding="async"
              draggable={false}
              className={m === mood ? "is-on" : ""}
            />
          ))}
        </span>
      </button>
    </div>
  );
}
