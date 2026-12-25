import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import type { CloudiControls, Gesture, Mood } from "./CloudiSprite";
import { explainLines, GOODBYE, GREETING, QUICK, reply, type ChatAction, type ChatMsg } from "./chat";
import { daylight, nowForCloudi, ROOM_NAMES, slotAt, type Slot } from "./schedule";
import { askCloudi, builtInCampaign, fetchLive, sendToTeam, type Campaign, type Offer } from "./live";
import { XMAS_END, XMAS_START, waLink } from "../../lib/xmas";
import { CONTACT, PRICING } from "../../lib/site";
import { canUseWebGL } from "../three/WebGLGate";
import CloudiWidget from "../CloudiWidget";

const CloudiScene = lazy(() => import("./CloudiScene"));

const NOTICE_AFTER = 5000;
const FESTIVE_KEY = "cloudi-festive";
const inFestive = () => {
  const t = Date.now();
  return t >= XMAS_START && t < XMAS_END;
};
const QA_MOOD = typeof location === "undefined" ? null : (new URLSearchParams(location.search).get("cloudiMood") as Mood | null);

/** Cloudi the 3D helper bot: lives in the bottom-right corner, follows a
 *  weekly routine in seven rooms, notices and greets visitors, explains what
 *  the site offers, and opens into a chat that can capture leads and hand
 *  visitors over to the team. */
export default function CloudiBot() {
  const [mode, setMode] = useState<"none" | "3d" | "2d">("none");
  useEffect(() => {
    // Fetch Cloudi's code and faces at once, in parallel with the rest of the
    // page, then mount as soon as the browser is idle (at most ~0.5 s after
    // load), so Cloudi appears together with the page, not seconds later.
    const gl = canUseWebGL();
    if (gl) import("./CloudiScene").then((m) => m.warmCloudi()).catch(() => {});
    let idle = 0, t = 0;
    const go = () => setMode(gl ? "3d" : "2d");
    const ric = (window as any).requestIdleCallback as undefined | ((cb: () => void, o?: { timeout: number }) => number);
    const schedule = () => { if (ric) idle = ric(go, { timeout: 500 }); else t = window.setTimeout(go, 120); };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      if (idle) (window as any).cancelIdleCallback?.(idle);
      window.clearTimeout(t);
    };
  }, []);
  if (mode === "2d") return <CloudiWidget />;
  if (mode === "none") return null;
  return <Bot onFail={() => setMode("2d")} />;
}

type Sheet = null | { kind: "pricing" } | { kind: "lead"; offer?: string } | { kind: "handoff" };

