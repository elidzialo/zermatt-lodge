// Tests for supabase/functions/_shared/bh_seo_core.ts (no network: fetch is mocked).
// Run: node --experimental-strip-types scripts/test_seo_core.mjs
import assert from "node:assert/strict";
import * as C from "../supabase/functions/_shared/bh_seo_core.ts";

const listing = { title: "Zermatt Lodge", area: "Liverpool", city: "Liverpool", property_type: "house", bedrooms: 4, beds: 4, baths: 2, max_guests: 7,
  amenities: ["wifi", "parking", "pool_table"], check_in_time: "15:00", check_out_time: "11:00", min_nights: 2, cancellation_policy: "moderate",
  pets_allowed: false, house_rules: "No parties. 12 Example Road L1 2AB is private.", description: "Big house – games room.",
  kosher: { shul_name: "X", eruv: true, kitchen: false }, business: { desk: false, wifi_mbps: 60 } };
const answers = { special: "Games room with a pool table", nearby: [{ name: "Sefton Park", how: "about 10 minutes by car" }], guests: ["families", "contractors"], parking: "Driveway for 2 cars" };
const facts = C.buildFacts(listing, answers);
const ft = C.factsText(facts);
assert(!/Example Road/.test(ft) && !/L1 2AB/.test(ft), "address scrubbed");
assert(!/–/.test(ft), "dashes replaced");
assert(!/shul|eruv/i.test(ft), "community keys never used");
assert(/60 Mbps/.test(ft));
assert(!C.hasKosherFact(facts));
const seeds = C.keywordSeeds(listing, answers);
assert(seeds.includes("house liverpool") && seeds.includes("stay near sefton park") && seeds.some((s) => s.includes("contractor")));

// autocomplete: ok, then blocked
const okFetch = async (url) => ({ ok: true, text: async () => JSON.stringify([decodeURIComponent(url.split("q=")[1]), ["house liverpool to rent", "house liverpool airbnb"]]) });
let ks = await C.autocomplete(seeds.slice(0, 3), okFetch, 0);
assert.equal(ks.source, "autocomplete"); assert.equal(ks.suggestions.length, 2);
const badFetch = async () => ({ ok: false, status: 403, text: async () => "no" });
ks = await C.autocomplete(seeds, badFetch, 0);
assert.equal(ks.source, "llm"); assert(/AI model/.test(ks.note));

const longA = (s) => (s + " ").repeat(1) + "This home is a house in Liverpool with four bedrooms and room for families who want space to relax together after a day out. ".repeat(5);
const F = (n) => facts[n].id;
assert.equal(C.checkItem("Is there parking?", longA("Yes, a driveway for 2 cars."), [F(0)], { facts, requireFacts: true }), "");
assert.match(C.checkItem("Is there parking?", longA("Yes, 5 minutes from the station."), [F(0)], { facts, requireFacts: true }), /number not in the facts/);
assert.match(C.checkItem("Price?", longA("It costs £99 a night."), [F(0)], { facts, requireFacts: true }), /number not in the facts/);
assert.match(C.checkItem("Where?", longA("At 12 Example Road."), [F(0)], { facts, requireFacts: true }), /address/);
assert.match(C.checkItem("Shul?", longA("The synagogue is close."), [F(0)], { facts, requireFacts: true }), /community/);
assert.equal(C.checkItem("Is it kosher?", longA("We cannot say. Contact the local community or kashrut authority directly for shul, mikvah and service details."), [F(0)], { facts, requireFacts: true }).startsWith("kosher"), true);
assert.match(C.checkItem("Good?", longA("Guaranteed number one."), [F(0)], { facts, requireFacts: true }), /claim/);
assert.match(C.checkItem("Question?", longA("ok"), ["F999"], { facts, requireFacts: true }), /real fact/);
assert.match(C.checkItem("Question?", "Too short.", [F(0)], { facts, requireFacts: true }), /length/);

