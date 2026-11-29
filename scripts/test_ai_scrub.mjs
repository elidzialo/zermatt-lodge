// Tests for supabase/functions/_shared/bh_ai_data.ts: personal-data scrubber, area, features, provenance and export rules.
// Run: node --experimental-strip-types scripts/test_ai_scrub.mjs
import assert from "node:assert/strict";
import * as D from "../supabase/functions/_shared/bh_ai_data.ts";

const S = (t, ctx) => D.scrub(t, ctx);
const has = (t, re) => assert(re.test(t), `expected ${re} in: ${t}`);
const not = (t, re) => assert(!re.test(t), `did not expect ${re} in: ${t}`);

// emails, links, handles
let t = S("Email me on sarah.jones99@gmail.com or see www.seaviewwhitby.co.uk and https://airbnb.co.uk/rooms/123456. Insta @seaview_whitby");
not(t, /@gmail|seaviewwhitby|123456|seaview_whitby/); has(t, /\[email\]/); has(t, /\[link\]/); has(t, /\[handle\]/);
assert.equal(S("Also on Booking.com and Airbnb."), "Also on Booking.com and Airbnb.", "platform names stay");
// phones (UK mobile, landline, +44, spaced) but not times, counts or prices
for (const p of ["07700 900123", "+44 7700 900123", "0151 496 0000", "(0161) 496-0000", "+447700900123"]) { const x = S(`Call ${p} anytime`); not(x, /\d{3}/); has(x, /\[phone\]/); }
assert.equal(S("Check-in 15:00, sleeps 8, 3 bedrooms, £120 a night, 10 minute walk"), "Check-in 15:00, sleeps 8, 3 bedrooms, £120 a night, 10 minute walk");
// postcodes and street addresses (keep the town)
t = S("We are at 41 Hawksmoor Road, Fazakerley, Liverpool L10 1AB.");
not(t, /41|Hawksmoor|L10 1AB/); has(t, /\[street\]/); has(t, /\[postcode\]/); has(t, /Fazakerley, Liverpool/);
t = S("Flat 10 Limefield Court, Salford M7 4LT"); not(t, /Flat 10|M7 4LT/);
assert.equal(D.areaOf("41 Hawksmoor Road, Fazakerley, Liverpool L10 1AB"), "Fazakerley, Liverpool");
assert.equal(D.areaOf("Whitby"), "Whitby");
assert.equal(D.areaOf(""), null);
// people's names
t = S("Hi, I'm Sarah and Tom and we love hosting. Your host is Mr Patel. Thanks, Emma");
not(t, /Sarah|Tom|Patel|Emma/); has(t, /\[name\]/);
t = S("Welcome to Margaret's Cottage", {});
not(t, /Margaret/); has(t, /\[name\]'s Cottage/);
t = S("Eli will meet you. Dzialo family home.", { names: ["eli.dzialo@zelr.co.uk"] });
not(t, /Eli|Dzialo/);
assert.deepEqual(D.nameTokens("info@seaview.co.uk", "bookings.team@x.com"), [], "generic mailbox words are not names");
assert.equal(S("I am happy to help and I'm sure you'll love it"), "I am happy to help and I'm sure you'll love it", "no false names");
t = S("Seaview Cottage is a lovely home. Seaview Cottage sleeps 6.", { home: "Seaview Cottage, Whitby" });
not(t, /Seaview/); has(t, /\[home\] sleeps 6/);
t = S("Great stay.\n- Jenny\n"); not(t, /Jenny/);
// payment details and access codes
t = S("Card 4111 1111 1111 1111, sort code 12-34-56, account number 12345678, IBAN GB82 WEST 1234 5698 7654 32");
not(t, /4111|12-34|12345678|GB82/);
t = S("Key safe code: 4821. Wifi password is SeaBreeze2024! Door code 1234");
not(t, /4821|SeaBreeze|1234/); has(t, /\[code\]/);
assert.equal(S("Please follow our code of conduct."), "Please follow our code of conduct.");
// booking references and long numbers
not(S("Booking ref 98765432 confirmed"), /98765432/);
// guest details
t = S("Our guest Mrs Smith (smith@x.com, 07700 900456) stayed in May"); not(t, /Smith|smith@|900456/);
assert(!D.looksPersonal(S("Contact jo@x.co.uk, 07700 900123, L10 1AB")), "scrubbed text passes the final check");
assert(D.looksPersonal("jo@x.co.uk"));

// features: structured, no identifiers
const l = { platform: "airbnb", type: "cottage", bedrooms: 3, profile_status: "live", score: 61,
  score_detail: { items: [{ key: "area", got: 10 }, { key: "nearby", got: 4 }] },
  details: { max_guests: 6, amenities: ["Wifi", "Parking", "Call 07700 900123"], best_for: ["families"], nearby: [{ name: "Whitby Abbey", how: "walk" }, { name: "Sarah's house" }],
    description: "x".repeat(420), house_rules: "No parties. Key safe code 1234", check_in: "15:00", check_out: "ask Sarah", links: { airbnb: "https://airbnb.co.uk/rooms/1", own_site: "https://x.co.uk" } } };
const f = D.features(l);
assert.deepEqual(f.amenities, ["wifi", "parking"]);
assert.deepEqual(f.link_platforms, ["airbnb", "own_site"]);
assert.equal(f.check_in, "15:00"); assert.equal(f.check_out, null);
assert.equal(f.description_chars, 420); assert.equal(f.score_items.area, 10);
assert(!JSON.stringify(f).includes("http") && !JSON.stringify(f).includes("1234") && !JSON.stringify(f).includes("Sarah"));

// edits: only real changes count
assert(!D.wasEdited("Lovely home.\n\nSleeps 6", "lovely   home. sleeps 6"));
assert(D.wasEdited("Lovely home. Sleeps 6", "Lovely cottage. Sleeps 6"));
assert(D.editRatio("a b c d", "a b c e") > 0 && D.editRatio("a b", "a b") === 0);
assert.equal(D.outputText("gbp_post", { text: "Hello", cta: "Book" }), "Hello\n\nButton: Book");

// export: claude_generated text is out by default; withdrawn rows never; customer_edited keeps the final text only
const base = { id: 1, account_hash: "a", listing_hash: "l", area: "Whitby", property_type: "cottage", bedrooms: 3, features: f, outcome: { score_before: 50, score_after: 60 }, withdrawn: false };
const gen = { ...base, task_type: "copy", provenance: "claude_generated", before_text: null, after_text: "A generated description that is long enough to export." };
const edi = { ...base, task_type: "copy", provenance: "customer_edited", before_text: "Claude draft text here, long enough.", after_text: "The host's edited final description, long enough." };
const own = { ...base, task_type: "listing", provenance: "customer_original", before_text: null, after_text: "The host's own description of the home, long enough." };
const chk = { ...base, task_type: "check_outcome", provenance: "engine_check_result", before_text: null, after_text: null };
assert.equal(D.exportLine(gen), null, "pure claude output excluded by default");
assert(D.exportLine(gen, { include_claude_outputs: true }), "included only with the flag");
assert.equal(D.exportLine({ ...own, withdrawn: true }, { include_claude_outputs: true }), null, "withdrawn never exported");
assert.equal(D.exportLine(chk), null, "check outcomes are not chat examples");
const e = JSON.parse(D.exportLine(edi));
assert.equal(e.messages[2].content, edi.after_text); assert(!JSON.stringify(e).includes("Claude draft"));
assert(e.messages[1].content.includes("3-bedroom cottage in Whitby"));
const raw = JSON.parse(D.exportLine(gen, { format: "raw" }));
assert.equal(raw.after_text, null, "raw export keeps metrics but not claude text");
const rawE = JSON.parse(D.exportLine(edi, { format: "raw" }));
assert.equal(rawE.before_text, null); assert.equal(rawE.after_text, edi.after_text);
assert(JSON.parse(D.exportLine(chk, { format: "raw" })).outcome);

// few-shot block: placeholders removed, size capped, instruction present
const fs = D.fewShotBlock([{ text: "[home] is a bright 3-bedroom cottage two minutes from the harbour, with parking for two cars and a garden. Contact [name].", area: "Whitby", property_type: "cottage", bedrooms: 3 }, { text: "short" }]);
assert(fs.includes("<example") && !fs.includes("[name]") && fs.includes("Do NOT copy"));
assert.equal(D.fewShotBlock([]), "");
assert(!/[–—]/.test(D.NOTICE_TEXT + D.TRAIN_SYSTEM), "no long dashes in copy");
console.log("ai scrub tests passed");
