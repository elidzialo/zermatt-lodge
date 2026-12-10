// Google Search Console, read only (10 Dec 2026, docs/ai/BOOST.md "Search Console").
// Optional: GSC_SERVICE_ACCOUNT_JSON (a Google service account key added as a restricted user on the property) and
// GSC_SITE_URL (default "sc-domain:bookhomes.co.uk"). Without them everything here is skipped and Results stay as before.
// Once a day the worker saves one small snapshot (settings row `boost_gsc`) of Boost post URLs only:
//   web: clicks and impressions per post (normal Google Search), queries: top queries per post,
//   ai: clicks and impressions per post in Google AI Overviews and AI Mode (`scope: "generativeAi"`, no queries).
// Counts only; Google already leaves out rare queries. Never a ranking promise.

export const GSC_DAYS = 28;
export const GSC_LAG_DAYS = 3;
export const GSC_QUERIES_PER_POST = 10;
const GUIDE_RE = /^\/[a-z0-9-]+\/guide\/[a-z0-9-]+\/?$/;

export type Pair = [number, number]; // [clicks, impressions]
export type GscSnapshot = {
  day: string; start: string; end: string; site: string;
  web: Record<string, Pair>; ai: Record<string, Pair>; queries: Record<string, [string, number, number][]>;
  ok_day?: string; error?: string; ai_error?: string;
};

export function gscConfig(get: (k: string) => string | undefined): { sa: { client_email: string; private_key: string }; site: string } | null {
  const raw = get("GSC_SERVICE_ACCOUNT_JSON");
  if (!raw) return null;
  try {
    const j = JSON.parse(raw);
    if (typeof j.client_email !== "string" || typeof j.private_key !== "string" || !j.private_key.includes("PRIVATE KEY")) return null;
    return { sa: { client_email: j.client_email, private_key: j.private_key }, site: get("GSC_SITE_URL") || "sc-domain:bookhomes.co.uk" };
  } catch { return null; }
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);
export function gscRange(now: Date): { start: string; end: string } {
  const end = new Date(now.getTime() - GSC_LAG_DAYS * 864e5);
  const start = new Date(end.getTime() - (GSC_DAYS - 1) * 864e5);
  return { start: ymd(start), end: ymd(end) };
}

// Refresh once per UTC day; a failed try also counts (so a bad key is not retried every 2 minutes).
export function gscDue(snap: Partial<GscSnapshot> | null | undefined, now: Date): boolean {
  return !snap || snap.day !== ymd(now);
}

export function gscBody(r: { start: string; end: string }, dimensions: string[], scope?: "generativeAi", rowLimit = 5000) {
  const b: Record<string, unknown> = {
    startDate: r.start, endDate: r.end, dimensions, rowLimit, type: "web",
    dimensionFilterGroups: [{ filters: [{ dimension: "page", operator: "includingRegex", expression: "/guide/" }] }],
  };
  if (scope) { b.scope = scope; delete b.type; }
  return b;
}

// Full page URL -> "/slug/guide/topic" for Boost posts on bookhomes.co.uk, else null.
export function guidePath(url: unknown): string | null {
  if (typeof url !== "string") return null;
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (!/(^|\.)bookhomes\.co\.uk$/.test(u.hostname)) return null;
  const p = u.pathname.replace(/\/+$/, "").toLowerCase();
  return GUIDE_RE.test(p) ? p : null;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);

export function pagesFromRows(rows: unknown): Record<string, Pair> {
  const out: Record<string, Pair> = {};
  for (const r of Array.isArray(rows) ? rows : []) {
    const p = guidePath(r?.keys?.[0]);
    if (!p) continue;
    const cur = out[p] || [0, 0];
    out[p] = [cur[0] + num(r.clicks), cur[1] + num(r.impressions)];
  }
  return out;
}

// Queries that look like they hold contact details are dropped (counts only, no personal data).
const PERSONAL_RE = /@|\d{6,}|https?:/i;
export function queriesFromRows(rows: unknown, perPost = GSC_QUERIES_PER_POST): Record<string, [string, number, number][]> {
  const by: Record<string, Map<string, [number, number]>> = {};
  for (const r of Array.isArray(rows) ? rows : []) {
    const p = guidePath(r?.keys?.[0]);
    const q = typeof r?.keys?.[1] === "string" ? r.keys[1].trim().replace(/\s+/g, " ").slice(0, 120) : "";
    if (!p || !q || PERSONAL_RE.test(q)) continue;
    const m = by[p] || (by[p] = new Map());
    const cur = m.get(q.toLowerCase()) || [0, 0];
    m.set(q.toLowerCase(), [cur[0] + num(r.clicks), cur[1] + num(r.impressions)]);
  }
  const out: Record<string, [string, number, number][]> = {};
  for (const [p, m] of Object.entries(by)) {
    out[p] = [...m.entries()].map(([q, [c, i]]) => [q, c, i] as [string, number, number])
      .sort((a, b) => b[1] - a[1] || b[2] - a[2] || a[0].localeCompare(b[0])).slice(0, perPost);
  }
  return out;
}