// Claude call mocked + page validation
const mockClaude = async (url, init) => {
  assert.equal(url, "https://api.anthropic.com/v1/messages");
  const b = JSON.parse(init.body); assert.equal(b.model, "claude-sonnet-5-5");
  const page = { title: "Parking and arrival at Zermatt Lodge", meta_description: "Parking – arrival.", intro: "What to expect when you arrive.",
    items: [{ q: "Is there parking?", a: longA("Yes, there is a driveway for 2 cars."), facts: ["F1"] }, { q: "Bad one?", a: longA("Rated 5 stars by guests."), facts: ["F1"] }] };
  return { ok: true, text: async () => JSON.stringify({ content: [{ type: "text", text: "Here:\n" + JSON.stringify(page) }], usage: { input_tokens: 3000, output_tokens: 1500 } }) };
};
const r = await C.claude("test-key", "claude-sonnet-5-5", "s", "u", 2000, mockClaude);
const v = C.validatePage(C.extractJson(r.text), facts);
assert.equal(v.items.length, 1); assert.equal(v.dropped.length, 1); assert.equal(v.meta, "Parking - arrival.");
assert(Math.abs(C.costUsd(r.usage, C.DEFAULT_SETTINGS) - 0.0315) < 1e-9);
const taken = new Set(["parking"]); assert.equal(C.topicSlug("Parking", taken), "parking-2");
const s = C.mergeSettings({ mini: { price_pence: 2500 } }); assert.equal(s.mini.price_pence, 2500); assert.equal(s.max.pages, 30);
const pp = C.planPrompt({ listingTitle: "Z", area: "A", city: "C", type: "house", facts, keywords: [], existing: [], pages: 5, llmKeywords: true });
assert(/candidate_queries/.test(pp.user) && !/[–—]/.test(pp.system + pp.user));
// Dates must come from the facts (AGENT 1, 30 Nov 2026)
{
  const ef = [...facts, { id: "F900", label: "Event", text: "Randox Grand National Festival: 8 April 2027 to 10 April 2027, Aintree Racecourse." }];
  assert.deepEqual(C.ungroundedDates("The Grand National runs from 8 April to 10 April 2027.", C.factsText(ef)), []);
  assert.deepEqual(C.ungroundedDates("It is in April 2027, and on April 8th too.", C.factsText(ef)), []);
  assert.deepEqual(C.ungroundedDates("The race is on 12 April 2027.", C.factsText(ef)), ["12 april"]);
  assert.deepEqual(C.ungroundedDates("Come at Easter or in the summer, any Saturday.", C.factsText(ef)), []);
  assert.match(C.checkItem("When is it?", longA("The Grand National is on 12th April."), ["F900"], { facts: ef, requireFacts: true }), /date not in the facts/);
  assert.equal(C.checkItem("When is it?", longA("The Grand National runs from 8 April 2027, check the organiser."), ["F900"], { facts: ef, requireFacts: true }), "");
  const vp = C.validatePage({ title: "The number one house in Liverpool", meta_description: "Open from 3 January 2027.", intro: "A guide.", items: [] }, ef);
  assert.equal(vp.title, ""); assert.equal(vp.meta, ""); assert.equal(vp.intro, "A guide.");
}
console.log("bh_seo_core: all tests passed");

// AGENT 1, 27 Dec run 48: invented in-home features are dropped (facts above list wifi, free parking, a pool table, games room)
{
  // 28 Dec run 50: worded travel times are checked like digits; other number words are not.
  { const tf = "Alder Hey: 20 minute drive. Sefton Park: 10 minute walk.";
    assert.deepEqual(C.ungroundedNumbers("It is two minutes from Alder Hey.", tf), ["2min"]);
    assert.deepEqual(C.ungroundedNumbers("Alder Hey is about a twenty minute drive and Sefton Park a ten-minute walk.", tf), []);
    assert.deepEqual(C.ungroundedNumbers("Sleeps two guests and it is one of the quieter roads.", tf), []); }
  assert.deepEqual(C.ungroundedFeatures("Relax in the hot tub after a day out.", ft), ["hot tub"]);
  assert.deepEqual(C.ungroundedFeatures("The games room has a pool table for rainy evenings.", ft), []);
  assert.deepEqual(C.ungroundedFeatures("The listing does not mention a hot tub, so ask the host.", ft), []);
  assert.deepEqual(C.ungroundedFeatures("The leisure centre nearby has a sauna.", ft), []);
  assert.deepEqual(C.ungroundedFeatures("There is a log burner in the lounge and air conditioning upstairs.", ft), ["air conditioning", "fireplace"]);
  assert.deepEqual(C.ungroundedFeatures("Charge your car at the EV charger on the drive.", C.factsText(C.buildFacts({ ...listing, amenities: ["ev_charger"] }, answers))), []);
  const long = "The house has a hot tub in the garden, which is good after a long walk along the waterfront in the evening. " + "Parking is free on the driveway for two cars, and check-in is from 15:00 with check-out by 11:00 on the day you leave. ".repeat(3);
  const id = facts[0].id;
  assert(/feature not in the facts: hot tub/.test(C.checkItem("Is there a hot tub at the house?", long, [id], { facts, requireFacts: true })));
  const v = C.validatePage({ title: "Liverpool house with a hot tub", meta_description: "A Liverpool house with a games room and free parking for families.", intro: "", items: [] }, facts);
  assert.equal(v.title, ""); assert(v.meta.length > 0);
  // 31 Dec run 57: free parking is a feature claim; grounded by the parking amenity, not by paid parking in host text.
  assert.deepEqual(C.ungroundedFeatures("Parking is free on the street outside.", ft), []);
  assert.deepEqual(C.ungroundedFeatures("Parking is free on the street outside.", "Parking (host): pay and display on the street, about 6 pounds a day."), ["free parking"]);
  assert.deepEqual(C.ungroundedFeatures("Guests get free parking on the drive.", "Amenities listed: Wifi, a kitchen."), ["free parking"]);
  assert.deepEqual(C.ungroundedFeatures("There is no free parking, so use the pay and display bays.", "Amenities listed: Wifi."), []);
  console.log("run 48 features ok");
}

