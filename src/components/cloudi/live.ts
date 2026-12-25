/* Cloudi's live link to the server: the mood the team set in /admin/cloudi,
   the campaign that drives the pricing banner, Claude-powered answers and
   lead capture. Everything falls back to built-in content when offline. */
import type { Mood } from "./CloudiSprite";
import { XMAS_END, XMAS_OFFERS, XMAS_START } from "../../lib/xmas";

export type Offer = { id: string; name: string; was: number; now: number; blurb: string; perks: string[]; msg: string };
export type Campaign = { name: string; start?: number; end?: number; offers: Offer[] };
export type LiveState = { mood: { name: Mood; until: number } | null; campaign: Campaign | null };

/** The built-in festive campaign, used until the server answers. */
export function builtInCampaign(now = Date.now()): Campaign | null {
  if (now < XMAS_START || now >= XMAS_END) return null;
  return { name: "Christmas & New Year", start: XMAS_START, end: XMAS_END, offers: XMAS_OFFERS.map(({ id, name, was, now: n, blurb, perks, msg }) => ({ id, name, was, now: n, blurb, perks, msg })) };
}

export async function fetchLive(): Promise<LiveState | null> {
  try {
    const r = await fetch("/api/cloudi", { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!r.ok) return null;
    return (await r.json()) as LiveState;
  } catch {
    return null;
  }
}

export type AskResult = { text: string; actions: ("pricing" | "handoff" | "lead")[] };
export async function askCloudi(history: { role: "user" | "assistant"; content: string }[], ctx: { page: string; title: string; doing: string }): Promise<AskResult | null> {
  try {
    const ctrl = new AbortController();
    const id = window.setTimeout(() => ctrl.abort(), 20000);
    const r = await fetch("/api/cloudi/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ messages: history, ...ctx }),
      signal: ctrl.signal,
    });
    window.clearTimeout(id);
    if (!r.ok) return null;
    const j = (await r.json()) as AskResult;
    return typeof j.text === "string" ? j : null;
  } catch {
    return null;
  }
}

const FORM_ENDPOINT = "https://formspree.io/f/meejvlpq";
export type Lead = { name: string; email: string; phone: string; requirements: string; offer?: string; consent: boolean };

/** Sends a lead or a support hand-off to the team's inbox (the site's contact form backend). */
export async function sendToTeam(kind: "lead" | "handoff", data: Partial<Lead> & { summary: string; page: string }): Promise<boolean> {
  const body = new FormData();
  body.set("_subject", kind === "lead" ? `Cloudi lead${data.offer ? ` · ${data.offer}` : ""}` : "Cloudi: visitor needs the team");
  body.set("source", "Cloudi chat");
  body.set("page", data.page);
  if (data.name) body.set("name", data.name);
  if (data.email) body.set("email", data.email);
  if (data.phone) body.set("phone", data.phone);
  if (data.offer) body.set("interest", data.offer);
  if (data.requirements) body.set("message", data.requirements);
  body.set("chat_summary", data.summary);
  body.set("marketing_consent", data.consent ? "yes: agreed to hear about special offers" : "no");
  try {
    const r = await fetch(FORM_ENDPOINT, { method: "POST", body, headers: { Accept: "application/json" }, credentials: "omit" });
    return r.ok;
  } catch {
    return false;
  }
}
