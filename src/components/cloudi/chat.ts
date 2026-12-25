import { CONTACT, PRICING } from "../../lib/site";
import { XMAS_END, XMAS_OFFERS, XMAS_START, pctOff, waLink } from "../../lib/xmas";

export type ChatLink = { label: string; href: string; internal?: boolean };
export type ChatMsg = { from: "cloudi" | "me"; text: string; links?: ChatLink[] };

export const GREETING = "Hi! I'm Cloudi. Welcome to Cloudisoft! How can I help you today?";

export const QUICK = ["Christmas offers", "Our services", "AI voice agents", "Pricing", "Talk to a human"];

const campaign = () => {
  const t = Date.now();
  return t >= XMAS_START && t < XMAS_END;
};

const has = (q: string, words: string[]) => words.some((w) => q.includes(w));

export function reply(input: string, ctx: { doing: string; room: string }): ChatMsg {
  const q = input.toLowerCase();
  const human: ChatLink[] = [
    { label: "WhatsApp us", href: waLink("Hi Cloudisoft! Cloudi sent me 🙂") },
    { label: `Call ${CONTACT.phone.display}`, href: CONTACT.phone.tel },
    { label: "Email", href: `mailto:${CONTACT.email}` },
  ];

  if (has(q, ["offer", "christmas", "xmas", "discount", "deal", "sale", "gift", "new year"])) {
    if (!campaign()) {
      return { from: "cloudi", text: "Our festive offers have ended, but I can still get you a great quote! Want to talk to the team?", links: human.slice(0, 1) };
    }
    const lines = XMAS_OFFERS.map((o) => `• ${o.name}: $${o.now} (was $${o.was.toLocaleString("en-US")}, −${pctOff(o)}%)`).join("\n");
    return {
      from: "cloudi",
      text: `🎁 Here are my Christmas & New Year gifts for you, until 5 January:\n${lines}`,
      links: [{ label: "See the offers", href: "/#christmas-offers", internal: true }, { label: "Claim on WhatsApp", href: waLink("Hi Cloudisoft, I'd like to claim a Christmas & New Year offer.") }],
    };
  }
  if (has(q, ["price", "pricing", "cost", "how much", "rate", "budget", "quote"])) {
    const lines = PRICING.map((p) => `• ${p.name}: from $${p.from.toLocaleString("en-US")}`).join("\n");
    return { from: "cloudi", text: `Here's where our prices start:\n${lines}\nEvery project gets a fixed quote before we start.`, links: [{ label: "Full pricing", href: "/pricing", internal: true }, human[0]] };
  }
  if (has(q, ["voice", "receptionist", "phone agent", "calls", "ai agent", "call center", "cloudivoice"])) {
    return {
      from: "cloudi",
      text: "Our AI voice agents answer every call 24/7 — they book appointments, qualify leads and update your CRM, in English, Hindi and 9 more languages. You can hear one on the homepage!",
      links: [{ label: "Hear the demo", href: "/#demo", internal: true }, { label: "AI voice agents", href: "/services/ai-voice-agents", internal: true }],
    };
  }
  if (has(q, ["website", "web site", "landing", "ecommerce", "e-commerce", "online store", "shop", "seo"])) {
    return {
      from: "cloudi",
      text: "We build fast, mobile-first websites and online stores that show up on Google and turn visitors into calls and WhatsApp messages. Business websites start at $200.",
      links: [{ label: "Website development", href: "/services/website-development", internal: true }, human[0]],
    };
  }
  if (has(q, ["automat", "crm", "workflow", "zapier", "hubspot", "zoho", "salesforce", "integration"])) {
    return {
      from: "cloudi",
      text: "We automate the boring stuff — lead capture, follow-ups, invoices, data sync — and set up or clean up your CRM so no lead is ever lost.",
      links: [{ label: "Automations", href: "/services/business-automation", internal: true }, { label: "CRM setup", href: "/services/crm-setup", internal: true }],
    };
  }
  if (has(q, ["cloud", "security", "soc", "compliance", "aws", "azure", "server"])) {
    return {
      from: "cloudi",
      text: "We build and secure cloud infrastructure and get teams ready for SOC 2 — policies, hardening and evidence included.",
      links: [{ label: "Cloud & security", href: "/services/cloud-security-compliance", internal: true }],
    };
  }
  if (has(q, ["service", "what do you do", "what can you", "help with", "offer you"])) {
    return {
      from: "cloudi",
      text: "Cloudisoft builds:\n• Websites & online stores\n• Automations & CRM setup\n• AI voice agents\n• Cloud, security & SOC 2\nWhat sounds useful?",
      links: [{ label: "All services", href: "/services", internal: true }],
    };
  }
  if (has(q, ["human", "person", "talk", "contact", "whatsapp", "call me", "email", "phone", "reach", "support"])) {
    return { from: "cloudi", text: "Of course! Our team usually replies within minutes on WhatsApp. Pick whatever's easiest for you:", links: human };
  }
  if (has(q, ["doing", "busy", "where are you", "what are you up to"])) {
    return { from: "cloudi", text: `Right now I'm ${ctx.doing} in my ${ctx.room.toLowerCase()} 😊 But I always have time for you!` };
  }
  if (has(q, ["who are you", "your name", "cloudi"])) {
    return { from: "cloudi", text: "I'm Cloudi, Cloudisoft's fluffy little helper ☁️ I live right here on the website and follow my own daily routine!" };
  }
  if (has(q, ["thank", "thanks", "great", "awesome", "love"])) {
    return { from: "cloudi", text: "Aww, thank you! 💛 Anything else I can help with?" };
  }
  if (has(q, ["hi", "hello", "hey", "namaste", "good morning", "good evening"])) {
    return { from: "cloudi", text: "Hehe, hello! 👋 Ask me about our services, prices or festive offers." };
  }
  return {
    from: "cloudi",
    text: "Hmm, I'm still learning that one! A human from our team can answer it right away:",
    links: human.slice(0, 2),
  };
}