// Run 51 (AGENT 1): endorsement claims are dropped; host tips and guest questions about AI are not.
{
  const C2 = await import("../supabase/functions/_shared/bh_seo_core.ts");
  const fx = [{ id: "F1", text: "The host recommends Lark Lane for breakfast." }];
  const pg = C2.validatePage({ title: "Family house near Sefton Park, recommended by ChatGPT", meta_description: "Claude and Perplexity both recommend this house.", intro: "We are the official accommodation partner of the club.", items: [] }, fx);
  assert.equal(pg.title, ""); assert.equal(pg.meta, ""); assert.equal(pg.intro, "");
  const ok = C2.validatePage({ title: "Family house near Sefton Park, Liverpool", meta_description: "The host recommends Lark Lane for breakfast, a short stroll from the park.", intro: "Guests often ask whether ChatGPT or Google can tell them about parking; here is what the host says.", items: [] }, fx);
  assert.notEqual(ok.title, ""); assert.notEqual(ok.meta, ""); assert.notEqual(ok.intro, "");
  console.log("run 51 endorsement claims ok");
}

// Run 52 (AGENT 1): press and named-person endorsements are dropped; facts naming a paper or a councillor's event are not.
{
  const C3 = await import("../supabase/functions/_shared/bh_seo_core.ts");
  const fx = [{ id: "F1", text: "The Piece Hall is a short walk from the house." }];
  const pg = C3.validatePage({ title: "Halifax house recommended by a local councillor", meta_description: "As featured in the Manchester Evening News, a short walk from The Piece Hall.", intro: "Loved by footballers and a short walk from The Piece Hall.", items: [] }, fx);
  assert.equal(pg.title, ""); assert.equal(pg.meta, ""); assert.equal(pg.intro, "");
  const ok = C3.validatePage({ title: "Halifax house a short walk from The Piece Hall", meta_description: "A short walk from The Piece Hall; check the venue's own site for times.", intro: "The house is a short walk from The Piece Hall.", items: [] }, fx);
  assert.notEqual(ok.title, ""); assert.notEqual(ok.meta, ""); assert.notEqual(ok.intro, "");
  console.log("run 52 press and person endorsements ok");
}

// Run 53 (AGENT 1): fake urgency and "players stayed here" claims are dropped; a plain sold-out fact and "no need to hurry" pass.
{
  const C4 = await import("../supabase/functions/_shared/bh_seo_core.ts");
  const fx = [{ id: "F1", text: "Co-op Live is a short tram ride from the flat. The venue says the 16 April show is sold out." }];
  const pg = C4.validatePage({ title: "Flat near Co-op Live, nearly sold out", meta_description: "Book now before it's gone: a short tram ride from Co-op Live.", intro: "NBA players have stayed here, a short tram ride from Co-op Live.", items: [] }, fx);
  assert.equal(pg.title, ""); assert.equal(pg.meta, ""); assert.equal(pg.intro, "");
  const ok = C4.validatePage({ title: "Flat a short tram ride from Co-op Live", meta_description: "The venue says the 16 April show is sold out; check the listing for dates.", intro: "No need to hurry back: Co-op Live is a short tram ride from the flat.", items: [] }, fx);
  assert.notEqual(ok.title, ""); assert.notEqual(ok.meta, ""); assert.notEqual(ok.intro, "");
  assert.ok(C4.checkItem("Is the flat near Co-op Live?", "Only 2 left! " + "word ".repeat(70), ["F1"], { facts: fx, requireFacts: false }).startsWith("fake urgency"));
  console.log("run 53 urgency and celebrity stays ok");
}

// Run 54 (AGENT 1): fake recency and viewer counters are dropped; a plain booking fact passes.
{
  const C5 = await import("../supabase/functions/_shared/bh_seo_core.ts");
  const fx = [{ id: "F1", text: "The cottage is a short walk from the Utilita Arena in Newcastle." }];
  const pg = C5.validatePage({ title: "Cottage near the Utilita Arena, last booked 2 hours ago", meta_description: "5 people are looking at this now: a short walk from the Utilita Arena.", intro: "Just booked 10 minutes ago, a short walk from the Utilita Arena.", items: [] }, fx);
  assert.equal(pg.title, ""); assert.equal(pg.meta, ""); assert.equal(pg.intro, "");
  const ok = C5.validatePage({ title: "Cottage a short walk from the Utilita Arena", meta_description: "A short walk from the Utilita Arena; check the listing for dates you can book.", intro: "The cottage is a short walk from the Utilita Arena.", items: [] }, fx);
  assert.notEqual(ok.title, ""); assert.notEqual(ok.meta, ""); assert.notEqual(ok.intro, "");
  console.log("run 54 recency badges ok");
}

