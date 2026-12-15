// Production server for cloudisoft.com (Railway). Zero dependencies.
// Serves the prerendered build in ./dist with security headers, clean URLs,
// compression, long-lived caching for hashed assets, byte ranges for media,
// and a permanent redirect from www to the bare domain.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import net from "node:net";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "dist");
const PORT = Number(process.env.PORT) || 8080;
const CANONICAL_HOST = process.env.CANONICAL_HOST || "cloudisoft.com";
// Hosts that should 301 to the canonical host (comma separated).
const REDIRECT_HOSTS = (process.env.REDIRECT_HOSTS || "www.cloudisoft.com").split(",").map((h) => h.trim()).filter(Boolean);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".woff2": "font/woff2",
};
const COMPRESSIBLE = new Set([".html", ".js", ".mjs", ".css", ".json", ".webmanifest", ".xml", ".txt", ".svg"]);

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self'",
  "frame-src 'self' https://www.google.com https://maps.google.com",
  "connect-src 'self' https://formspree.io",
  "form-action 'self' https://formspree.io",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "upgrade-insecure-requests",
].join("; ");

const SECURITY_HEADERS = {
  "Content-Security-Policy": CSP,
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

// Small in-memory cache of compressed text files (the whole site is a few MB).
const gzCache = new Map();

function resolveFile(urlPath) {
  const clean = path.normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, "");
  const abs = path.join(ROOT, clean);
  if (!abs.startsWith(ROOT)) return null; // path traversal guard
  const candidates = [abs, `${abs}.html`, path.join(abs, "index.html")];
  for (const c of candidates) {
    try {
      const st = fs.statSync(c);
      if (st.isFile()) return { file: c, stat: st };
    } catch {}
  }
  return null;
}

