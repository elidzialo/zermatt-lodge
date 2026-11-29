// BookHomes AI core (29 Nov 2026): plans, credit costs, listing input checks, the AI Visibility Score, guest questions,
// mention detection, facts, prompts, output checks, AI engine calls and the public profile JSON-LD.
// No Deno or npm imports, so it runs under Node for tests (scripts/test_ai_core.mjs) and in the bookhomes-ai* functions.
// Honesty rules (owner): never promise or guarantee rankings ("help your listing get found"), no fake reviews or ratings,
// no street addresses or postcodes, plain hyphens only, no phone numbers. Contact: cs@zugati.co.uk.
import { checkItem, clean, type Fact, noDashes, validatePage } from "./bh_seo_core.ts";

// ----------------------------------------------------------------------------- plans and prices (Stripe live, acct ZUGATI)
export const STRIPE_PRICES = {
  pro: "price_1Uh4WRCx01zZQBn5zV9a8Ufw",          // £29/month per listing (quantity = listings)   prod_ViVXd6JdeGhJxX
  autopilot: "price_1Uh4WbCx01zZQBn5Zee2oint",    // £99/month add-on                               prod_ViVXXjJxloQ0aL
  credits_200: "price_1Uh4WcCx01zZQBn5ALnWhAOZ",  // £19 one-off                                    prod_ViVXnAzMou8VdR
  credits_600: "price_1Uh4WdCx01zZQBn54S6Wd0qk",  // £49 one-off                                    prod_ViVXDMQKZlEkPC
  credits_1500: "price_1Uh4WdCx01zZQBn5H6E6t5jF", // £99 one-off                                    prod_ViVXA0pt56iFIl
} as const;
export const PACKS: Record<string, { credits: number; price_pence: number; label: string }> = {
  credits_200: { credits: 200, price_pence: 1900, label: "200 credits" },
  credits_600: { credits: 600, price_pence: 4900, label: "600 credits" },
  credits_1500: { credits: 1500, price_pence: 9900, label: "1500 credits" },
};
export const PLANS = {
  pro: { price_pence: 2900, monthly_credits: 100, label: "Pro" },
  autopilot: { price_pence: 9900, label: "Agent Autopilot" },
};
export const FREE_LISTINGS = 1;

// What each Generate button costs. copy and qa_pack are included in Pro (0 credits, rate limited).
export const COSTS: Record<string, { credits: number; pro_only: boolean; label: string }> = {
  copy: { credits: 0, pro_only: true, label: "Optimised listing copy" },
  qa_pack: { credits: 0, pro_only: true, label: "AI answer pack (30 Q&As)" },
  social: { credits: 1, pro_only: false, label: "Social post" },
  meta_ads: { credits: 3, pro_only: false, label: "Meta ad set (3 variants)" },
  gbp_post: { credits: 1, pro_only: false, label: "Google Business Profile post" },
  guide: { credits: 5, pro_only: false, label: "Guide page" },
};

export const AUDIENCE: Record<string, string> = {
  families: "families with children", groups: "groups of friends or relatives", contractors: "contractors and work crews",
  business: "business travellers", couples: "couples", pets: "guests with dogs or pets", events: "people visiting for events or matches",
  medical: "hospital visitors and medical staff", long_stay: "longer stays of a month or more", accessible: "guests who need step-free access",
};