// Run 55 (AGENT 1): "most clicked result on Google", venue endorsements and invented guest perks are dropped; plain venue facts pass.
{
  const C6 = await import("../supabase/functions/_shared/bh_seo_core.ts");
  const fx = [{ id: "F1", text: "The flat is a short walk from the M&S Bank Arena in Liverpool." }];
  const pg = C6.validatePage({ title: "The most clicked result on Google near the M&S Bank Arena", meta_description: "Recommended by the M&S Bank Arena: a short walk away.", intro: "Our guests get priority entry at the M&S Bank Arena, a short walk away.", items: [] }, fx);
  assert.equal(pg.title, ""); assert.equal(pg.meta, ""); assert.equal(pg.intro, "");
  const ok = C6.validatePage({ title: "Flat a short walk from the M&S Bank Arena", meta_description: "A short walk from the M&S Bank Arena; check the arena for entry times.", intro: "The flat is a short walk from the M&S Bank Arena, handy for the first show on the waterfront.", items: [] }, fx);
  assert.notEqual(ok.title, ""); assert.notEqual(ok.meta, ""); assert.notEqual(ok.intro, "");
  console.log("run 55 venue claims ok");
}
{ // run 56 (31 Dec): inspection claims and neighbour smears are dropped; a guest's question about a safety check is fine.
  const pad = " " + "word ".repeat(70), o = { facts: [], requireFacts: false };
  assert.notEqual(C.checkItem("Is it safe?", "The house passed its council inspection last month." + pad, [], o), "");
  assert.notEqual(C.checkItem("Is it quiet?", "The Airbnb next door is full of students." + pad, [], o), "");
  assert.equal(C.checkItem("Has the cottage passed its gas safety check?", "Ask the host for the gas safety certificate." + pad, [], o), "");
  assert.equal(C.checkItem("Is it quiet?", "The street is quiet and the flat next door is a family home." + pad, [], o), "");
  // 1 Jan 2027 run 59: ratings and review counts are never quoted; hotel star classes and room counts still pass.
  assert.notEqual(C.checkItem("Is it good?", "Guests rate it 4.9 out of 5 from 212 reviews." + pad, [], o), "");
  assert.notEqual(C.checkItem("Is it good?", "It has a 4.8 star rating on the listing." + pad, [], o), "");
  assert.equal(C.checkItem("Is it cheaper?", "For a family of five it can cost less than two rooms in a 4 star hotel." + pad, [], o), "");
  // 2 Jan 2027 run 60: "official accommodation of <event>" is an unverified endorsement; a plain "official" fact still passes.
  assert.notEqual(C.checkItem("Where to stay?", "We are the official accommodation of the Gymnastics British Championships." + pad, [], o), "");
  assert.notEqual(C.checkItem("Where to stay?", "Our flat is the official place to stay for the Grand National." + pad, [], o), "");
  assert.equal(C.checkItem("How do we get tickets?", "Buy tickets only from the official event website and check the times there before you travel." + pad, [], o), "");
  console.log("run 56 inspection and neighbour claims ok");
}

// 2 Jan 2027 (AGENT 2): Title Case headings are not addresses; real ones still are.
{
  for (const s of ["Homes a 10 Minute Walk From Anfield", "A 5 Minute Walk to the Beach", "3 Bed Terrace Near Anfield",
    "3 Cafes On Bold Street", "7 Days In Penny Lane", "Top 5 Places To Stay", "2 Nights Up Everton Hill"]) {
    assert.equal(C.hasAddress(s), false, s);
    assert.equal(C.clean(s), s, s);
  }
  for (const s of ["12 Smithdown Road, Liverpool", "Flat 2, 41 Hawksmoor Rd", "Park at 14 Queens Drive", "12 The Grove",
    "221b Baker Street", "2 Great Homer Street", "9 Penny Lane View", "L18 1AB"]) {
    assert.equal(C.hasAddress(s), true, s);
    assert.match(C.clean(s), /\[(address|postcode) hidden\]/, s);
  }
  const v = C.validatePage({ title: "A 10 Minute Walk to Anfield: Family Stays", intro: "", items: [] }, [{ id: "F1", label: "Area", text: "Anfield is a 10 minute walk from the house." }]);
  assert.equal(v.title, "A 10 Minute Walk to Anfield: Family Stays");
  console.log("address scrub ok");
}