function Bot({ onFail }: { onFail: () => void }) {
  const loc = useLocation();
  const [slot, setSlot] = useState<Slot>(() => slotAt(nowForCloudi()));
  const [day, setDay] = useState(() => daylight(nowForCloudi()));
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(true);
  const [bubble, setBubble] = useState<string | null>(null);
  const [wipe, setWipe] = useState(false);
  const [msgs, setMsgs] = useState<ChatMsg[]>([{ from: "cloudi", text: GREETING }]);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [sheet, setSheet] = useState<Sheet>(null);
  const [campaign, setCampaign] = useState<Campaign | null>(() => builtInCampaign());
  const [mood, setMood] = useState<Mood | null>(QA_MOOD);
  const festiveWindow = inFestive();
  const [festivePref, setFestivePref] = useState<"auto" | "on" | "off">("auto");
  const festive = festiveWindow && festivePref !== "off";

  const ctl = useRef<CloudiControls>({ activity: slot.activity, gesture: null, festive, interacting: false, look: [0, 0], lookAt: 0, drowsy: false, mood, risen: false });
  ctl.current.activity = slot.activity;
  ctl.current.festive = festive;
  ctl.current.interacting = open;
  ctl.current.mood = mood;

  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
  const gesture = (g: Gesture) => { ctl.current.gesture = g; };
  const greeted = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const campaignRef = useRef(campaign);
  campaignRef.current = campaign;
  const pathRef = useRef(loc.pathname);
  pathRef.current = loc.pathname;

  useEffect(() => {
    try {
      const v = localStorage.getItem(FESTIVE_KEY);
      if (v === "on" || v === "off") setFestivePref(v);
    } catch { /* ignore */ }
  }, []);

  // ---- the team's live controls: mood and campaign (refreshed every minute)
  useEffect(() => {
    let stop = false;
    const pull = async () => {
      const s = await fetchLive();
      if (stop || !s) return;
      if (!QA_MOOD) setMood(s.mood?.name ?? null);
      setCampaign(s.campaign);
    };
    pull();
    const id = window.setInterval(() => { if (document.visibilityState === "visible") pull(); }, 60000);
    window.addEventListener("cloudi:refresh", pull);
    return () => { stop = true; window.clearInterval(id); window.removeEventListener("cloudi:refresh", pull); };
  }, []);

  // ---- Stage 1-3: living mode, then after five seconds Cloudi notices the
  // visitor, pauses, turns, rises to face them and greets; then explains
  // what the site offers for this page, and sits back to its routine.
  const sitBack = useCallback(() => {
    ctl.current.risen = false;
    if (!ctl.current.interacting) gesture(null);
    setBubble(null);
  }, []);
  const greet = useCallback((festiveNow: boolean) => {
    clear();
    gesture("notice");
    ctl.current.risen = true;
    later(() => gesture(festiveNow ? "festive" : "greet"), 900);
    if (festiveNow) later(() => gesture("greet"), 2400);
    const g0 = festiveNow ? 2500 : 1200;
    later(() => setBubble(GREETING), g0);
    const lines = explainLines(pathRef.current, campaignRef.current);
    let at = g0 + 5200;
    lines.forEach((l) => {
      later(() => { gesture("explain"); setBubble(l); }, at);
      at += Math.max(4200, l.length * 62);
    });
    later(sitBack, at);
  }, [sitBack]);

  // later pages of the same visit: no second greeting, just a word about the page
  const pageTalk = useCallback(() => {
    clear();
    ctl.current.risen = true;
    gesture("notice");
    later(() => { gesture("explain"); setBubble(explainLines(pathRef.current, null)[0]); }, 900);
    later(sitBack, 6500);
  }, [sitBack]);

  useEffect(() => {
    const ss = (k: string, v?: string) => { try { if (v) sessionStorage.setItem(k, v); return sessionStorage.getItem(k); } catch { return null; } };
    const id = window.setTimeout(() => {
      if (document.visibilityState !== "visible" || greeted.current) return;
      greeted.current = true;
      const seenPages = (ss("cloudi-pages") || "").split("|");
      if (!ss("cloudi-greeted")) greet(ctl.current.festive);
      else if (!seenPages.includes(pathRef.current)) pageTalk();
      ss("cloudi-greeted", "1");
      ss("cloudi-pages", [...seenPages, pathRef.current].filter(Boolean).join("|"));
    }, NOTICE_AFTER);
    return () => { window.clearTimeout(id); clear(); };
  }, [greet, pageTalk]);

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

  // ---- life: Cloudi watches the pointer, giggles when you hover, gets
  // sleepy if nobody moves for a while
  const shellRef = useRef<HTMLDivElement>(null);
  const lastHover = useRef(0);
  useEffect(() => {
    let idle = 0;
    const wake = () => {
      window.clearTimeout(idle);
      ctl.current.drowsy = false;
      idle = window.setTimeout(() => { ctl.current.drowsy = true; }, 25000);
    };
    const onMove = (e: PointerEvent) => {
      const r = shellRef.current?.getBoundingClientRect();
      if (!r) return;
      const cx = r.left + r.width / 2, cy = r.top + r.height * 0.45;
      const dx = e.clientX - cx, dy = e.clientY - cy;
      const len = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, len / 260);
      ctl.current.look = [(dx / len) * k, (dy / len) * k];
      ctl.current.lookAt = performance.now();
      wake();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("keydown", wake);
    window.addEventListener("scroll", wake, { passive: true });
    wake();
    return () => {
      window.clearTimeout(idle);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("keydown", wake);
      window.removeEventListener("scroll", wake);
    };
  }, []);
  const onHover = () => {
    const now = performance.now();
    if (open || ctl.current.gesture || ctl.current.risen || now - lastHover.current < 6000 || !greeted.current) return;
    lastHover.current = now;
    gesture("giggle");
    setBubble("Hehe! 😊");
    later(() => { if (ctl.current.gesture === "giggle") gesture(null); }, 1500);
    later(() => setBubble((b) => (b === "Hehe! 😊" ? null : b)), 2200);
  };

  // ---- pause when the tab is hidden, resume (and catch up) when back
  const hiddenAt = useRef(0);
  useEffect(() => {
    const onVis = () => {
      const vis = document.visibilityState === "visible";
      setRunning(vis);
      if (!vis) { hiddenAt.current = Date.now(); return; }
      refresh();
      // welcome the visitor back after a real break
      if (greeted.current && !ctl.current.interacting && Date.now() - hiddenAt.current > 8000) {
        window.setTimeout(() => {
          clear();
          ctl.current.risen = true;
          gesture("welcome");
          setBubble("Welcome back! 👋");
          later(() => { if (ctl.current.gesture === "welcome") gesture(null); }, 2600);
          later(sitBack, 4200);
        }, 500);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [refresh, sitBack]);

  // ---- Stage 4: the room expands into the assistant window on click
  const openChat = () => {
    clear();
    setBubble(null);
    greeted.current = true;
    ctl.current.risen = true;
    setOpen(true);
    gesture("greet");
    later(() => gesture("listen"), 1800);
    later(() => input.current?.focus(), 400);
  };
  // other parts of the site (the gift reveal) can open the chat
  const openRef = useRef(openChat);
  openRef.current = openChat;
  useEffect(() => {
    const on = () => { if (!ctl.current.interacting) openRef.current(); };
    window.addEventListener("cloudi:open", on);
    return () => window.removeEventListener("cloudi:open", on);
  }, []);

  // ---- Stage 6: goodbye wave, then back to the routine
  const closeChat = useCallback(() => {
    clear();
    setOpen(false);
    setSheet(null);
    ctl.current.risen = true;
    gesture("bye");
    setBubble(GOODBYE);
    later(() => gesture(null), 3000);
    later(sitBack, 3600);
    opener.current?.focus();
  }, [sitBack]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (sheet) setSheet(null);
      else closeChat();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeChat, sheet]);

  // ---- Stage 5: answers, pricing banner, lead capture and hand-off
  const msgsRef = useRef(msgs);
  msgsRef.current = msgs;
  const summary = () =>
    msgsRef.current
      .slice(1)
      .map((m) => `${m.from === "me" ? "Visitor" : "Cloudi"}: ${m.text}`)
      .join("\n")
      .slice(-1800) || "(no messages yet)";
  const runActions = (acts: ChatAction[] | undefined) => {
    if (!acts?.length) return;
    const a = acts[0];
    window.setTimeout(() => setSheet(a === "pricing" ? { kind: "pricing" } : a === "lead" ? { kind: "lead" } : { kind: "handoff" }), 500);
  };
  const say = (m: ChatMsg) => {
    setMsgs((x) => [...x, m]);
    setTyping(false);
    runActions(m.actions);
    window.setTimeout(() => { if (ctl.current.interacting) gesture("listen"); }, 1200);
  };
  const send = async (q: string) => {
    const v = q.trim();
    if (!v || typing) return;
    const history = [...msgsRef.current, { from: "me" as const, text: v }];
    setMsgs(history);
    setText("");
    setTyping(true);
    gesture("talk");
    const started = Date.now();
    const ai = await askCloudi(
      history.slice(1).map((m) => ({ role: m.from === "me" ? "user" : "assistant", content: m.text })),
      { page: pathRef.current, title: document.title, doing: slotRef.current.label },
    );
    const r: ChatMsg = ai ? { from: "cloudi", text: ai.text, actions: ai.actions } : reply(v, { doing: slotRef.current.label, room: ROOM_NAMES[slotRef.current.room] });
    const wait = Math.max(0, 700 + Math.min(1200, r.text.length * 10) - (Date.now() - started));
    window.setTimeout(() => say(r), wait);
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

  const leadDone = (ok: boolean, name: string) => {
    setSheet(null);
    if (ok) {
      gesture("festive");
      later(() => gesture("listen"), 1600);
      say({ from: "cloudi", text: `Thank you${name ? `, ${name.split(" ")[0]}` : ""}! 💛 I've passed your details to our team. They'll be in touch very soon.` });
    } else {
      say({ from: "cloudi", text: "Oops, that didn't go through. Could you message us on WhatsApp instead?", links: [{ label: "WhatsApp us", href: waLink(`Hi Cloudisoft! Cloudi sent me.\n\n${summary()}`) }] });
    }
  };

  return (
    <div className={`cb ${open ? "is-open" : ""}`}>
      <button
        type="button"
        className={`cb-bubble ${bubble && !open ? "is-on" : ""}`}
        onClick={openChat}
        tabIndex={bubble && !open ? 0 : -1}
        aria-hidden={!(bubble && !open)}
      >
        <span role="status" aria-live="polite">{bubble && !open ? bubble : null}</span>
      </button>

      <div className="cb-shell" ref={shellRef} onPointerEnter={onHover}>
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
                <button type="button" className="cb-tool" onClick={() => setSheet({ kind: "pricing" })} title="Pricing & offers" aria-label="Show pricing and offers">
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M3 12V4h8l10 10-8 8z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><circle cx="7.5" cy="8.5" r="1.5" fill="currentColor" /></svg>
                </button>
                {festiveWindow && (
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
              <input ref={input} value={text} onChange={(e) => { setText(e.target.value); ctl.current.look = [-0.15, 0.9]; ctl.current.lookAt = performance.now(); }} placeholder="Ask Cloudi anything…" aria-label="Message Cloudi" maxLength={500} />
              <button type="submit" aria-label="Send" disabled={!text.trim() || typing}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z" fill="currentColor" /></svg>
              </button>
            </form>

            {sheet && (
              <div className="cb-sheet" role="dialog" aria-label={sheet.kind === "pricing" ? "Pricing and offers" : sheet.kind === "lead" ? "Your details" : "Talk to our team"}>
                <button type="button" className="cb-sheet-x" onClick={() => setSheet(null)} aria-label="Close">
                  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
                </button>
                {sheet.kind === "pricing" && <PricingSheet campaign={campaign} onPick={(offer) => setSheet({ kind: "lead", offer })} />}
                {sheet.kind === "lead" && <LeadSheet offer={sheet.offer} campaign={campaign} summary={summary} page={loc.pathname} onDone={leadDone} />}
                {sheet.kind === "handoff" && <HandoffSheet summary={summary} page={loc.pathname} onLead={() => setSheet({ kind: "lead" })} />}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function PricingSheet({ campaign, onPick }: { campaign: Campaign | null; onPick: (offer: string) => void }) {
  const offers: Offer[] = campaign?.offers ?? [];
  return (
    <>
      <h3 className="cb-sheet-h">{campaign ? `🎁 ${campaign.name} offers` : "Our pricing"}</h3>
      {campaign?.end ? <p className="cb-sheet-sub">Until {new Date(campaign.end - 1).toLocaleDateString(undefined, { day: "numeric", month: "long" })}</p> : <p className="cb-sheet-sub">Starting prices in USD · fixed quote before we start</p>}
      <div className="cb-cards">
        {offers.length
          ? offers.map((o) => (
              <div key={o.id} className="cb-card">
                <div className="cb-card-top">
                  <b>{o.name}</b>
                  {o.was > o.now && <span className="cb-off">−{Math.floor((1 - o.now / o.was) * 100)}%</span>}
                </div>
                <div className="cb-price">${o.now.toLocaleString("en-US")}{o.was > o.now && <s>${o.was.toLocaleString("en-US")}</s>}</div>
                {o.blurb && <p>{o.blurb}</p>}
                <button type="button" onClick={() => onPick(o.name)}>Get this offer</button>
              </div>
            ))
          : PRICING.map((p) => (
              <div key={p.id} className="cb-card">
                <div className="cb-card-top"><b>{p.name}</b></div>
                <div className="cb-price"><small>from</small> ${p.from.toLocaleString("en-US")}</div>
                <p>{p.blurb}</p>
                <button type="button" onClick={() => onPick(p.name)}>Get a quote</button>
              </div>
            ))}
      </div>
      <Link className="cb-sheet-link" to="/pricing">See full pricing →</Link>
    </>
  );
}

function LeadSheet({ offer, campaign, summary, page, onDone }: { offer?: string; campaign: Campaign | null; summary: () => string; page: string; onDone: (ok: boolean, name: string) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="cb-lead"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        if (String(f.get("_gotcha") || "")) return onDone(true, "");
        setBusy(true);
        const name = String(f.get("name") || "").trim();
        const ok = await sendToTeam("lead", {
          name,
          email: String(f.get("email") || "").trim(),
          phone: String(f.get("phone") || "").trim(),
          requirements: String(f.get("requirements") || "").trim(),
          offer: String(f.get("offer") || "") || undefined,
          consent: f.get("consent") === "on",
          summary: summary(),
          page,
        });
        setBusy(false);
        onDone(ok, name);
      }}
    >
      <h3 className="cb-sheet-h">{offer ? `Claim: ${offer}` : "Tell us about your project"}</h3>
      <p className="cb-sheet-sub">Our team replies within a few hours, usually much sooner.</p>
      <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" className="cb-hp" aria-hidden="true" />
      <input type="hidden" name="offer" value={offer || ""} />
      <label>Name<input name="name" required maxLength={100} autoComplete="name" /></label>
      <label>Email<input name="email" type="email" required maxLength={160} autoComplete="email" /></label>
      <label>Phone / WhatsApp<input name="phone" type="tel" maxLength={32} autoComplete="tel" pattern="[0-9+()\-\s.]{6,32}" /></label>
      <label>What do you need?<textarea name="requirements" rows={3} maxLength={1200} defaultValue={offer ? `I'm interested in ${offer}${campaign ? ` (${campaign.name} offer)` : ""}.` : ""} /></label>
      <label className="cb-check"><input type="checkbox" name="consent" /> Yes, Cloudisoft may email or WhatsApp me about my request and special offers. I can opt out any time.</label>
      <p className="cb-fine">We use your details only to reply to you. See our <Link to="/privacy">privacy policy</Link>.</p>
      <button type="submit" className="cb-cta" disabled={busy}>{busy ? "Sending…" : "Send to the team"}</button>
    </form>
  );
}

function HandoffSheet({ summary, page, onLead }: { summary: () => string; page: string; onLead: () => void }) {
  const s = summary();
  const wa = waLink(`Hi Cloudisoft! I was chatting with Cloudi on ${page} and need a hand.\n\n${s}`.slice(0, 1500));
  const mail = `mailto:${CONTACT.email}?subject=${encodeURIComponent("Help from the Cloudi chat")}&body=${encodeURIComponent(`Hi Cloudisoft team,\n\nI was chatting with Cloudi on ${page}:\n\n${s}\n\n`)}`;
  return (
    <div className="cb-handoff">
      <h3 className="cb-sheet-h">Let me connect you with our team</h3>
      <p className="cb-sheet-sub">I'll pass along our chat so you don't have to repeat yourself.</p>
      <a className="cb-cta cb-wa" href={wa} target="_blank" rel="noopener noreferrer">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.7 1.2 1.6 1.9 1.1 1 2 1.3 2.3 1.4.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l1.8.9c.3.1.4.2.5.3.1.2.1.7-.1 1.2z" /></svg>
        WhatsApp the team
      </a>
      <a className="cb-cta cb-mail" href={mail}>Email {CONTACT.email}</a>
      <button type="button" className="cb-cta cb-ghost" onClick={onLead}>Leave your details, we'll get back to you</button>
    </div>
  );
}
