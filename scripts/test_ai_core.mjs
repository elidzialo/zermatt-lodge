// Tests for supabase/functions/_shared/bh_ai_core.ts (no network: fetch is mocked).
// Run: node --experimental-strip-types scripts/test_ai_core.mjs
import assert from "node:assert/strict";
import * as A from "../supabase/functions/_shared/bh_ai_core.ts";

const raw = { name: "Seaview Cottage – Whitby", area: "Whitby", type: "Cottage", bedrooms: "3", url: "https://www.airbnb.co.uk/rooms/123456789?check_in=2026-12-01&adults=2",
  details: { description: "A cosy cottage. Call 07700 900123", max_guests: 6, amenities: "wifi, parking, garden", best_for: ["families", "nope"],
    nearby: [{ name: "Whitby Abbey", how: "10 minute walk" }], links: { own_site: "seaviewwhitby.co.uk" } } };
const l = A.cleanListing(raw);
assert.equal(l.platform, "airbnb");
assert.equal(l.url, "https://www.airbnb.co.uk/rooms/123456789");
assert.equal(l.details.links.airbnb, l.url);
assert.equal(l.details.links.own_site, "https://seaviewwhitby.co.uk/");
assert(!/–/.test(l.name), "no long dashes");
assert.deepEqual(l.details.best_for, ["families"]);
assert.equal(l.bedrooms, 3);
const sc = A.scoreListing(l);
assert(sc.score > 0 && sc.score < 100 && sc.fixes.length === 5, "score " + sc.score);
assert.equal(sc.items.reduce((n, i) => n + i.points, 0), 100, "points add to 100");
const qs = A.guestQuestions(l, 6);
assert(qs.length >= 4 && qs.every((q) => q.includes("Whitby")));
const m1 = A.detectMention("You could try Seaview Cottage in Whitby, a 3-bed home.", [], l);
assert(m1.mentioned && /Seaview/.test(m1.excerpt));
assert(A.detectMention("See this one", ["https://www.airbnb.com/rooms/123456789"], l).mentioned, "citation match by room id");
assert(A.detectMention("Visit seaviewwhitby.co.uk for more", [], l).mentioned, "own domain");
assert(!A.detectMention("Try the Royal Hotel in Whitby.", ["https://example.com"], l).mentioned);
const facts = A.factsFor(l);
assert(facts.length >= 5 && facts[0].id === "F1");
assert.equal(A.tidy("We guarantee a top ranking on Google. Lovely home.", 200), "Lovely home.");
assert(!/07700/.test(A.tidy("Ring 07700 900123 now", 100)));
const ads = A.checkOutput("meta_ads", { variants: [{ primary_text: "Stay by the sea — book now", headline: "Seaview Cottage", cta: "Book" }] }, facts);
assert.equal(ads.variants.length, 1); assert(!/—/.test(ads.variants[0].primary_text));
const qa = A.checkOutput("qa_pack", { items: Array.from({ length: 10 }, (_, i) => ({ q: `Question number ${i} about the home?`, a: "Yes, the home has wifi and parking for guests.", facts: ["F3"] })) }, facts);
assert.equal(qa.items.length, 10);
assert.throws(() => A.checkOutput("qa_pack", { items: [{ q: "Is there a pool here?", a: "Yes there is a heated pool.", facts: [] }] }, facts));
const ld = A.profileJsonLd({ ...l, profile_slug: "seaview-cottage-whitby" }, [{ q: "Wifi?", a: "Yes." }], "https://bookhomes.co.uk");
assert(ld["@graph"][0].sameAs.length === 2 && ld["@graph"][1]["@type"] === "FAQPage");
assert(!JSON.stringify(ld).includes("aggregateRating"));
// engines with a mocked fetch
const fake = (body) => async () => ({ ok: true, status: 200, text: async () => JSON.stringify(body) });
const g = await A.askGemini("k", "m", "q", fake({ candidates: [{ content: { parts: [{ text: "Seaview Cottage" }] }, groundingMetadata: { groundingChunks: [{ web: { uri: "https://x.y" } }] } }] }));
assert.equal(g.text, "Seaview Cottage"); assert.equal(g.citations[0], "https://x.y");
const o = await A.askChatGPT("k", "m", "q", fake({ output: [{ type: "message", content: [{ type: "output_text", text: "hi", annotations: [{ url: "https://a.b" }] }] }] }));
assert.equal(o.text, "hi");
const p = await A.askPerplexity("k", "m", "q", fake({ choices: [{ message: { content: "yo" } }], citations: ["https://c.d"] }));
assert.equal(p.citations[0], "https://c.d");
for (const t of Object.keys(A.COSTS)) if (t !== "copy" || true) assert(A.promptFor(t, l, facts).user.includes("F1"));
console.log("ai core tests passed; sample score", sc.score);
