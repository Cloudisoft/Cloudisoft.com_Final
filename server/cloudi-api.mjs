// Cloudi's small API, served by server.mjs:
//   GET  /api/cloudi            public: Cloudi's mood set by the team and the live campaign
//   POST /api/cloudi/chat       public: Cloudi's answer to a visitor (Claude), rate limited
//   GET  /api/cloudi/admin      admin: check the token, read the full state
//   POST /api/cloudi/mood       admin: { mood: string | null, minutes?: number }
//   POST /api/cloudi/campaign   admin: { campaign: {...} | null }  (null = the built-in offers)
// Admin calls need `Authorization: Bearer <CLOUDI_ADMIN_TOKEN>`; without that variable
// the admin endpoints stay closed. State is saved in $DATA_DIR/cloudi.json when DATA_DIR
// points at a persistent volume, otherwise in ./.data (reset on each deploy).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";

const MOODS = ["happy", "stressed", "sad", "angry", "quiet", "engaged", "mischievous"];

export function createCloudiApi({ root, dist }) {
  const dataDir = process.env.DATA_DIR || path.join(root, ".data");
  const file = path.join(dataDir, "cloudi.json");
  let state = { mood: null, campaign: null };
  try {
    state = { ...state, ...JSON.parse(fs.readFileSync(file, "utf8")) };
  } catch {}
  const save = () => {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(state, null, 2));
    } catch (e) {
      console.error("cloudi: could not save state", e.message);
    }
  };

  let facts = null;
  const getFacts = () => {
    if (!facts) {
      try {
        facts = JSON.parse(fs.readFileSync(path.join(dist, "cloudi-facts.json"), "utf8"));
      } catch {
        facts = {};
      }
    }
    return facts;
  };

  const liveMood = () => (state.mood && (!state.mood.until || state.mood.until > Date.now()) ? state.mood : null);

  /** The campaign the pricing banner shows: the team's own, else the built-in festive offers while they run. */
  const liveCampaign = () => {
    const c = state.campaign || getFacts().campaign;
    if (!c) return null;
    const now = Date.now();
    if ((c.start && now < c.start) || (c.end && now >= c.end)) return null;
    return c;
  };

  // ---- helpers
  const json = (res, status, body) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    res.end(JSON.stringify(body));
  };
  const readBody = (req, limit = 24_000) =>
    new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on("data", (c) => {
        size += c.length;
        if (size > limit) {
          reject(new Error("too large"));
          req.destroy();
        } else chunks.push(c);
      });
      req.on("end", () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
        } catch {
          reject(new Error("bad json"));
        }
      });
      req.on("error", reject);
    });
  const isAdmin = (req) => {
    const token = process.env.CLOUDI_ADMIN_TOKEN;
    if (!token) return false;
    const got = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const a = crypto.createHash("sha256").update(got).digest();
    const b = crypto.createHash("sha256").update(token).digest();
    return crypto.timingSafeEqual(a, b);
  };

  // ---- simple per-IP rate limit for the chat (keeps the API bill safe)
  const hits = new Map();
  const allowed = (ip) => {
    const now = Date.now();
    const list = (hits.get(ip) || []).filter((t) => now - t < 10 * 60_000);
    if (list.length >= 30) return false;
    list.push(now);
    hits.set(ip, list);
    if (hits.size > 5000) hits.clear();
    return true;
  };

  let client = null;
  const claude = () => {
    if (!process.env.ANTHROPIC_API_KEY) return null;
    if (!client) client = new Anthropic({ timeout: 25_000, maxRetries: 1 });
    return client;
  };

  const systemPrompt = () => {
    const f = getFacts();
    const camp = liveCampaign();
    return [
      "You are Cloudi, the fluffy cloud mascot and website assistant of Cloudisoft (cloudisoft.com).",
      "Cloudisoft builds websites, online stores, business automations, CRM setups, AI voice agents and secure cloud infrastructure, for businesses in India, the UK and the USA.",
      "Talk like a warm, cheerful, helpful person: short replies (2-4 sentences, or a short list), plain words, at most one emoji. Answer in the visitor's language.",
      "Explain the products and services, help the visitor choose, and help with support questions and troubleshooting about Cloudisoft's services or their project.",
      "Only state prices, offers and facts given below. Prices are starting prices in USD; every project gets a fixed written quote.",
      "Never invent discounts, deadlines, guarantees or contact details. Don't discuss topics unrelated to Cloudisoft beyond a friendly line.",
      "When the visitor asks about prices, costs or offers, end your reply with the tag [[pricing]] so the site shows the pricing banner.",
      "When you can't fully resolve something, the visitor wants a person, a custom quote, or reports a problem with an existing project, say you'll connect them with the team and end with [[handoff]].",
      "When the visitor wants to be contacted, get a quote or claim an offer, end with [[lead]] so the site shows the contact form.",
      "Use at most one tag. Never mention the tags.",
      "",
      `Facts (JSON): ${JSON.stringify({ contact: f.contact, services: f.services, pricing: f.pricing, pricingFaqs: f.pricingFaqs, faqs: f.faqs })}`,
      camp ? `Live campaign (JSON): ${JSON.stringify(camp)}` : "There is no special offer running right now.",
    ].join("\n");
  };

  async function chat(body) {
    const c = claude();
    if (!c) return { status: 503, body: { error: "chat unavailable" } };
    const msgs = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
    const messages = msgs
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .map((m) => ({ role: m.role, content: m.content.slice(0, 800) }));
    while (messages.length && messages[0].role !== "user") messages.shift();
    if (!messages.length || messages[messages.length - 1].role !== "user") return { status: 400, body: { error: "no question" } };
    const page = typeof body.page === "string" ? body.page.slice(0, 120) : "/";
    const title = typeof body.title === "string" ? body.title.slice(0, 160) : "";
    const doing = typeof body.doing === "string" ? body.doing.slice(0, 80) : "";
    const response = await c.beta.messages.create({
      model: "claude-opus-5-6",
      max_tokens: 4000,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [
        { type: "text", text: systemPrompt(), cache_control: { type: "ephemeral" } },
        { type: "text", text: `The visitor is on the page ${page}${title ? ` ("${title}")` : ""}. Use it to tailor what you explain.${doing ? ` In your own little routine you are ${doing} right now.` : ""}` },
      ],
      messages,
    });
    if (response.stop_reason === "refusal") {
      return { status: 200, body: { text: "Hmm, I can't help with that one, but our team can!", actions: ["handoff"] } };
    }
    let text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
    const actions = [];
    text = text.replace(/\[\[(pricing|handoff|lead)\]\]/gi, (_, a) => {
      actions.push(a.toLowerCase());
      return "";
    }).trim();
    return { status: 200, body: { text: text || "Could you tell me a bit more?", actions } };
  }

  /** Returns true when the request was an /api/cloudi request (and was answered). */
  return async function handle(req, res, url) {
    if (!url.pathname.startsWith("/api/cloudi")) return false;
    const route = url.pathname.slice("/api/cloudi".length) || "/";
    try {
      if (route === "/" && req.method === "GET") {
        json(res, 200, { mood: liveMood(), campaign: liveCampaign() });
      } else if (route === "/chat" && req.method === "POST") {
        const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
        if (!allowed(ip)) return json(res, 429, { error: "slow down" }), true;
        const r = await chat(await readBody(req));
        json(res, r.status, r.body);
      } else if (route === "/admin" && req.method === "GET") {
        if (!isAdmin(req)) return json(res, process.env.CLOUDI_ADMIN_TOKEN ? 401 : 503, { error: process.env.CLOUDI_ADMIN_TOKEN ? "wrong token" : "admin is not set up: add CLOUDI_ADMIN_TOKEN" }), true;
        json(res, 200, { ...state, live: { mood: liveMood(), campaign: liveCampaign() }, moods: MOODS, builtInCampaign: getFacts().campaign || null, chat: !!process.env.ANTHROPIC_API_KEY, persistent: !!process.env.DATA_DIR });
      } else if (route === "/mood" && req.method === "POST") {
        if (!isAdmin(req)) return json(res, 401, { error: "wrong token" }), true;
        const b = await readBody(req);
        if (b.mood === null || b.mood === "natural") state.mood = null;
        else if (MOODS.includes(b.mood)) {
          const minutes = Math.max(0, Math.min(60 * 24 * 30, Number(b.minutes) || 0));
          state.mood = { name: b.mood, until: minutes ? Date.now() + minutes * 60_000 : 0, set: Date.now() };
        } else return json(res, 400, { error: "unknown mood" }), true;
        save();
        json(res, 200, { mood: liveMood() });
      } else if (route === "/campaign" && req.method === "POST") {
        if (!isAdmin(req)) return json(res, 401, { error: "wrong token" }), true;
        const b = await readBody(req, 60_000);
        if (b.campaign === null) state.campaign = null;
        else {
          const c = b.campaign;
          const offers = Array.isArray(c?.offers) ? c.offers : null;
          if (!c || typeof c.name !== "string" || !offers || !offers.length || offers.length > 8) return json(res, 400, { error: "a campaign needs a name and 1-8 offers" }), true;
          for (const o of offers) {
            if (typeof o.name !== "string" || !(Number(o.now) >= 0)) return json(res, 400, { error: "each offer needs a name and a price" }), true;
          }
          state.campaign = {
            name: c.name.slice(0, 80),
            start: Number(c.start) || 0,
            end: Number(c.end) || 0,
            offers: offers.map((o, i) => ({
              id: String(o.id || `offer-${i + 1}`).slice(0, 40),
              name: o.name.slice(0, 80),
              was: Number(o.was) || 0,
              now: Number(o.now),
              blurb: String(o.blurb || "").slice(0, 200),
              perks: (Array.isArray(o.perks) ? o.perks : []).slice(0, 6).map((p) => String(p).slice(0, 80)),
              msg: String(o.msg || `Hi Cloudisoft, I'd like the ${o.name} offer.`).slice(0, 200),
            })),
          };
        }
        save();
        json(res, 200, { campaign: liveCampaign() });
      } else {
        json(res, 404, { error: "not found" });
      }
    } catch (e) {
      console.error("cloudi api:", e?.status || "", e?.message || e);
      json(res, e?.message === "too large" ? 413 : e?.message === "bad json" ? 400 : 502, { error: "something went wrong" });
    }
    return true;
  };
}
