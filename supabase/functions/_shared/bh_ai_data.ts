// BookHomes AI training data (29 Nov 2026): personal-data scrubber, listing feature snapshot, output text, provenance,
// learned-example few-shot block and fine-tuning JSONL. Pure: no Deno or npm imports, so scripts/test_ai_scrub.mjs runs it under Node.
// Rules (owner + UK GDPR, see docs/ai/DATA.md): store no emails, phone numbers, people's names, street addresses, postcodes,
// guest details, payment details or access codes. Keep town / area. Tag every record's provenance. Training exports leave out
// pure claude_generated text unless include_claude_outputs is set (Anthropic Commercial Terms: no training competing models).

// deno-lint-ignore no-explicit-any
type J = any;

export const SCRUB_VERSION = "s1";
export const NOTICE_VERSION = "2026-11-29";
export const NOTICE_TEXT = "We use your listing details and results, with personal details removed, to train and improve BookHomes AI. You can switch this off in Settings.";
export const PROVENANCE = ["customer_original", "customer_edited", "claude_generated", "engine_check_result"] as const;
export type Provenance = typeof PROVENANCE[number];
// Output types a customer can edit before approving (qa_pack and guide feed the public profile as structured items, so they are approve-only)
export const EDITABLE = ["copy", "social", "meta_ads", "gbp_post"];
export const TASK_LABEL: Record<string, string> = {
  listing: "listing description", copy: "optimised listing copy", qa_pack: "guest Q&A pack", social: "social media posts",
  meta_ads: "Meta ad set", gbp_post: "Google Business Profile post", guide: "guest guide page",
};

// ----------------------------------------------------------------------------- scrubber
const STOP = new Set(["the", "this", "that", "our", "your", "we", "you", "all", "everyone", "guests", "guest", "airbnb", "booking", "vrbo", "google", "here",
  "there", "home", "house", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "january", "february", "march", "april", "may",
  "june", "july", "august", "september", "october", "november", "december", "christmas", "easter", "it", "is", "a", "an", "and", "not", "sorry", "so", "very",
  "really", "happy", "glad", "delighted", "excited", "looking", "available", "british", "english", "local", "based", "hosting", "superhost", "new", "us", "me"]);
const EMAIL_STOP = new Set(["info", "hello", "hi", "contact", "admin", "bookings", "booking", "stay", "stays", "holiday", "holidays", "lets", "let", "home", "homes",
  "mail", "email", "office", "team", "enquiries", "enquiry", "reservations", "host", "hosts", "sales", "support", "the", "and", "uk", "ltd", "property", "properties", "rentals"]);