function cacheControl(urlPath, ext) {
  if (urlPath.startsWith("/assets/")) return "public, max-age=31536000, immutable";
  if (/^\/(brand|og|media|samples)\//.test(urlPath) || /\.(png|ico|webp|jpg)$/.test(urlPath)) return "public, max-age=2592000";
  if (ext === ".html") return "public, max-age=0, must-revalidate";
  return "public, max-age=86400";
}

function send(req, res, status, found, urlPath) {
  const ext = path.extname(found.file).toLowerCase();
  const type = TYPES[ext] || "application/octet-stream";
  const headers = {
    ...SECURITY_HEADERS,
    "Content-Type": type,
    "Cache-Control": status === 200 ? cacheControl(urlPath, ext) : "no-store",
    "Last-Modified": found.stat.mtime.toUTCString(),
    Vary: "Accept-Encoding",
  };

  if (status === 200 && req.headers["if-modified-since"] && new Date(req.headers["if-modified-since"]) >= new Date(found.stat.mtime.toUTCString())) {
    res.writeHead(304, headers);
    return res.end();
  }

  // Compressed text
  if (COMPRESSIBLE.has(ext) && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
    let buf = gzCache.get(found.file);
    if (!buf || buf.mtime !== found.stat.mtimeMs) {
      buf = { data: zlib.gzipSync(fs.readFileSync(found.file), { level: 9 }), mtime: found.stat.mtimeMs };
      gzCache.set(found.file, buf);
    }
    res.writeHead(status, { ...headers, "Content-Encoding": "gzip", "Content-Length": buf.data.length });
    return res.end(req.method === "HEAD" ? undefined : buf.data);
  }

  // Byte ranges (audio/video seeking, required by Safari)
  const size = found.stat.size;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
  if (status === 200 && range) {
    let start = range[1] === "" ? size - Number(range[2]) : Number(range[1]);
    let end = range[1] !== "" && range[2] !== "" ? Number(range[2]) : size - 1;
    if (Number.isNaN(start) || start < 0 || start >= size || end < start) {
      res.writeHead(416, { ...headers, "Content-Range": `bytes */${size}` });
      return res.end();
    }
    end = Math.min(end, size - 1);
    res.writeHead(206, { ...headers, "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 });
    if (req.method === "HEAD") return res.end();
    return fs.createReadStream(found.file, { start, end }).pipe(res);
  }

  res.writeHead(status, { ...headers, "Accept-Ranges": "bytes", "Content-Length": size });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(found.file).pipe(res);
}

// Cloudi AI endpoint. Anthropic credentials are never exposed to the browser.
const cloudiRateLimits = new Map();
const cloudiSystem = "You are Cloudi, Cloudisoft's friendly AI assistant. Help visitors understand the company and services. Be concise and helpful. Use only these published starting prices in USD: websites $200, automations $750, AI voice agents $1,000, cloud/security/compliance $1,500. CRM is scope-quoted. Never invent discounts, timelines, guarantees or capabilities. Products: CloudiVoice AI phone agents; ApplyFlux resume/job matching; Vyomira Vedic Kundli. Prices are starting prices, final quotes depend on scope. Human contact: connect@cloudisoft.com, https://wa.me/916359982596, /contact. Do not claim to have created leads or contacted staff.";
function cloudiJson(res, status, data) { const body = JSON.stringify(data); res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) }); res.end(body); }
async function cloudiChat(req, res) {
  if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }); return res.end(); }
  if (!process.env.ANTHROPIC_API_KEY) return cloudiJson(res, 503, { error: 'Cloudi chat is temporarily unavailable. Please contact our team.' });
  // Railway's proxy appends the connecting client address to X-Forwarded-For.
  // Use the right-most valid address, never the client-controlled left-most entry.
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',').map(value => value.trim());
  const proxyClientIp = [...forwarded].reverse().find(value => net.isIP(value));
  const clientIp = proxyClientIp || String(req.socket.remoteAddress || 'unknown');
  const tick = Date.now();
  // Bound the in-memory limiter so unique addresses cannot grow it forever.
  if (cloudiRateLimits.size > 5000) {
    for (const [ip, entry] of cloudiRateLimits) {
      if (tick - entry.start >= 60000) cloudiRateLimits.delete(ip);
    }
    while (cloudiRateLimits.size > 5000) cloudiRateLimits.delete(cloudiRateLimits.keys().next().value);
  }
  const rate = cloudiRateLimits.get(clientIp);
  if (!rate || tick - rate.start >= 60000) cloudiRateLimits.set(clientIp, { start: tick, count: 1 });
  else if (rate.count >= 15) return cloudiJson(res, 429, { error: 'Please wait a moment before sending another message.' });
  else rate.count++;
  try {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.includes('application/json')) return cloudiJson(res, 415, { error: 'Send chat messages as JSON.' });
    let raw = ''; for await (const chunk of req) { raw += chunk; if (Buffer.byteLength(raw) > 12000) return cloudiJson(res, 413, { error: 'Message too large.' }); }
    const input = JSON.parse(raw || '{}');
    if (typeof input.message !== 'string' || !input.message.trim() || input.message.length > 2000) return cloudiJson(res, 400, { error: 'Please enter a message up to 2,000 characters.' });
    const history = Array.isArray(input.history) ? input.history.slice(-8).filter(m => m && ['user','assistant'].includes(m.role) && typeof m.content === 'string' && m.content.length <= 2000).map(m => ({ role: m.role, content: m.content })) : [];
    const messages = [...history, { role: 'user', content: input.message.trim() }];
    const normalized = []; for (const m of messages) { if (normalized.length && normalized[normalized.length - 1].role === m.role) normalized[normalized.length - 1].content += '\n' + m.content; else normalized.push({ ...m }); }
    const response = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 600, system: cloudiSystem, messages: normalized }), signal: AbortSignal.timeout(25000) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { console.error('Cloudi provider error', response.status); return cloudiJson(res, 502, { error: 'Cloudi could not reach its AI service. Please try again.' }); }
    const reply = Array.isArray(result.content) ? result.content.filter(c => c.type === 'text').map(c => c.text).join('\n').trim() : '';
    if (!reply) return cloudiJson(res, 502, { error: 'Cloudi could not prepare a reply. Please try again.' });
    return cloudiJson(res, 200, { reply });
  } catch (error) { console.error('Cloudi chat error', error?.name || 'unknown'); return cloudiJson(res, 400, { error: 'Could not process your message. Please try again.' }); }
}