// ----------------------------------------------------------------------------- input checks
// deno-lint-ignore no-explicit-any
type J = any;
const s = (v: unknown, max: number) => clean(v, max);
const int = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : null;
};
export function cleanUrl(v: unknown): string | null {
  const t = String(v ?? "").trim();
  if (!t) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : "https://" + t);
    if (!/^https?:$/.test(u.protocol) || !/\./.test(u.hostname) || u.hostname.length > 120) return null;
    u.hash = "";
    // drop tracking and date parameters; keep the listing path
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|check_?in|check_?out|adults|children|guests|source|fbclid|gclid)/i.test(k)) u.searchParams.delete(k);
    return u.toString().slice(0, 500);
  } catch { return null; }
}
export function platformOf(url: string | null): string {
  if (!url) return "other";
  const h = (() => { try { return new URL(url).hostname.toLowerCase(); } catch { return ""; } })();
  if (/(^|\.)airbnb\./.test(h)) return "airbnb";
  if (/(^|\.)booking\.com$/.test(h)) return "booking";
  if (/(^|\.)(vrbo|homeaway)\./.test(h)) return "vrbo";
  if (/(^|\.)bookhomes\.co\.uk$/.test(h)) return "bookhomes";
  return "own_site";
}
export function cleanListing(b: J): { name: string; area: string | null; type: string | null; bedrooms: number | null; url: string | null; platform: string; details: J } {
  const d = b?.details && typeof b.details === "object" ? b.details : {};
  const url = cleanUrl(b?.url);
  const links: Record<string, string> = {};
  const lk = d.links && typeof d.links === "object" ? d.links : {};
  for (const k of ["airbnb", "booking", "vrbo", "own_site", "google", "instagram", "facebook"]) { const u = cleanUrl(lk[k]); if (u) links[k] = u; }
  const p = platformOf(url);
  if (url && p !== "other" && p !== "bookhomes" && !links[p]) links[p] = url;
  const list = (v: unknown, n: number, m: number) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(/[,\n]/) : [])
    .map((x) => s(x, m)).filter(Boolean).slice(0, n);
  const nearby = (Array.isArray(d.nearby) ? d.nearby : []).slice(0, 12)
    .map((n: J) => (typeof n === "string" ? { name: s(n, 100), how: "" } : { name: s(n?.name, 100), how: s(n?.how, 200) })).filter((n: J) => n.name);
  return {
    name: s(b?.name, 120), area: s(b?.area, 120) || null, type: s(b?.type, 40).toLowerCase() || null, bedrooms: int(b?.bedrooms, 0, 50), url, platform: p,
    details: {
      description: s(d.description, 5000), max_guests: int(d.max_guests, 1, 60), amenities: list(d.amenities, 40, 60),
      house_rules: s(d.house_rules, 2000), check_in: s(d.check_in, 40), check_out: s(d.check_out, 40),
      best_for: (Array.isArray(d.best_for) ? d.best_for : []).filter((x: string) => AUDIENCE[x]).slice(0, 10),
      nearby, special: s(d.special, 1200), parking: s(d.parking, 400), transport: s(d.transport, 500), links,
    },
  };
}
export function slugFor(name: string, area: string | null): string {
  const b = `${name} ${area ?? ""}`.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").replace(/[_\s-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  return b || "home";
}

