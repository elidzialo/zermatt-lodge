// Tests for BookHomes Boost: supabase/functions/_shared/bh_boost_core.ts and bh_keywords.ts (no network: fetch is mocked).
// Run: node --experimental-strip-types scripts/test_boost_core.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import * as K from "../supabase/functions/_shared/bh_boost_core.ts";
import { research } from "../supabase/functions/_shared/bh_keywords.ts";

// packages: the one config, mirrored in the build cache
const cache = JSON.parse(fs.readFileSync(new URL("../data/boost-packages.json", import.meta.url)));
assert.deepEqual(cache.packages, K.publicPackages(), "data/boost-packages.json matches BOOST_PACKAGES");
assert.equal(K.BOOST_PACKAGES.boost30.price_pence, 9000); assert.equal(K.BOOST_PACKAGES.boost90.price_pence, 24000);
assert.equal(K.BOOST_PACKAGES.boost90.save_pence, 3 * 9000 - 24000);
assert(K.publicPackages().every((p) => !("stripe_price" in p)));
assert(K.isBoost("boost30") && !K.isBoost("mini"));

// settings
const s = K.cleanSettings({ targets: ["Family House Liverpool", "family house liverpool", "ab"], excludes: ["Student"], audiences: ["families", "nope", "kosher"], tone: "bad", prompt: "Focus on Christmas – vans", picked: ["a b"] });
assert.deepEqual(s.targets, ["family house liverpool", "ab"]); assert.deepEqual(s.excludes, ["student"]);
assert.deepEqual(s.audiences, ["families", "kosher"]); assert.equal(s.tone, "friendly"); assert(!/–/.test(s.prompt));

// scoring, dedupe, excludes, safety
const ctx = { area: "Anfield", city: "Liverpool", nearby: ["Stanley Park"], audiences: ["families"], targets: ["family house liverpool"], excludes: ["student"] };
const out = K.scoreKeywords([
  { q: "family house liverpool", sources: ["autocomplete"] }, { q: "Family houses Liverpool", sources: ["ai"] },
  { q: "student accommodation liverpool", sources: ["autocomplete"] }, { q: "synagogue liverpool", sources: ["ai"] },
  { q: "kosher accommodation liverpool", sources: ["ai"] }, { q: "where to park near stanley park?", sources: ["ai"] },
  { q: "liverpool jobs", sources: ["autocomplete"] }, { q: "things to do in anfield with kids", sources: ["autocomplete"] }, { q: "weather", sources: ["ai"] },
], ctx);
const qs = out.map((x) => x.q);
assert(qs.includes("family house liverpool")); assert(!qs.includes("family houses liverpool"), "deduped");
assert(out.find((x) => x.q === "family house liverpool").sources.length === 2 && out[0].target);
assert(!qs.some((q) => /student|synagogue|jobs|kosher/.test(q)), "excludes, community safety, junk, kosher only when ticked");
assert(out.find((x) => x.q.startsWith("where to park")).kind === "question");
assert(!qs.includes("weather"), "irrelevant dropped");

// drip
const d0 = new Date("2026-12-01T09:00:00Z").getTime();
assert.equal(K.dripTarget(30, 30, null, d0), 0);
assert.equal(K.dripTarget(30, 30, "2026-12-01T08:00:00Z", d0), 1);
assert.equal(K.dripTarget(90, 90, "2026-12-01T08:00:00Z", d0 + 9.5 * 86400000), 10);
assert.equal(K.dripTarget(30, 30, "2026-11-01T08:00:00Z", d0), 30);

// area facts
const areas = JSON.parse(fs.readFileSync(new URL("../data/focus-areas.json", import.meta.url))).areas;
const a = K.matchArea(areas, { city: "Liverpool", area: "Anfield" });
assert(a && a.slug === "liverpool");
const af = K.areaFacts(a, 9);
assert(af.length > 2 && af[0].id === "F9" && af.every((f) => f.source === "area" && !/[–—]/.test(f.text)));
assert.equal(K.promptFact(K.cleanSettings({ prompt: "Vans welcome" }), 3)[0].id, "F3");

// parsers
assert.equal(K.parseLines("1. Where to stay in Liverpool?\n- **Parking near Anfield**\n").length, 2);
assert.deepEqual(K.parseLines('["a b c", "d e f"]'), ["a b c", "d e f"]);
assert.equal(K.parseDataForSeo({ tasks: [{ result: [{ items: [{ keyword: "x y", keyword_info: { search_volume: 90, competition: 0.2 } }, { type: "people_also_ask", items: [{ title: "Is it safe?" }] }] }] }] }).length, 2);
assert.equal(K.parseSerpApi({ related_questions: [{ question: "q?" }], related_searches: [{ query: "r" }], related_queries: { top: [{ query: "t" }] } }).length, 3);
assert.equal(K.parseBing({ d: [{ Query: "a", Impressions: 10 }] })[0].volume, 10);

// plan prompt carries the host's choices and the duplicate rule
const pp = K.boostPlanPrompt({ listingTitle: "Zermatt Lodge", area: "Liverpool", city: "Liverpool", type: "house", facts: af, keywords: ["a"], existing: [], posts: 30, settings: s });
assert(/DIFFERENT search intent/.test(pp.user) && /student/.test(pp.user) && /Christmas/.test(pp.user) && /"kind"/.test(pp.user));
assert(K.hitsExclude("Student lets near the uni", s) && !K.hitsExclude("Family stays", s));

