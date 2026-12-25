import { useEffect, useState } from "react";
import { MOODS, type Mood } from "../components/cloudi/CloudiSprite";
import type { Campaign, Offer } from "../components/cloudi/live";
import CloudiBot from "../components/cloudi/CloudiBot";

/* The team's Cloudi controls: set Cloudi's mood for every visitor, and edit
   the campaign behind the pricing banner. Served at /admin/cloudi (never
   indexed); every change needs the CLOUDI_ADMIN_TOKEN set on the server. */

type AdminState = {
  mood: { name: Mood; until: number } | null;
  campaign: Campaign | null;
  builtInCampaign: Campaign | null;
  live: { mood: { name: Mood; until: number } | null; campaign: Campaign | null };
  chat: boolean;
  persistent: boolean;
};

const TOKEN_KEY = "cloudi-admin-token";
const DURATIONS: [string, number][] = [["Until I change it", 0], ["15 minutes", 15], ["1 hour", 60], ["4 hours", 240], ["1 day", 1440], ["1 week", 10080]];
const toDate = (t?: number) => (t ? new Date(t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
const fromDate = (v: string) => (v ? new Date(v).getTime() : 0);
const blankOffer = (): Offer => ({ id: "", name: "", was: 0, now: 0, blurb: "", perks: [], msg: "" });

export default function AdminCloudi() {
  const [token, setToken] = useState("");
  const [state, setState] = useState<AdminState | null>(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [minutes, setMinutes] = useState(0);
  const [draft, setDraft] = useState<Campaign | null>(null);

  useEffect(() => {
    document.title = "Cloudi controls · Cloudisoft";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    try {
      const t = localStorage.getItem(TOKEN_KEY);
      if (t) { setToken(t); load(t); }
    } catch { /* ignore */ }
    return () => meta.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const call = async (t: string, path: string, body?: unknown) => {
    const r = await fetch(`/api/cloudi${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json", Accept: "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
    return j;
  };

  const load = async (t = token) => {
    setErr("");
    try {
      const s = (await call(t, "/admin")) as AdminState;
      setState(s);
      setDraft(s.campaign ?? s.builtInCampaign ?? { name: "", offers: [blankOffer()] });
      try { localStorage.setItem(TOKEN_KEY, t); } catch { /* ignore */ }
    } catch (e) {
      setState(null);
      setErr((e as Error).message);
    }
  };

  const flash = (m: string) => { setNote(m); window.setTimeout(() => setNote(""), 2500); window.dispatchEvent(new Event("cloudi:refresh")); };

  const setMood = async (mood: Mood | null) => {
    try {
      await call(token, "/mood", { mood, minutes });
      await load();
      flash(mood ? `Cloudi is now: ${MOODS.find((m) => m.id === mood)?.label}` : "Cloudi is back to natural");
    } catch (e) { setErr((e as Error).message); }
  };

  const saveCampaign = async (c: Campaign | null) => {
    try {
      await call(token, "/campaign", { campaign: c && { ...c, offers: c.offers.filter((o) => o.name.trim()) } });
      await load();
      flash(c ? "Campaign saved — visitors see it now" : "Using the built-in offers");
    } catch (e) { setErr((e as Error).message); }
  };

  const cur = state?.live.mood?.name ?? null;
  const upd = (i: number, patch: Partial<Offer>) => setDraft((d) => d && { ...d, offers: d.offers.map((o, j) => (j === i ? { ...o, ...patch } : o)) });

  return (
    <main className="min-h-screen bg-[#0d0b24] px-4 py-10 text-[#f4ecff]">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-3xl font-extrabold text-[#ffd76a]">Cloudi controls</h1>
        <p className="mt-1 text-sm text-[#b9b3d9]">Change Cloudi's mood for every visitor and edit the offers on the pricing banner. Cloudi on this page is a live preview.</p>

        <section className="mt-6 rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
          <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); load(); }}>
            <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Admin token" aria-label="Admin token" autoComplete="current-password" className="min-w-0 flex-1 rounded-xl bg-white/10 px-4 py-2.5 text-sm outline-none ring-1 ring-white/15 focus:ring-[#ffd76a]" />
            <button className="rounded-xl bg-[#ffd76a] px-5 py-2.5 text-sm font-bold text-[#2a0d00]">{state ? "Reload" : "Sign in"}</button>
          </form>
          {err && <p className="mt-3 text-sm text-red-300">{err === "admin is not set up: add CLOUDI_ADMIN_TOKEN" ? "The admin panel isn't set up yet: add a CLOUDI_ADMIN_TOKEN variable to the Railway service, then sign in with it." : err === "wrong token" ? "That token isn't right." : err}</p>}
          {state && (
            <p className="mt-3 text-xs text-[#b9b3d9]">
              AI answers: <b className={state.chat ? "text-green-300" : "text-amber-300"}>{state.chat ? "on" : "off (no ANTHROPIC_API_KEY)"}</b> · Saved settings: <b className={state.persistent ? "text-green-300" : "text-amber-300"}>{state.persistent ? "kept across deploys" : "reset on each deploy (set DATA_DIR to a Railway volume to keep them)"}</b>
            </p>
          )}
        </section>

        {state && (
          <>
            <section className="mt-6 rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold">Mood</h2>
                <label className="flex items-center gap-2 text-sm text-[#b9b3d9]">
                  For
                  <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="rounded-lg bg-white/10 px-2 py-1.5 text-white ring-1 ring-white/15">
                    {DURATIONS.map(([l, m]) => <option key={m} value={m} className="bg-[#1b1740]">{l}</option>)}
                  </select>
                </label>
              </div>
              <p className="mt-1 text-sm text-[#b9b3d9]">
                Now: <b className="text-white">{cur ? MOODS.find((m) => m.id === cur)?.label : "Natural (follows the routine)"}</b>
                {state.live.mood?.until ? ` · until ${new Date(state.live.mood.until).toLocaleString()}` : ""}
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <button onClick={() => setMood(null)} aria-pressed={!cur} className={`rounded-xl p-3 text-left ring-1 transition ${!cur ? "bg-[#ffd76a] text-[#2a0d00] ring-[#ffd76a]" : "bg-white/5 ring-white/10 hover:bg-white/10"}`}>
                  <b>🌤️ Natural</b><span className="block text-xs opacity-80">Micro-expressions that follow the daily routine</span>
                </button>
                {MOODS.map((m) => (
                  <button key={m.id} onClick={() => setMood(m.id)} aria-pressed={cur === m.id} className={`rounded-xl p-3 text-left ring-1 transition ${cur === m.id ? "bg-[#ffd76a] text-[#2a0d00] ring-[#ffd76a]" : "bg-white/5 ring-white/10 hover:bg-white/10"}`}>
                    <b>{m.emoji} {m.label}</b><span className="block text-xs opacity-80">{m.hint}</span>
                  </button>
                ))}
              </div>
            </section>

            {draft && (
              <section className="mt-6 rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
                <h2 className="text-lg font-bold">Campaign on the pricing banner</h2>
                <p className="mt-1 text-sm text-[#b9b3d9]">
                  {state.campaign ? "Your own campaign is live." : state.builtInCampaign ? "Using the built-in Christmas & New Year offers." : "No campaign: the banner shows the regular starting prices."} Outside its dates the banner shows the regular prices.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <label className="text-xs text-[#b9b3d9] sm:col-span-3">Name<input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="mt-1 w-full rounded-lg bg-white/10 px-3 py-2 text-sm text-white ring-1 ring-white/15" /></label>
                  <label className="text-xs text-[#b9b3d9]">Starts<input type="datetime-local" value={toDate(draft.start)} onChange={(e) => setDraft({ ...draft, start: fromDate(e.target.value) })} className="mt-1 w-full rounded-lg bg-white/10 px-3 py-2 text-sm text-white ring-1 ring-white/15" /></label>
                  <label className="text-xs text-[#b9b3d9]">Ends<input type="datetime-local" value={toDate(draft.end)} onChange={(e) => setDraft({ ...draft, end: fromDate(e.target.value) })} className="mt-1 w-full rounded-lg bg-white/10 px-3 py-2 text-sm text-white ring-1 ring-white/15" /></label>
                </div>
                <div className="mt-4 grid gap-3">
                  {draft.offers.map((o, i) => (
                    <div key={i} className="grid gap-2 rounded-xl bg-white/5 p-3 ring-1 ring-white/10 sm:grid-cols-6">
                      <label className="text-xs text-[#b9b3d9] sm:col-span-4">Offer<input value={o.name} onChange={(e) => upd(i, { name: e.target.value })} className="mt-1 w-full rounded-lg bg-white/10 px-3 py-2 text-sm text-white ring-1 ring-white/15" /></label>
                      <label className="text-xs text-[#b9b3d9]">Was $<input type="number" min={0} value={o.was} onChange={(e) => upd(i, { was: Number(e.target.value) })} className="mt-1 w-full rounded-lg bg-white/10 px-3 py-2 text-sm text-white ring-1 ring-white/15" /></label>
                      <label className="text-xs text-[#b9b3d9]">Now $<input type="number" min={0} value={o.now} onChange={(e) => upd(i, { now: Number(e.target.value) })} className="mt-1 w-full rounded-lg bg-white/10 px-3 py-2 text-sm text-white ring-1 ring-white/15" /></label>
                      <label className="text-xs text-[#b9b3d9] sm:col-span-6">Short description<input value={o.blurb} onChange={(e) => upd(i, { blurb: e.target.value })} className="mt-1 w-full rounded-lg bg-white/10 px-3 py-2 text-sm text-white ring-1 ring-white/15" /></label>
                      <label className="text-xs text-[#b9b3d9] sm:col-span-5">Perks (comma separated)<input value={o.perks.join(", ")} onChange={(e) => upd(i, { perks: e.target.value.split(",").map((p) => p.trim()).filter(Boolean) })} className="mt-1 w-full rounded-lg bg-white/10 px-3 py-2 text-sm text-white ring-1 ring-white/15" /></label>
                      <button type="button" onClick={() => setDraft({ ...draft, offers: draft.offers.filter((_, j) => j !== i) })} className="self-end rounded-lg bg-white/10 px-3 py-2 text-xs hover:bg-red-500/30">Remove</button>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {draft.offers.length < 8 && <button type="button" onClick={() => setDraft({ ...draft, offers: [...draft.offers, blankOffer()] })} className="rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/15">+ Add offer</button>}
                  <button type="button" onClick={() => saveCampaign(draft)} className="rounded-xl bg-[#ffd76a] px-5 py-2.5 text-sm font-bold text-[#2a0d00]">Save campaign</button>
                  <button type="button" onClick={() => saveCampaign(null)} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#ffe7a8] ring-1 ring-[#ffd76a66]">Use built-in offers</button>
                </div>
              </section>
            )}

            <p className="mt-6 text-xs text-[#8f88b8]">Cloudi's weekly routine follows each visitor's local time; its time slots live in <code>src/components/cloudi/schedule.ts</code>.</p>
          </>
        )}
        <p className="sr-only" role="status" aria-live="polite">{note}</p>
        {note && <div className="fixed left-1/2 top-6 -translate-x-1/2 rounded-full bg-[#ffd76a] px-5 py-2.5 text-sm font-bold text-[#2a0d00] shadow-lg">{note}</div>}
      </div>
      <CloudiBot />
    </main>
  );
}