// Per post numbers for Results (null when no snapshot or nothing for that URL).
export function postSearch(snap: Partial<GscSnapshot> | null | undefined, path: string | null) {
  if (!snap?.ok_day || !snap.web || !path) return null;
  const p = path.toLowerCase();
  const w = snap.web[p], a = snap.ai?.[p];
  return {
    google_clicks: w?.[0] ?? 0, google_impressions: w?.[1] ?? 0,
    ...(snap.ai ? { ai_clicks: a?.[0] ?? 0, ai_impressions: a?.[1] ?? 0 } : {}),
  };
}

// Top queries across one listing's live posts, as plain strings (the Results tab shows them as chips).
export function listingQueries(snap: Partial<GscSnapshot> | null | undefined, paths: string[], limit = 10): string[] {
  if (!snap?.ok_day || !snap.queries) return [];
  const m = new Map<string, [number, number]>();
  for (const p of paths) for (const [q, c, i] of snap.queries[p.toLowerCase()] || []) {
    const cur = m.get(q) || [0, 0];
    m.set(q, [cur[0] + c, cur[1] + i]);
  }
  return [...m.entries()].sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1] || a[0].localeCompare(b[0])).slice(0, limit).map(([q]) => q);
}

// ----------------------------------------------------------------------------- network (service account JWT, RS256)
const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer);
  let s = ""; for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export function jwtClaims(email: string, nowSec: number) {
  return { iss: email, scope: "https://www.googleapis.com/auth/webmasters.readonly", aud: "https://oauth2.googleapis.com/token", iat: nowSec, exp: nowSec + 3600 };
}

async function signedJwt(sa: { client_email: string; private_key: string }, nowSec: number): Promise<string> {
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64url(JSON.stringify(jwtClaims(sa.client_email, nowSec)));
  return head + "." + b64url(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(head)));
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
async function token(sa: { client_email: string; private_key: string }, f: Fetcher): Promise<string> {
  const jwt = await signedJwt(sa, Math.floor(Date.now() / 1000));
  const r = await f("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + jwt,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error("token " + r.status + " " + String(j.error || "").slice(0, 60));
  return j.access_token;
}

async function query(t: string, site: string, body: unknown, f: Fetcher): Promise<unknown[]> {
  const r = await f(`https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, {
    method: "POST", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("query " + r.status + " " + String(j?.error?.message || "").slice(0, 80));
  return Array.isArray(j.rows) ? j.rows : [];
}

const withTimeout = (f: Fetcher, ms: number): Fetcher => (url, init) => f(url, { ...init, signal: AbortSignal.timeout(ms) });

// What to save: a failed try keeps the last good numbers and only records the day and the error.
export function gscMerge(old: Partial<GscSnapshot> | null | undefined, fresh: GscSnapshot): GscSnapshot {
  if (!fresh.error) return fresh;
  return old?.ok_day ? { ...(old as GscSnapshot), day: fresh.day, error: fresh.error } : fresh;
}

// One snapshot. The AI scope is new (9 Dec 2026): if Google refuses it, web data is still saved and `ai_error` says why.
export async function gscSnapshot(cfg: NonNullable<ReturnType<typeof gscConfig>>, now: Date, fetcher: Fetcher = fetch): Promise<GscSnapshot> {
  const f = withTimeout(fetcher, 20000);
  const r = gscRange(now);
  const base: GscSnapshot = { day: ymd(now), ...r, site: cfg.site, web: {}, ai: {}, queries: {} };
  try {
    const t = await token(cfg.sa, f);
    base.web = pagesFromRows(await query(t, cfg.site, gscBody(r, ["page"]), f));
    base.queries = queriesFromRows(await query(t, cfg.site, gscBody(r, ["page", "query"], undefined, 25000), f));
    try { base.ai = pagesFromRows(await query(t, cfg.site, gscBody(r, ["page"], "generativeAi"), f)); }
    catch (e) { base.ai_error = (e as Error).message.slice(0, 160); delete (base as Partial<GscSnapshot>).ai; }
  } catch (e) {
    return { ...base, error: (e as Error).message.slice(0, 160) };
  }
  return { ...base, ok_day: base.day };
}