// research(): zero optional keys -> autocomplete + site data, and it says which sources were used
const listing = { title: "Zermatt Lodge", area: "Liverpool", city: "Liverpool", property_type: "house", bedrooms: 4, max_guests: 7, amenities: ["parking", "wifi"] };
const fake = async (url) => {
  const u = String(url);
  if (u.includes("suggestqueries")) { const q = new URL(u).searchParams.get("q"); return new Response(JSON.stringify([q, [q + " with parking", q + " for families"]]), { status: 200 }); }
  throw new Error("unexpected " + u);
};
const r0 = await research(listing, s, [], a, {}, fake, { delayMs: 0 });
const used0 = r0.sources.filter((x) => x.used).map((x) => x.id);
assert(used0.includes("autocomplete") && used0.includes("site") && !used0.includes("ai"));
assert(r0.sources.find((x) => x.id === "provider" && /skipped/.test(x.note)) && r0.sources.find((x) => x.id === "search_console"));
assert(r0.keywords.length > 5 && r0.keywords.every((k) => !/student/.test(k.q)));

// with Claude (mocked) and SerpApi (mocked)
const fake2 = async (url, init) => {
  const u = String(url);
  if (u.includes("suggestqueries")) return new Response("[]", { status: 503 });
  if (u.includes("api.anthropic.com")) {
    const body = JSON.parse(init.body);
    const text = body.tools ? "Is Anfield safe for families?\nWhere can I park near Anfield on match day?" : JSON.stringify(["family house liverpool with garden", "liverpool christmas markets 2026", "where to stay near anfield"]);
    return new Response(JSON.stringify({ content: [{ type: "text", text }], usage: { input_tokens: 10, output_tokens: 10 } }), { status: 200 });
  }
  if (u.includes("serpapi.com") && u.includes("google_trends")) return new Response(JSON.stringify({ related_queries: { rising: [{ query: "liverpool christmas lights" }] } }), { status: 200 });
  if (u.includes("serpapi.com")) return new Response(JSON.stringify({ related_questions: [{ question: "How far is Anfield from Liverpool city centre?" }] }), { status: 200 });
  throw new Error("unexpected " + u);
};
const r1 = await research(listing, s, [], a, { anthropic: "k", provider: "serpapi", providerKey: "x" }, fake2, { delayMs: 0 });
const used1 = r1.sources.filter((x) => x.used).map((x) => x.id);
assert(used1.includes("ai") && used1.includes("provider") && used1.includes("trends") && !used1.includes("autocomplete"), JSON.stringify(r1.sources));
assert(r1.keywords.some((k) => /park near anfield/.test(k.q)));
// cross-listing dedupe: keywords another listing in the town already covers go to the back, unless the host chose them
{
  const kws = ["family house liverpool", "where to stay grand national", "parking near anfield", "things to do liverpool christmas", "quiet street liverpool"];
  const taken = new Set([K.dedupeKey("Where to stay for the Grand National"), K.dedupeKey("parking near Anfield")]);
  const bs = K.cleanSettings({ targets: ["parking near anfield"] });
  assert.deepEqual(K.crossListingFilter(kws, new Set(), bs, 2), kws, "no taken keys: unchanged");
  assert.deepEqual(K.crossListingFilter(kws, taken, bs, 2), ["family house liverpool", "parking near anfield", "things to do liverpool christmas", "quiet street liverpool"], "taken dropped, host target kept");
  const short = K.crossListingFilter(kws, taken, bs, 3);
  assert.equal(short.length, kws.length, "too few left: taken ones come back"); assert.equal(short[short.length - 1], "where to stay grand national", "taken ones last");
}
// tracking caps and the admin Boost summary (FREEAI orders count 0, not the list price)
{
  assert(["view", "click", "enquiry", "booking"].every((e) => K.TRACK_CAPS[e] > 0));
  const rows = [
    { package: "boost30", status: "admin_review", paid_at: "x", amount_paid_pence: 9000, price_pence: 9000, live: 0, cost_usd: 0.5 },
    { package: "boost90", status: "paid", paid_at: "x", amount_paid_pence: 0, price_pence: 24000, live: 3, cost_usd: 1.25 },
    { package: "boost30", status: "checkout", paid_at: null, amount_paid_pence: 0, price_pence: 9000, live: 0 },
    { package: "boost30", status: "refunded", paid_at: "x", amount_paid_pence: 0, price_pence: 9000, live: 0 },
    { package: "mini", status: "paid", paid_at: "x", amount_paid_pence: 3000, price_pence: 3000, live: 2 },
  ];
  const sm = K.boostAdminSummary(rows, { views: "12", clicks: 3 });
  assert.equal(sm.orders, 2); assert.equal(sm.free, 1); assert.equal(sm.paying, 1);
  assert.equal(sm.revenue_pence, 9000, "free order adds 0, refunded and legacy excluded");
  assert.equal(sm.posts_live, 3); assert.equal(sm.to_approve, 1); assert.equal(sm.awaiting_payment, 1);
  assert.equal(sm.ai_cost_usd, 1.75); assert.deepEqual(sm.by_package.boost90, { orders: 1, revenue_pence: 0 });
  assert.deepEqual(sm.results_30d, { views: 12, clicks: 3, enquiries: 0, bookings: 0 });
  assert.equal(K.boostAdminSummary([]).revenue_pence, 0);
}
console.log("boost core: all tests passed", r0.keywords.length, r1.keywords.length);