const NAME = "[A-Z][a-z'’-]+";
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isStop = (w: string) => STOP.has(w.toLowerCase().replace(/['’]s$/, ""));

export interface ScrubCtx { names?: (string | null | undefined)[]; home?: string | null }
/** Known personal names from the account (email local part, saved name), as single capitalised tokens. */
export function nameTokens(...src: (string | null | undefined)[]): string[] {
  const out = new Set<string>();
  for (const s of src) {
    const base = String(s ?? "").split("@")[0];
    for (const t of base.split(/[^A-Za-z'’-]+|[._-]/)) {
      const w = t.replace(/^['’-]+|['’-]+$/g, "");
      if (w.length >= 3 && !EMAIL_STOP.has(w.toLowerCase()) && !STOP.has(w.toLowerCase())) out.add(w[0].toUpperCase() + w.slice(1).toLowerCase());
    }
  }
  return [...out];
}

export function scrub(text: unknown, ctx: ScrubCtx = {}): string {
  let t = String(text ?? "");
  if (!t.trim()) return "";
  // contact details and links
  t = t.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]");
  t = t.replace(/\b(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi, "[link]");
  t = t.replace(/\b[a-z0-9-]{2,}\.(?:co\.uk|com|uk|net|org|io|me|info|biz|homes|holiday|rentals)(?:\/[^\s<>"')\]]*)?/gi,
    (m) => (/^(booking\.com|airbnb\.(?:com|co\.uk)|vrbo\.com|bookhomes\.co\.uk|google\.com)$/i.test(m) ? m : "[link]"));
  t = t.replace(/(^|[\s(])@[A-Za-z0-9_.]{2,30}\b/g, "$1[handle]");
  // payment details (before phones: card numbers are long digit runs)
  t = t.replace(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?\b/g, "[bank]");
  t = t.replace(/\b(?:\d[ -]?){12,18}\d\b/g, (m) => (m.replace(/\D/g, "").length >= 13 ? "[card]" : m));
  t = t.replace(/\b(sort code|account (?:number|no\.?)|acc(?:ount)? no\.?)\s*[:\-]?\s*[\d -]{6,12}\d/gi, "$1 [bank]");
  t = t.replace(/\b\d{2}-\d{2}-\d{2}\b/g, "[bank]");
  // phone numbers: + or leading 0, 10 to 13 digits
  t = t.replace(/(?:\+\d|\b0)[\d\s().-]{8,17}\d/g, (m) => { const n = m.replace(/\D/g, "").length; return n >= 10 && n <= 13 ? "[phone]" : m; });
  // access codes and passwords (key safes, door codes, wifi passwords)
  t = t.replace(/\b((?:wi-?fi|door|gate|key ?safe|lock ?box|alarm|entry|access)?\s?(?:code|pin|password|passcode|passwd|network key))\s*(?:is|:|=|-)\s*["“']?[^\s,;"”']{2,}["”']?/gi, "$1 [code]");
  t = t.replace(/\b((?:code|pin|password|passcode))\s+(?=[^\s,.;]*\d)[^\s,.;]{3,}/gi, "$1 [code]");
  // UK postcodes (full) and street addresses with a house number; flat / unit numbers
  t = t.replace(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/gi, (m) => (/\d/.test(m) ? "[postcode]" : m));
  t = t.replace(/\b(?:flat|apartment|apt|unit|suite)\s*\d+[a-z]?\b,?\s*/gi, "");
  t = t.replace(new RegExp(`\\b\\d{1,4}[a-zA-Z]?,?\\s+(?:${NAME}\\s+){1,3}(?:Road|Rd|Street|St|Lane|Ln|Avenue|Ave|Close|Drive|Dr|Way|Court|Ct|Crescent|Cres|Place|Pl|Terrace|Grove|Gardens|Square|Sq|Hill|Row|Mews|Walk|Parade|View|Park|Rise|Green|Boulevard|Wharf|Quay|Croft|Fold|Brow|Bank|Vale)\\b\\.?`, "g"), "[street]");
  // the home's own name
  const home = String(ctx.home ?? "").trim();
  if (home.length >= 4) {
    const parts = [home, home.split(/[,|(:]| - /)[0].trim()].filter((x, i, a) => x.length >= 4 && a.indexOf(x) === i).sort((a, b) => b.length - a.length);
    for (const p of parts) t = t.replace(new RegExp(`(?<![\\w])${esc(p)}(?![\\w])`, "gi"), "[home]");
  }
  // people's names: known account names, titles, introductions and sign-offs, "Sarah's Cottage"
  for (const n of nameTokens(...(ctx.names || []))) t = t.replace(new RegExp(`\\b${esc(n)}\\b`, "g"), "[name]");
  t = t.replace(new RegExp(`\\b(?:Mr|Mrs|Ms|Miss|Mx|Dr|Prof)\\.?\\s+${NAME}(?:\\s+${NAME})?`, "g"), "[name]");
  const ci = (p: string) => `[${p[0].toUpperCase()}${p[0]}]${esc(p.slice(1))}`;
  const intro = "(" + ["my name is", "my name's", "i'm", "i am", "hosted by", "your hosts are", "your host is", "your hosts,", "your host,", "your hosts", "your host",
    "ask for", "speak to", "signed", "love from", "thanks,", "thank you,", "cheers,", "regards,", "best wishes,", "kind regards,", "best,"].map((p) => (p.startsWith("i") ? `[Ii]${esc(p.slice(1))}` : ci(p))).join("|") + ")";
  t = t.replace(new RegExp(`\\b${intro}\\s+(${NAME})(?:\\s+(${NAME}))?(?:\\s+(?:and|&)\\s+(${NAME}))?`, "g"), (m, lead, a, b, c) => {
    if (isStop(a)) return m;
    let out = `${lead} [name]`;
    if (b && isStop(b)) out += ` ${b}`;
    if (c) out += isStop(c) ? ` and ${c}` : " and [name]";
    return out;
  });
  t = t.replace(/(^|\n)\s*[-\u2013\u2014~]\s*([A-Z][a-z'’-]+)(?:\s+(?:and|&)\s+([A-Z][a-z'’-]+))?\s*(?=\n|$)/g, (m, nl, a) => (isStop(a) ? m : `${nl}- [name]`));
  const HOMEW = ["cottage", "house", "home", "place", "flat", "apartment", "lodge", "cabin", "retreat", "barn", "villa", "studio", "den", "nest", "hideaway", "pad", "annexe", "bungalow"]
    .map((w) => `[${w[0].toUpperCase()}${w[0]}]${w.slice(1)}`).join("|");
  t = t.replace(new RegExp(`\\b([A-Z][a-z]+)['’]s\\s+(?=(?:${HOMEW})\\b)`, "g"), (m, a) => (isStop(a) ? m : "[name]'s "));
  // leftover long numbers (booking refs, account numbers)
  t = t.replace(/\b\d{7,}\b/g, "[number]");
  return t.replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
/** Town or area only: drops street, house number and postcode parts. */
export function areaOf(area: unknown): string | null {
  const s = scrub(area).replace(/\[[a-z]+\]/g, "").split(",").map((x) => x.trim()).filter((x) => x && /[a-z]/i.test(x));
  const out = s.slice(-2).join(", ").slice(0, 80);
  return out || null;
}
/** Does the text still contain something that looks like personal data? (belt and braces before storing) */
export function looksPersonal(t: string): boolean {
  return /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(t) || /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i.test(t) ||
    /(?:\+\d|\b0)\d(?:[\s.-]?\d){8,11}\b/.test(t) || /\b(?:\d[ -]?){12,18}\d\b/.test(t);
}

// ----------------------------------------------------------------------------- listing features (structured, no identifiers)
const TIME = /^\d{1,2}([:.]\d{2})?\s*(am|pm)?$/i;
export function features(l: J, ctx: ScrubCtx = {}): J {
  const d = l?.details || {};
  const sc = l?.score_detail;
  const items: Record<string, number> = {};
  for (const i of sc?.items || []) items[i.key] = i.got;
  return {
    platform: l?.platform || "other", property_type: l?.type || null, bedrooms: l?.bedrooms ?? null, max_guests: d.max_guests ?? null,
    amenities: (d.amenities || []).map((a: string) => scrub(a, ctx).toLowerCase()).filter((a: string) => a && !/\[[a-z]+\]/.test(a)).slice(0, 40),
    best_for: (d.best_for || []).slice(0, 10),
    nearby: (d.nearby || []).map((n: J) => scrub(n?.name, ctx)).filter((n: string) => n && !/\[[a-z]+\]/.test(n)).slice(0, 12),
    has_house_rules: !!d.house_rules, check_in: TIME.test(String(d.check_in || "").trim()) ? String(d.check_in).trim() : null,
    check_out: TIME.test(String(d.check_out || "").trim()) ? String(d.check_out).trim() : null,
    link_platforms: Object.keys(d.links || {}).sort(), description_chars: String(d.description || "").length,
    has_special: !!d.special, has_parking: !!d.parking, has_transport: !!d.transport,
    score: l?.score ?? null, score_items: items, profile_live: l?.profile_status === "live",
  };
}

// ----------------------------------------------------------------------------- output text (same as the app's Copy text)
export function outputText(type: string, c: J): string {
  c = c || {};
  const L = (a: J) => (Array.isArray(a) ? a : []);
  switch (type) {
    case "copy": return `Title: ${c.title || ""}\n\n${c.description || ""}\n\nHouse rules:\n${c.house_rules || ""}\n\nAmenities:\n${L(c.amenities_wording).map((x: string) => "- " + x).join("\n")}` +
      (L(c.tips).length ? "\n\nTips:\n" + L(c.tips).map((x: string) => "- " + x).join("\n") : "");
    case "qa_pack": return L(c.items).map((x: J, i: number) => `${i + 1}. ${x.q}\n${x.a}`).join("\n\n");
    case "guide": return `${c.title || ""}\n\n${c.intro || ""}\n\n${L(c.items).map((x: J) => `${x.q}\n${x.a}`).join("\n\n")}`;
    case "social": return `Instagram:\n${c.instagram?.caption || ""}\n${L(c.instagram?.hashtags).map((t: string) => "#" + t).join(" ")}\n\nTikTok:\n${c.tiktok?.hook || ""}\n${c.tiktok?.caption || ""}\n\nFacebook:\n${c.facebook?.post || ""}\n\nImage prompt:\n${c.image_prompt || ""}`;
    case "meta_ads": return L(c.variants).map((v: J, i: number) => `Variant ${i + 1}${v.angle ? ` (${v.angle})` : ""}\nPrimary text: ${v.primary_text}\nHeadline: ${v.headline}\nDescription: ${v.description || ""}\nButton: ${v.cta}`).join("\n\n") +
      (c.audience_notes ? `\n\nAudience: ${c.audience_notes}` : "");
    case "gbp_post": return `${c.text || ""}\n\nButton: ${c.cta || "Book"}`;
    case "report": return `${c.title || ""}\n\nScore: ${c.score}/100\n${c.summary || ""}`;
  }
  return JSON.stringify(c);
}
const normText = (s: string) => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
/** Edited only if the customer really changed the words (whitespace and case do not count). */
export function wasEdited(original: string, final: string): boolean { return normText(original) !== normText(final); }
/** Share of words changed, 0 to 1 (cheap: multiset difference of words). */
export function editRatio(a: string, b: string): number {
  const wa = normText(a).split(" ").filter(Boolean), wb = normText(b).split(" ").filter(Boolean);
  if (!wa.length && !wb.length) return 0;
  const m = new Map<string, number>();
  for (const w of wa) m.set(w, (m.get(w) || 0) + 1);
  let same = 0;
  for (const w of wb) { const n = m.get(w) || 0; if (n) { same++; m.set(w, n - 1); } }
  return Math.round((1 - same / Math.max(wa.length, wb.length)) * 1000) / 1000;
}

// ----------------------------------------------------------------------------- training export (fine-tuning chat format)
export const TRAIN_SYSTEM = "You are BookHomes AI. You write clear, factual short-let listing content that helps guests, search engines and AI assistants understand a home. Use only the facts given. Never invent amenities, distances, reviews or ratings. Never promise rankings. British English, plain hyphens, no phone numbers or street addresses.";
export function promptFromFeatures(task: string, area: string | null, f: J): string {
  f = f || {};
  const beds = f.bedrooms != null ? (f.bedrooms === 0 ? "studio" : `${f.bedrooms}-bedroom`) : "";
  const lines = [`Task: write the ${TASK_LABEL[task] || task}.`, `Home: ${[beds, f.property_type || "short-let home"].filter(Boolean).join(" ")}${area ? ` in ${area}` : ""}${f.max_guests ? `, sleeps ${f.max_guests}` : ""}.`];
  if ((f.amenities || []).length) lines.push(`Amenities: ${f.amenities.join(", ")}.`);
  if ((f.best_for || []).length) lines.push(`Good for: ${f.best_for.join(", ")}.`);
  if ((f.nearby || []).length) lines.push(`Nearby: ${f.nearby.join(", ")}.`);
  if (f.check_in || f.check_out) lines.push(`Check-in ${f.check_in || "-"}, check-out ${f.check_out || "-"}.`);
  return lines.join("\n");
}
export interface ExportOpts { include_claude_outputs?: boolean; format?: "chat" | "raw" }
/** One JSONL line, or null when the row must be left out of a training file. */
export function exportLine(r: J, o: ExportOpts = {}): string | null {
  const claudeOk = o.include_claude_outputs === true;
  if (r.withdrawn) return null;
  if (r.provenance === "claude_generated" && !claudeOk && o.format !== "raw") return null;
  if ((o.format || "chat") === "chat") {
    if (r.task_type === "check_outcome" || !r.after_text || String(r.after_text).length < 40) return null;
    return JSON.stringify({ messages: [
      { role: "system", content: TRAIN_SYSTEM },
      { role: "user", content: promptFromFeatures(r.task_type, r.area, r.features) },
      { role: "assistant", content: r.after_text },
    ], metadata: { provenance: r.provenance, task_type: r.task_type, outcome: r.outcome || {} } });
  }
  // raw: every record; text fields only where allowed
  const textOk = claudeOk || r.provenance === "customer_original";
  const editedOk = claudeOk || r.provenance === "customer_edited";
  return JSON.stringify({ id: Number(r.id), account_hash: r.account_hash, listing_hash: r.listing_hash, area: r.area, property_type: r.property_type, bedrooms: r.bedrooms,
    task_type: r.task_type, provenance: r.provenance, features: r.features, outcome: r.outcome, created_at: r.created_at,
    // before_text of a customer_edited row is the Claude draft: only with include_claude_outputs
    before_text: textOk && r.provenance !== "customer_edited" ? r.before_text ?? null : claudeOk ? r.before_text ?? null : null,
    after_text: textOk || editedOk ? r.after_text ?? null : null });
}

// ----------------------------------------------------------------------------- learned examples -> few-shot block for the writer
export function fewShotBlock(rows: { text: string; area?: string | null; property_type?: string | null; bedrooms?: number | null }[], max = 2800): string {
  const out: string[] = [];
  let used = 0;
  for (const r of rows) {
    const t = String(r.text || "").replace(/\[(?:name|email|phone|link|handle|postcode|street|code|bank|card|number)\]\s*/g, "").trim().slice(0, 700);
    if (t.length < 60 || used + t.length > max) continue;
    used += t.length;
    out.push(`<example home="${[r.bedrooms != null ? r.bedrooms + "-bedroom" : "", r.property_type || "home", r.area ? "in " + r.area : ""].filter(Boolean).join(" ")}">\n${t}\n</example>`);
  }
  if (!out.length) return "";
  return `\n\nExamples of wording that worked well for similar homes (anonymised). Use them for structure, tone and level of detail only. Do NOT copy their facts, places or sentences, and never write placeholders like [home]. Every fact must still come from the numbered facts above.\n${out.join("\n")}`;
}