// ----------------------------------------------------------------------------- AI Visibility Score (works with no API keys)
export interface ScoreItem { key: string; label: string; points: number; got: number; fix: string }
export function scoreListing(l: J, ctx: { qaApproved?: boolean; profileLive?: boolean } = {}): { score: number; items: ScoreItem[]; fixes: ScoreItem[] } {
  const d = l.details || {};
  const items: ScoreItem[] = [];
  const add = (key: string, label: string, points: number, got: number, fix: string) => items.push({ key, label, points, got: Math.max(0, Math.min(points, got)), fix });
  const name = String(l.name || "");
  add("name", "Clear, unique name", 8, name.length >= 6 && name.length <= 80 && !/^(my|our|the)?\s*(home|house|flat|apartment|place)$/i.test(name.trim()) ? 8 : 0,
    "Give your home a clear, unique name guests can search for, for example \"Seaview Cottage, Whitby\".");
  add("area", "Town or area", 10, l.area ? 10 : 0, "Add the town or area. AI assistants answer \"where to stay in ...\" questions by place.");
  add("type", "Property type and bedrooms", 8, (l.type ? 4 : 0) + (l.bedrooms != null ? 4 : 0), "Say what it is and how many bedrooms, for example \"3-bedroom cottage\".");
  add("guests", "How many guests it sleeps", 5, d.max_guests ? 5 : 0, "Add how many guests it sleeps. Group questions like \"house for 10 people\" are very common.");
  const dl = String(d.description || "").length;
  add("description", "Detailed description", 15, dl >= 400 ? 15 : dl >= 150 ? 7 : 0, "Write a fuller description (400+ characters): rooms, beds, what is nearby and who it suits.");
  const am = (d.amenities || []).length;
  add("amenities", "Amenities listed", 10, am >= 10 ? 10 : am >= 5 ? 5 : 0, "List at least 10 amenities (wifi, parking, washing machine, workspace, garden...).");
  add("rules", "House rules or check-in times", 5, d.house_rules || d.check_in ? 5 : 0, "Add house rules and check-in and check-out times. Guests ask about them before booking.");
  add("best_for", "Who it suits", 7, (d.best_for || []).length ? 7 : 0, "Pick who your home suits (families, contractors, groups...). AI answers match homes to guest types.");
  const nb = (d.nearby || []).length;
  add("nearby", "Nearby places", 10, nb >= 3 ? 10 : nb >= 1 ? 4 : 0, "Add 3 or more nearby places (stations, venues, beaches, hospitals) and how to get there.");
  const links = Object.keys(d.links || {}).filter((k) => ["airbnb", "booking", "vrbo", "own_site", "google"].includes(k));
  add("links", "Links to where it is listed", 7, links.includes("own_site") || links.length >= 2 ? 7 : links.length ? 3 : 0,
    "Add links to every place your home is listed (Airbnb, Booking.com, your own site). It helps AI tools connect them.");
  add("qa", "Guest Q&As", 7, ctx.qaApproved ? 7 : 0, "Approve an AI answer pack: 30 clear answers to what guests ask.");
  add("profile", "Public AI profile page", 8, ctx.profileLive ? 8 : 0, "Publish your AI profile page: structured facts search engines and AI assistants can read.");
  const score = items.reduce((n, i) => n + i.got, 0);
  const fixes = items.filter((i) => i.got < i.points).sort((a, b) => (b.points - b.got) - (a.points - a.got)).slice(0, 5);
  return { score, items, fixes };
}

// ----------------------------------------------------------------------------- guest questions for the AI visibility check
export function guestQuestions(l: J, n = 4): string[] {
  const d = l.details || {};
  const area = l.area || "the area";
  const type = l.type || "holiday home";
  const beds = l.bedrooms ? `${l.bedrooms}-bedroom ` : "";
  const who = (d.best_for || [])[0];
  const qs = [
    `Can you recommend a ${beds}${type} to rent in ${area} for a short stay? Please name specific places.`,
    d.max_guests && d.max_guests >= 5 ? `Where can a group of ${d.max_guests} stay together in ${area}? Name some whole homes to book.` : `What are the best short-let homes in ${area}? Name a few.`,
    who ? `Best place to stay in ${area} for ${AUDIENCE[who]}? I want a whole home, not a hotel.` : `I want a whole home rather than a hotel in ${area}. Which ones would you suggest?`,
    `What do you know about "${l.name}" in ${area}? Is it a good place to stay?`,
  ];
  if ((d.nearby || [])[0]?.name) qs.push(`Holiday homes near ${d.nearby[0].name} in ${area}?`);
  if ((d.amenities || []).some((a: string) => /pet|dog/i.test(a)) || (d.best_for || []).includes("pets")) qs.push(`Dog friendly holiday homes in ${area}?`);
  return qs.slice(0, Math.max(1, Math.min(6, n)));
}