// Cloudi lead handoff. Email is sent server-to-server; credentials stay in Railway variables.
const cloudiLeadRateLimits = new Map();
async function cloudiLead(req, res) {
  if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }); return res.end(); }
  if (!process.env.RESEND_API_KEY) return cloudiJson(res, 503, { error: 'Lead handoff is not configured yet. Please use the contact page.' });
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',').map(value => value.trim());
  const clientIp = [...forwarded].reverse().find(value => net.isIP(value)) || String(req.socket.remoteAddress || 'unknown');
  const now = Date.now();
  for (const [ip, entry] of cloudiLeadRateLimits) if (now - entry.start >= 3600000) cloudiLeadRateLimits.delete(ip);
  const rate = cloudiLeadRateLimits.get(clientIp);
  if (rate && rate.count >= 5 && now - rate.start < 3600000) return cloudiJson(res, 429, { error: 'Please use the contact page or try again later.' });
  if (!rate || now - rate.start >= 3600000) cloudiLeadRateLimits.set(clientIp, { start: now, count: 1 }); else rate.count++;
  try {
    if (!String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) return cloudiJson(res, 415, { error: 'Send lead details as JSON.' });
    let raw = ''; for await (const chunk of req) { raw += chunk; if (Buffer.byteLength(raw) > 8000) return cloudiJson(res, 413, { error: 'Request too large.' }); }
    const data = JSON.parse(raw || '{}');
    const name = typeof data.name === 'string' ? data.name.trim().slice(0, 100) : '';
    const email = typeof data.email === 'string' ? data.email.trim().slice(0, 254) : '';
    const message = typeof data.message === 'string' ? data.message.trim().slice(0, 2000) : '';
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message || data.consent !== true) return cloudiJson(res, 400, { error: 'Please provide your name, a valid email, project details and consent.' });
    const emailResponse = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: process.env.CLOUDI_LEAD_FROM || 'Cloudisoft Website <onboarding@resend.dev>', to: [process.env.CLOUDI_LEAD_TO || 'connect@cloudisoft.com'], reply_to: email, subject: 'New Cloudi website enquiry', text: 'A visitor submitted a Cloudi enquiry.\n\nName: ' + name + '\nEmail: ' + email + '\n\nMessage:\n' + message }), signal: AbortSignal.timeout(15000) });
    if (!emailResponse.ok) { console.error('Cloudi lead email provider error', emailResponse.status); return cloudiJson(res, 502, { error: 'We could not send your enquiry right now. Please use the contact page.' }); }
    return cloudiJson(res, 200, { success: true });
  } catch (error) { console.error('Cloudi lead handoff error', error?.name || 'unknown'); return cloudiJson(res, 400, { error: 'Could not submit your enquiry. Please try again.' }); }
}

const server = http.createServer((req, res) => {
  const apiPath = new URL(req.url || '/', 'http://local').pathname;
  if (apiPath === '/api/cloudi/chat') return cloudiChat(req, res);
  if (apiPath === '/api/cloudi/lead') return cloudiLead(req, res);
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    return res.end();
  }

  const host = (req.headers["x-forwarded-host"] || req.headers.host || "").split(":")[0].toLowerCase();
  const url = new URL(req.url || "/", "http://local");

  if (url.pathname === "/healthz") {
    res.writeHead(200, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
    return res.end("ok");
  }

  // www → bare domain (one canonical site for Google)
  if (REDIRECT_HOSTS.includes(host)) {
    res.writeHead(301, { Location: `https://${CANONICAL_HOST}${url.pathname}${url.search}`, "Cache-Control": "public, max-age=86400" });
    return res.end();
  }

  // /about/ → /about, /index.html → /
  if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
    res.writeHead(301, { Location: url.pathname.replace(/\/+$/, "") + url.search });
    return res.end();
  }
  if (url.pathname.endsWith("/index.html") || (url.pathname.endsWith(".html") && url.pathname !== "/index.html")) {
    const target = url.pathname.replace(/(\/index)?\.html$/, "") || "/";
    res.writeHead(301, { Location: target + url.search });
    return res.end();
  }

  let found;
  try {
    found = resolveFile(url.pathname === "/" ? "/index.html" : url.pathname);
  } catch {
    found = null;
  }
  if (found) return send(req, res, 200, found, url.pathname);

  // Unknown URL: real 404 status so search engines drop it; the app still renders the home page.
  const fallback = resolveFile("/index.html");
  if (fallback) return send(req, res, 404, fallback, url.pathname);
  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not found");
});

server.listen(PORT, () => console.log(`cloudisoft.com serving ${ROOT} on :${PORT}`));