// ----------------------------------------------------------------------------- did the answer mention the listing?
const norm = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const GENERIC = new Set(["home", "house", "the house", "the flat", "flat", "apartment", "cottage", "lodge", "my home", "holiday home"]);
export function mentionNeedles(l: J, site = "https://bookhomes.co.uk"): { names: string[]; urls: string[] } {
  const names: string[] = [];
  const nm = norm(String(l.name || "").split(/[,|(:]| - /)[0]);
  if (nm.length >= 5 && !GENERIC.has(nm)) names.push(nm);
  const urls: string[] = [];
  const add = (u: string | null | undefined) => {
    if (!u) return;
    try {
      const x = new URL(u);
      const h = x.hostname.replace(/^www\./, "");
      const room = x.pathname.match(/\/rooms\/(\d{5,})/)?.[1] || x.pathname.match(/\/hotel\/[a-z]{2}\/([a-z0-9-]{4,})/)?.[1] || x.pathname.match(/\/(\d{6,})/)?.[1];
      if (room) urls.push(room.toLowerCase());
      else if (!/(airbnb|booking|vrbo|homeaway|bookhomes)\./.test(h) && x.pathname.length <= 1) urls.push(h.toLowerCase());
      else if (!/(airbnb|booking|vrbo|homeaway)\./.test(h)) urls.push((h + x.pathname).toLowerCase().replace(/\/$/, ""));
    } catch { /* ignore */ }
  };
  add(l.url);
  for (const u of Object.values((l.details || {}).links || {})) add(u as string);
  if (l.profile_slug) urls.push(`${site.replace(/^https?:\/\//, "")}/ai/p/${l.profile_slug}`);
  return { names: [...new Set(names)], urls: [...new Set(urls)] };
}
export function detectMention(text: string, citations: string[], l: J): { mentioned: boolean; excerpt: string } {
  const { names, urls } = mentionNeedles(l);
  const raw = String(text || "");
  const low = raw.toLowerCase();
  const nlow = norm(raw);
  let at = -1;
  for (const n of names) { const i = nlow.indexOf(n); if (i >= 0) { at = low.indexOf(n.split(" ")[0]); if (at < 0) at = 0; break; } }
  if (at < 0) for (const u of urls) { const i = low.indexOf(u); if (i >= 0) { at = i; break; } }
  const cited = at < 0 && urls.some((u) => citations.some((c) => String(c).toLowerCase().includes(u)));
  const mentioned = at >= 0 || cited;
  const from = Math.max(0, (at >= 0 ? at : 0) - 140);
  const ex = noDashes(raw.slice(from, from + 320).replace(/\s+/g, " ").trim());
  return { mentioned, excerpt: (from > 0 ? "..." : "") + ex + (raw.length > from + 320 ? "..." : "") };
}

// ----------------------------------------------------------------------------- facts (the only things the writer may say)
export function factsFor(l: J): Fact[] {
  const d = l.details || {};
  const f: Fact[] = [];
  const add = (label: string, text: unknown, source: "listing" | "host" = "host") => { const t = clean(text, 1800); if (t) f.push({ id: "F" + (f.length + 1), label, text: t, source }); };
  add("Name and type", `The home is "${l.name}", a ${l.bedrooms != null ? (l.bedrooms === 0 ? "studio " : `${l.bedrooms}-bedroom `) : ""}${l.type || "short-let home"}${l.area ? ` in ${l.area}` : ""}.`, "listing");
  if (d.max_guests) add("Sleeps", `It sleeps up to ${d.max_guests} guests.`, "listing");
  if ((d.amenities || []).length) add("Amenities", `Amenities listed by the host: ${d.amenities.join(", ")}.`, "listing");
  if (d.check_in || d.check_out) add("Check-in times", `Check-in ${d.check_in || "as shown on the booking"}, check-out ${d.check_out || "as shown on the booking"}.`, "listing");
  if (d.house_rules) add("House rules", d.house_rules, "listing");
  if (d.description) add("Description (host)", String(d.description).slice(0, 1800));
  if (d.special) add("What makes it special (host)", d.special);
  for (const n of (d.nearby || []).slice(0, 12)) add(`Nearby: ${n.name}`, `${n.name}${n.how ? ": " + n.how : ""} (host's own description).`);
  const who = (d.best_for || []).map((x: string) => AUDIENCE[x]).filter(Boolean);
  if (who.length) add("Who it suits (host)", `The host says the home suits ${who.join(", ")}.`);
  if (d.parking) add("Parking (host)", d.parking);
  if (d.transport) add("Getting around (host)", d.transport);
  const where = Object.entries(d.links || {}).filter(([k]) => ["airbnb", "booking", "vrbo", "own_site"].includes(k)).map(([k]) => ({ airbnb: "Airbnb", booking: "Booking.com", vrbo: "Vrbo", own_site: "the host's own website" } as Record<string, string>)[k]);
  if (where.length) add("Where to book", `Guests can book it on ${where.join(", ")}.`, "listing");
  return f;
}
const factBlock = (facts: Fact[]) => facts.map((x) => `${x.id} [${x.label}]: ${x.text}`).join("\n");

// ----------------------------------------------------------------------------- prompts
const RULES = `Rules for everything you write:
- Use ONLY the numbered facts. Never invent amenities, prices, distances, travel times, reviews, ratings, awards or guest quotes.
- Never give a street address, house number or postcode. Town and area names are fine.
- Never promise or guarantee rankings, bookings or being "number one". You may say the text helps guests and search tools understand the home.
- British English. Plain hyphens only, never long dashes. No phone numbers. Friendly and clear, not salesy.`;
export interface Prompt { system: string; user: string; max: number }
export function promptFor(type: string, l: J, facts: Fact[]): Prompt {
  const head = `Home: ${l.name}${l.area ? ` (${l.area})` : ""}\n\nFacts (cite by id where asked):\n${factBlock(facts)}\n\n`;
  const sys = (what: string) => `You help a short-let host get their listing found by guests on Google and AI assistants. ${what}\n\n${RULES}\n\nReply with JSON only.`;
  switch (type) {
    case "copy": return { max: 3000, system: sys("Rewrite their listing copy so it is clear, specific and easy for people and AI tools to understand."),
      user: head + `Write JSON: {"title": "max 50 characters, says type, standout feature and area", "description": "350 to 900 characters, short paragraphs", "house_rules": "clear bullet-style lines joined with newlines", "amenities_wording": ["10 to 20 short amenity lines, only from the facts"], "tips": ["3 short tips for the host to add missing facts"]}` };
    case "qa_pack": return { max: 9000, system: sys("Write the questions guests really ask before booking a home like this, with short, factual answers."),
      user: head + `Write JSON: {"items": [{"q": "question", "a": "20 to 80 words", "facts": ["F1"]}]} with 30 items. Every answer must cite the fact ids it uses. If the facts don't answer a common question, answer that the guest should message the host to check, and cite F1.` };
    case "social": return { max: 2000, system: sys("Write one social media post set for the home."),
      user: head + `Write JSON: {"instagram": {"caption": "max 600 characters", "hashtags": ["8 to 12 tags without #"]}, "tiktok": {"hook": "first line, max 80 characters", "caption": "max 300 characters"}, "facebook": {"post": "max 700 characters"}, "image_prompt": "a prompt for an image generator showing a realistic scene that matches the facts, no text in the image, no people's faces"}` };
    case "meta_ads": return { max: 2500, system: sys("Write a Facebook and Instagram (Meta) ad set with 3 variants for the home."),
      user: head + `Write JSON: {"variants": [{"angle": "who it targets", "primary_text": "max 300 characters", "headline": "max 40 characters", "description": "max 30 characters", "cta": "Book now or Learn more"}], "audience_notes": "short targeting idea based only on the facts"} with exactly 3 variants.` };
    case "gbp_post": return { max: 1200, system: sys("Write one Google Business Profile update post for the home."),
      user: head + `Write JSON: {"text": "150 to 1200 characters, useful and specific", "cta": "Book or Learn more"}` };
    case "guide": return { max: 3500, system: sys("Write one helpful guide page for guests about staying at this home and its area, as questions and answers."),
      user: head + `Pick the most useful topic for guests from the facts. Write JSON: {"title": "page title, max 70 characters", "meta": "max 155 characters", "intro": "2 to 3 sentences", "items": [{"q": "question", "a": "answer, 60 to 180 words", "facts": ["F1"]}]} with 4 to 6 items. Every answer must cite the fact ids it uses.` };
    default: throw new Error("unknown type");
  }
}
export function chatSystem(l: J | null, facts: Fact[], score: { score: number; fixes: ScoreItem[] } | null): string {
  return `You are BookHomes AI, a friendly assistant that helps short-let hosts (Airbnb, Booking.com, Vrbo, own website) help their listing get found by guests on Google and AI assistants like ChatGPT, Gemini, Perplexity and Claude.
Give short, practical, plain-English answers (under 180 words unless asked for more). Use bullet points for steps.
${RULES}
- If you are unsure about how a search engine or AI tool works today, say so. Never claim to control what they show.
- Support email: cs@zugati.co.uk.
${l ? `\nThe host is asking about this listing:\n${factBlock(facts)}\nAI Visibility Score: ${score?.score ?? "-"}/100. Top fixes: ${(score?.fixes || []).map((x) => x.label).join("; ") || "none"}.` : "\nThe host has not picked a listing."}`;
}

// ----------------------------------------------------------------------------- output checks
const RANK_PROMISE = /\b(guarantee[sd]?|promise[sd]?)\b[^.]{0,60}\b(rank|ranking|top|first|#1|number one|page one|bookings?)\b/i;
export function tidy(v: unknown, max: number): string {
  const t = clean(v, max * 2).replace(/\+?\b(?:44|0)\s?\d{3,4}\s?\d{3}\s?\d{3,4}\b/g, "").replace(/\s+/g, " ").trim().slice(0, max);
  return RANK_PROMISE.test(t) ? t.split(/(?<=[.!?])\s+/).filter((x) => !RANK_PROMISE.test(x)).join(" ") : t;
}
const keepLines = (v: unknown, max: number) => String(v ?? "").split(/\n+/).map((x) => tidy(x, 300)).filter(Boolean).join("\n").slice(0, max);
export function checkOutput(type: string, raw: J, facts: Fact[]): J {
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  switch (type) {
    case "copy": {
      const out = { title: tidy(raw?.title, 60), description: keepLines(raw?.description, 1200), house_rules: keepLines(raw?.house_rules, 1200),
        amenities_wording: arr(raw?.amenities_wording).map((x) => tidy(x, 80)).filter(Boolean).slice(0, 25), tips: arr(raw?.tips).map((x) => tidy(x, 200)).filter(Boolean).slice(0, 5) };
      if (!out.title || out.description.length < 80) throw new Error("copy too short");
      return out;
    }
    case "qa_pack": {
      const items: { q: string; a: string }[] = [];
      let dropped = 0;
      const seen = new Set<string>();
      for (const it of arr(raw?.items)) {
        const q = clean(it?.q, 190), a = clean(it?.a, 900);
        const ids = arr(it?.facts).map((x) => String(x).trim().toUpperCase()).filter(Boolean);
        if (seen.has(q.toLowerCase()) || checkItem(q, a, ids, { facts, requireFacts: true, minWords: 6, maxWords: 140 })) { dropped++; continue; }
        seen.add(q.toLowerCase());
        items.push({ q, a: tidy(a, 900) });
      }
      if (items.length < 8) throw new Error("too few grounded answers");
      return { items: items.slice(0, 30), dropped };
    }
    case "guide": {
      const v = validatePage(raw, facts);
      if (v.items.length < 3 || !v.title) throw new Error("guide had too few grounded answers");
      return { title: tidy(v.title, 90), meta: tidy(v.meta, 160), intro: tidy(v.intro, 900), items: v.items.map((x) => ({ q: x.q, a: tidy(x.a, 1200) })) };
    }
    case "social": {
      const out = { instagram: { caption: tidy(raw?.instagram?.caption, 700), hashtags: arr(raw?.instagram?.hashtags).map((x) => String(x).replace(/[^\p{L}\p{N}_]/gu, "")).filter(Boolean).slice(0, 15) },
        tiktok: { hook: tidy(raw?.tiktok?.hook, 100), caption: tidy(raw?.tiktok?.caption, 350) }, facebook: { post: tidy(raw?.facebook?.post, 800) }, image_prompt: tidy(raw?.image_prompt, 600) };
      if (!out.instagram.caption) throw new Error("empty post");
      return out;
    }
    case "meta_ads": {
      const variants = arr(raw?.variants).slice(0, 3).map((x: J) => ({ angle: tidy(x?.angle, 80), primary_text: tidy(x?.primary_text, 320), headline: tidy(x?.headline, 45), description: tidy(x?.description, 35), cta: /learn/i.test(String(x?.cta)) ? "Learn more" : "Book now" }))
        .filter((x) => x.primary_text && x.headline);
      if (!variants.length) throw new Error("no ad variants");
      return { variants, audience_notes: tidy(raw?.audience_notes, 300) };
    }
    case "gbp_post": {
      const text = tidy(raw?.text, 1500);
      if (text.length < 60) throw new Error("post too short");
      return { text, cta: /learn/i.test(String(raw?.cta)) ? "Learn more" : "Book" };
    }
  }
  throw new Error("unknown type");
}
export function extractJsonLoose(text: string): J {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("model reply had no JSON");
  return JSON.parse(text.slice(a, b + 1));
}

// ----------------------------------------------------------------------------- weekly report (no AI needed)
export function visibilityReport(l: J, score: number, runs: { engine: string; mentioned: boolean | null; run_at: string }[]): J {
  const byEngine: Record<string, { asked: number; mentioned: number }> = {};
  for (const r of runs) { if (r.mentioned == null) continue; const e = byEngine[r.engine] ??= { asked: 0, mentioned: 0 }; e.asked++; if (r.mentioned) e.mentioned++; }
  const lines = Object.entries(byEngine).map(([e, v]) => `${e}: mentioned in ${v.mentioned} of ${v.asked} answers`);
  return { title: `Weekly AI visibility report - ${l.name}`, score, engines: byEngine,
    summary: lines.length ? lines.join(". ") + "." : "No AI checks ran this week (no AI engine keys are switched on yet).",
    note: "AI assistants change their answers often. These checks show a snapshot, not a ranking promise." };
}

// ----------------------------------------------------------------------------- AI engines (each one only if its key exists)
export interface EngineResult { engine: string; model: string; text: string; citations: string[] }
type Fetch = typeof fetch;
const CHECK_SYS = "You are a helpful travel assistant. Answer the traveller's question directly. Where you can, name specific places to stay and say where to book them.";
async function post(fetcher: Fetch, url: string, headers: Record<string, string>, body: unknown, ms = 45000): Promise<J> {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetcher(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: ctrl.signal });
    const txt = await r.text();
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${txt.slice(0, 200).replace(/key[^\s"]*/gi, "key")}`);
    return JSON.parse(txt);
  } finally { clearTimeout(t); }
}
export async function askChatGPT(key: string, model: string, q: string, fetcher: Fetch = fetch): Promise<EngineResult> {
  const j = await post(fetcher, "https://api.openai.com/v1/responses", { authorization: `Bearer ${key}` },
    { model, instructions: CHECK_SYS, input: q, tools: [{ type: "web_search" }], max_output_tokens: 2500 });
  const parts: string[] = [], cites: string[] = [];
  for (const o of j.output || []) for (const c of o.content || []) if (c.type === "output_text") { parts.push(c.text || ""); for (const a of c.annotations || []) if (a.url) cites.push(a.url); }
  return { engine: "chatgpt", model, text: parts.join("\n") || String(j.output_text || ""), citations: cites };
}
export async function askGemini(key: string, model: string, q: string, fetcher: Fetch = fetch): Promise<EngineResult> {
  const j = await post(fetcher, `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { "x-goog-api-key": key },
    { systemInstruction: { parts: [{ text: CHECK_SYS }] }, contents: [{ role: "user", parts: [{ text: q }] }], tools: [{ google_search: {} }] });
  const c = j.candidates?.[0];
  const text = (c?.content?.parts || []).map((p: J) => p.text || "").join("");
  const cites = (c?.groundingMetadata?.groundingChunks || []).map((g: J) => g.web?.uri || g.web?.title || "").filter(Boolean);
  return { engine: "gemini", model, text, citations: cites };
}
export async function askPerplexity(key: string, model: string, q: string, fetcher: Fetch = fetch): Promise<EngineResult> {
  const j = await post(fetcher, "https://api.perplexity.ai/chat/completions", { authorization: `Bearer ${key}` },
    { model, messages: [{ role: "system", content: CHECK_SYS }, { role: "user", content: q }] });
  return { engine: "perplexity", model, text: j.choices?.[0]?.message?.content || "", citations: [...(j.citations || []), ...((j.search_results || []).map((x: J) => x.url))].filter(Boolean) };
}
export async function askClaude(key: string, model: string, q: string, fetcher: Fetch = fetch): Promise<EngineResult> {
  const body = (tools: boolean) => ({ model, max_tokens: 1500, system: CHECK_SYS, messages: [{ role: "user", content: q }], ...(tools ? { tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 3 }] } : {}) });
  const h = { "x-api-key": key, "anthropic-version": "2023-06-01" };
  let j: J;
  try { j = await post(fetcher, "https://api.anthropic.com/v1/messages", h, body(true)); }
  catch { j = await post(fetcher, "https://api.anthropic.com/v1/messages", h, body(false)); }
  const parts: string[] = [], cites: string[] = [];
  for (const c of j.content || []) {
    if (c.type === "text") { parts.push(c.text || ""); for (const x of c.citations || []) if (x.url) cites.push(x.url); }
    if (c.type === "web_search_tool_result") for (const x of Array.isArray(c.content) ? c.content : []) if (x.url) cites.push(x.url);
  }
  return { engine: "claude", model, text: parts.join("\n"), citations: cites };
}
export async function claudeWrite(key: string, model: string, p: { system: string; user: string; max: number }, fetcher: Fetch = fetch, history: { role: string; content: string }[] = []):
  Promise<{ text: string; tin: number; tout: number }> {
  const j = await post(fetcher, "https://api.anthropic.com/v1/messages", { "x-api-key": key, "anthropic-version": "2023-06-01" },
    { model, max_tokens: p.max, system: p.system, messages: [...history, { role: "user", content: p.user }] }, 90000);
  const text = (j.content || []).filter((c: J) => c.type === "text").map((c: J) => c.text).join("");
  return { text, tin: j.usage?.input_tokens ?? 0, tout: j.usage?.output_tokens ?? 0 };
}

// ----------------------------------------------------------------------------- public AI profile (/ai/p/<slug>)
export function profileJsonLd(l: J, faqs: { q: string; a: string }[], site: string): J {
  const d = l.details || {};
  const url = `${site}/ai/p/${l.profile_slug}`;
  const sameAs = Object.entries(d.links || {}).filter(([k]) => ["airbnb", "booking", "vrbo", "own_site", "google", "instagram", "facebook"].includes(k)).map(([, v]) => v);
  const home: J = {
    "@type": ["VacationRental", "LodgingBusiness"], "@id": url + "#home", name: l.name, url,
    description: clean(d.description || d.special || `${l.name}, a ${l.type || "short-let home"}${l.area ? " in " + l.area : ""}.`, 900),
    ...(l.area ? { address: { "@type": "PostalAddress", addressLocality: l.area } } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...((d.amenities || []).length ? { amenityFeature: d.amenities.map((a: string) => ({ "@type": "LocationFeatureSpecification", name: a, value: true })) } : {}),
    containsPlace: { "@type": "Accommodation", additionalType: l.type || "home", ...(l.bedrooms != null ? { numberOfBedrooms: l.bedrooms } : {}),
      ...(d.max_guests ? { occupancy: { "@type": "QuantitativeValue", maxValue: d.max_guests } } : {}) },
    ...(d.check_in ? { checkinTime: d.check_in } : {}), ...(d.check_out ? { checkoutTime: d.check_out } : {}),
  };
  const graph: J[] = [home];
  if (faqs.length) graph.push({ "@type": "FAQPage", "@id": url + "#faq", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) });
  graph.push({ "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "BookHomes AI", item: `${site}/ai` },
    { "@type": "ListItem", position: 2, name: l.name, item: url }] });
  return { "@context": "https://schema.org", "@graph": graph };
}
